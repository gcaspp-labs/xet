"""Teste com o modelo real, fora da suíte comum.

Roda só com `TRANSCRIBER_MODEL_TEST=1` (o comando está no README). Gera uma
fala sintetizada com o ffmpeg: nenhum dado de cliente entra no teste.
"""

import os
import unittest

from engine import WhisperEngine
from tests.support import Server, speech_ogg

MODEL_PATH = os.environ.get("MODEL_PATH", "/models/small")


@unittest.skipUnless(
    os.environ.get("TRANSCRIBER_MODEL_TEST") == "1",
    "defina TRANSCRIBER_MODEL_TEST=1 para rodar o teste com o modelo real",
)
class ModelTest(unittest.TestCase):
    def test_transcribes_generated_speech(self):
        engine = WhisperEngine(MODEL_PATH)
        with Server(engine) as server:
            status, body = server.post(
                speech_ogg("Ola, preciso de ajuda com o meu contracheque"),
                timeout=300,
            )

        self.assertEqual(status, 200)
        self.assertTrue(body["text"].strip(), "a transcrição veio vazia")


if __name__ == "__main__":
    unittest.main()
