"""Apoio dos testes: gera os áudios com ffmpeg e sobe o serviço."""

import json
import os
import subprocess
import tempfile
import threading
import urllib.error
import urllib.request

import app


def tone_ogg(duration: float = 1.0) -> bytes:
    """Um tom curto em ogg/opus, para os testes que não precisam de fala."""
    return _make_ogg(f"sine=frequency=440:duration={duration}")


def speech_ogg(text: str, voice: str = "slt") -> bytes:
    """Fala sintetizada pelo filtro `flite` do ffmpeg (sem dado de cliente)."""
    return _make_ogg(f"flite=text='{text}':voice={voice}")


def _make_ogg(source: str) -> bytes:
    fd, path = tempfile.mkstemp(suffix=".ogg")
    os.close(fd)
    try:
        subprocess.run(
            [
                "ffmpeg",
                "-hide_banner",
                "-loglevel",
                "error",
                "-y",
                "-f",
                "lavfi",
                "-i",
                source,
                "-ar",
                "16000",
                "-ac",
                "1",
                "-c:a",
                "libopus",
                path,
            ],
            check=True,
        )
        with open(path, "rb") as audio_file:
            return audio_file.read()
    finally:
        os.unlink(path)


class Server:
    """Sobe o serviço numa porta livre e o encerra ao sair do `with`."""

    def __init__(self, engine):
        self._server = app.create_server("127.0.0.1", 0, engine)
        self._thread = threading.Thread(
            target=self._server.serve_forever, daemon=True
        )
        self._thread.start()
        self.base = f"http://127.0.0.1:{self._server.server_address[1]}"

    def __enter__(self):
        return self

    def __exit__(self, *_exc):
        self._server.shutdown()
        self._server.server_close()

    def post(self, data: bytes, timeout: float = 10):
        request = urllib.request.Request(
            self.base + "/transcribe", data=data, method="POST"
        )
        return self._request(request, timeout)

    def get(self, path: str, timeout: float = 10):
        request = urllib.request.Request(self.base + path, method="GET")
        return self._request(request, timeout)

    @staticmethod
    def _request(request, timeout):
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                return response.status, json.loads(response.read())
        except urllib.error.HTTPError as exc:
            return exc.code, json.loads(exc.read())
