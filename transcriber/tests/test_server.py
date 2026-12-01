"""Contrato HTTP do serviço, com um motor falso (sem o modelo real)."""

import threading
import unittest

from tests.support import Server, tone_ogg


class FakeEngine:
    ready = True

    def __init__(self, text="texto falso", gate=None):
        self.text = text
        self.gate = gate
        self.received = None
        self.started = threading.Event()

    def transcribe(self, samples):
        self.received = samples
        self.started.set()
        if self.gate is not None:
            self.gate.wait(5)
        return self.text


class ServerTest(unittest.TestCase):
    def test_health_reports_ok_with_the_model_loaded(self):
        with Server(FakeEngine()) as server:
            status, body = server.get("/health")

        self.assertEqual(status, 200)
        self.assertEqual(body, {"status": "ok"})

    def test_transcribe_returns_the_text(self):
        engine = FakeEngine(text="bom dia")
        with Server(engine) as server:
            status, body = server.post(tone_ogg())

        self.assertEqual(status, 200)
        self.assertEqual(body, {"text": "bom dia"})
        self.assertIsNotNone(engine.received)
        self.assertEqual(engine.received.dtype.name, "float32")

    def test_invalid_audio_returns_a_short_error_and_keeps_serving(self):
        with Server(FakeEngine()) as server:
            status, body = server.post(b"isto nao e um audio")
            health_status, _ = server.get("/health")

        self.assertEqual(status, 400)
        self.assertIn("error", body)
        self.assertLessEqual(len(body["error"]), 200)
        self.assertEqual(health_status, 200)

    def test_empty_body_is_refused(self):
        with Server(FakeEngine()) as server:
            status, body = server.post(b"")

        self.assertEqual(status, 400)
        self.assertIn("error", body)

    def test_second_request_while_one_runs_is_busy(self):
        gate = threading.Event()
        engine = FakeEngine(gate=gate)
        first_result = {}

        def run_first(server):
            first_result["response"] = server.post(tone_ogg())

        with Server(engine) as server:
            first = threading.Thread(target=run_first, args=(server,))
            first.start()
            self.assertTrue(engine.started.wait(5))

            status, body = server.post(tone_ogg())
            self.assertEqual(status, 429)
            self.assertEqual(body, {"error": "busy"})

            gate.set()
            first.join(5)
            self.assertFalse(first.is_alive())

        self.assertEqual(first_result["response"][0], 200)

    def test_unknown_path_is_not_found(self):
        with Server(FakeEngine()) as server:
            status, _ = server.get("/nada")

        self.assertEqual(status, 404)


if __name__ == "__main__":
    unittest.main()
