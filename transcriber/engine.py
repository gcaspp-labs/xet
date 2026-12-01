"""Motor de transcrição: faster-whisper com o modelo small em CPU."""

import numpy as np
from faster_whisper import WhisperModel

LANGUAGE = "pt"
BEAM_SIZE = 5
CPU_THREADS = 2


class WhisperEngine:
    """Carrega o modelo uma vez e transcreve uma amostra por chamada."""

    def __init__(self, model_path: str):
        self._model = WhisperModel(
            model_path,
            device="cpu",
            compute_type="int8",
            cpu_threads=CPU_THREADS,
            local_files_only=True,
        )
        self.ready = True

    def transcribe(self, samples: np.ndarray) -> str:
        segments, _ = self._model.transcribe(
            samples, language=LANGUAGE, beam_size=BEAM_SIZE
        )
        return " ".join(segment.text.strip() for segment in segments).strip()
