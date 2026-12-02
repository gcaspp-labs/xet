"""Serviço HTTP de transcrição, usado só pela rede interna do Compose.

Contrato:
- `POST /transcribe`: o corpo são os bytes do áudio (ogg/opus do WhatsApp).
  Responde `200 {"text": "..."}` ou um erro curto em JSON.
- `GET /health`: responde OK só depois que o modelo está carregado.
"""

import json
import logging
import os
import signal
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import audio
from engine import WhisperEngine

log = logging.getLogger("transcriber")

# 10 minutos de ogg/opus ficam bem abaixo deste limite; ele protege a memória
# do serviço (2 GB no Compose) de um corpo absurdo.
MAX_BODY_BYTES = 25 * 1024 * 1024

# Fixos de propósito: o serviço só é alcançado pela rede interna do Compose, e
# o contrato com o backend já usa esta porta.
HOST = "0.0.0.0"
PORT = 8000


class TranscriberServer(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, address, engine):
        super().__init__(address, TranscriberHandler)
        self.engine = engine
        # Garante uma transcrição por vez; um pedido concorrente recebe "busy".
        self.transcribe_lock = threading.Lock()


class TranscriberHandler(BaseHTTPRequestHandler):
    server_version = "xet-transcriber"
    protocol_version = "HTTP/1.1"

    def do_GET(self):
        if self.path != "/health":
            self._send_json(404, {"error": "not found"})
            return
        if not getattr(self.server.engine, "ready", False):
            self._send_json(503, {"error": "model not loaded"})
            return
        self._send_json(200, {"status": "ok"})

    def do_POST(self):
        if self.path != "/transcribe":
            self._send_json(404, {"error": "not found"})
            return

        data = self._read_body()
        if data is None:
            return

        if not self.server.transcribe_lock.acquire(blocking=False):
            self._send_json(429, {"error": "busy"})
            return
        try:
            samples = audio.to_samples(data)
            text = self.server.engine.transcribe(samples)
        except audio.InvalidAudio as exc:
            log.warning("invalid audio: %s", exc)
            self._send_json(400, {"error": str(exc)})
        except Exception:
            log.exception("transcription failed")
            self._send_json(500, {"error": "transcription failed"})
        else:
            self._send_json(200, {"text": text})
        finally:
            self.server.transcribe_lock.release()

    def _read_body(self):
        length_header = self.headers.get("Content-Length")
        if length_header is None:
            # Sem tamanho não dá para ler o corpo; fecha para não misturar o
            # corpo não lido com o próximo pedido da conexão.
            self.close_connection = True
            self._send_json(411, {"error": "content length required"})
            return None
        try:
            length = int(length_header)
        except ValueError:
            self.close_connection = True
            self._send_json(400, {"error": "invalid content length"})
            return None
        if length <= 0:
            self._send_json(400, {"error": "empty body"})
            return None
        if length > MAX_BODY_BYTES:
            self.close_connection = True
            self._send_json(413, {"error": "audio too large"})
            return None
        data = self.rfile.read(length)
        if len(data) != length:
            self.close_connection = True
            self._send_json(400, {"error": "incomplete body"})
            return None
        return data

    def _send_json(self, status: int, payload: dict):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format, *args):
        log.info("%s - %s", self.address_string(), format % args)


def create_server(host: str, port: int, engine) -> TranscriberServer:
    return TranscriberServer((host, port), engine)


def main():
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(name)s %(message)s",
    )
    model_path = os.environ.get("MODEL_PATH", "/models/small")

    log.info("loading model from %s", model_path)
    engine = WhisperEngine(model_path)
    log.info("model loaded")

    server = create_server(HOST, PORT, engine)

    def stop(signum, _frame):
        log.info("stopping on signal %s", signum)
        threading.Thread(target=server.shutdown, daemon=True).start()

    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)

    log.info("listening on %s:%s", HOST, PORT)
    try:
        server.serve_forever()
    finally:
        server.server_close()
        log.info("stopped")


if __name__ == "__main__":
    main()
