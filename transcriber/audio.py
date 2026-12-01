"""Converte o áudio recebido para as amostras que o Whisper espera.

O faster-whisper consegue abrir o arquivo sozinho pelo `decode_audio`, mas o
PyAV 14 quebrou essa função (`open() got an unexpected keyword argument
'metadata_errors'`). Por isso o serviço converte com ffmpeg para wav 16 kHz
mono e entrega as amostras ao `transcribe`, sem passar pelo `decode_audio`.
"""

import io
import os
import subprocess
import wave

import numpy as np

FFMPEG = os.environ.get("FFMPEG_BIN", "ffmpeg")
SAMPLE_RATE = 16000
CONVERSION_TIMEOUT_SECONDS = 120


class InvalidAudio(Exception):
    """O corpo do pedido não é um áudio que o ffmpeg consiga abrir."""


def to_samples(data: bytes) -> np.ndarray:
    """Devolve o áudio como amostras float32 mono em 16 kHz."""
    if not data:
        raise InvalidAudio("empty audio")

    try:
        proc = subprocess.run(
            [
                FFMPEG,
                "-hide_banner",
                "-loglevel",
                "error",
                "-i",
                "pipe:0",
                "-ar",
                str(SAMPLE_RATE),
                "-ac",
                "1",
                "-acodec",
                "pcm_s16le",
                "-f",
                "wav",
                "pipe:1",
            ],
            input=data,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=CONVERSION_TIMEOUT_SECONDS,
            check=False,
        )
    except FileNotFoundError as exc:
        raise RuntimeError("ffmpeg not found") from exc
    except subprocess.TimeoutExpired as exc:
        raise InvalidAudio("audio conversion timed out") from exc

    if proc.returncode != 0:
        raise InvalidAudio(_short_error(proc.stderr))

    try:
        with wave.open(io.BytesIO(proc.stdout), "rb") as wav:
            if (
                wav.getnchannels() != 1
                or wav.getframerate() != SAMPLE_RATE
                or wav.getsampwidth() != 2
            ):
                raise InvalidAudio("unexpected audio format")
            frames = wav.readframes(wav.getnframes())
    except wave.Error as exc:
        raise InvalidAudio("invalid audio") from exc

    samples = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
    if samples.size == 0:
        raise InvalidAudio("empty audio")
    return samples


def _short_error(stderr: bytes) -> str:
    lines = stderr.decode("utf-8", "replace").strip().splitlines()
    message = lines[-1] if lines else "invalid audio"
    return message[:200]
