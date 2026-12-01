"""Conversão do áudio com ffmpeg para as amostras do Whisper."""

import unittest

import numpy as np

import audio
from tests.support import tone_ogg


class AudioTest(unittest.TestCase):
    def test_converts_ogg_opus_to_16k_mono_samples(self):
        samples = audio.to_samples(tone_ogg(duration=1.0))

        self.assertEqual(samples.dtype, np.float32)
        self.assertEqual(samples.ndim, 1)
        self.assertAlmostEqual(len(samples) / audio.SAMPLE_RATE, 1.0, delta=0.1)
        self.assertLessEqual(float(np.max(np.abs(samples))), 1.0)
        self.assertGreater(float(np.max(np.abs(samples))), 0.01)

    def test_invalid_audio_raises(self):
        with self.assertRaises(audio.InvalidAudio):
            audio.to_samples(b"isto nao e um audio")

    def test_empty_audio_raises(self):
        with self.assertRaises(audio.InvalidAudio):
            audio.to_samples(b"")


if __name__ == "__main__":
    unittest.main()
