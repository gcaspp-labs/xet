// Package audio converts the audio recorded in the browser (WebM/Opus, or
// MP4/AAC in Safari) to what WhatsApp plays as a voice message: OGG/Opus,
// mono at 16 kHz, the rate of a note recorded in the app. The conversion runs
// the ffmpeg binary (docs/architecture.md).
package audio

import (
	"bytes"
	"context"
	"encoding/binary"
	"errors"
	"fmt"
	"math"
	"os"
	"os/exec"
	"strconv"
	"strings"
	"time"
)

// VoiceMimeType is the type of a converted voice message.
const VoiceMimeType = "audio/ogg; codecs=opus"

// voiceRate is the sample rate of a voice message (the input rate written in
// the Opus header). The official WhatsApp apps record their notes at 16 kHz;
// a 48 kHz note plays muted or is refused on some devices (#399).
const voiceRate = 16000

// WaveformSamples is how many loudness values WhatsApp draws next to a voice
// note, each from 0 to 100.
const WaveformSamples = 64

// waveformRate is the rate the values are read at: enough for a drawing and
// cheap to decode. It is not the rate of the file sent.
const waveformRate = 8000

// convertTimeout bounds a conversion; a 16 MB recording takes a few seconds.
const convertTimeout = time.Minute

// ErrInvalid means ffmpeg could not read an audio stream from the recording.
var ErrInvalid = errors.New("invalid audio")

// ErrWaveform means ffmpeg could not read the audio of an OGG/Opus file.
var ErrWaveform = errors.New("read voice waveform")

// ToVoice converts a recording to OGG/Opus and returns it with its duration
// in seconds. The input goes through a temporary file because MP4 needs
// seeking, which a pipe does not allow.
func ToVoice(ctx context.Context, recording []byte) ([]byte, int, error) {
	in, err := os.CreateTemp("", "xet-voice-*")
	if err != nil {
		return nil, 0, fmt.Errorf("create temp file: %w", err)
	}
	defer func() { _ = os.Remove(in.Name()) }()
	if _, err := in.Write(recording); err != nil {
		_ = in.Close()
		return nil, 0, fmt.Errorf("write temp file: %w", err)
	}
	if err := in.Close(); err != nil {
		return nil, 0, fmt.Errorf("close temp file: %w", err)
	}

	ctx, cancel := context.WithTimeout(ctx, convertTimeout)
	defer cancel()
	cmd := exec.CommandContext(ctx, "ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin",
		"-i", in.Name(), "-map", "0:a:0", "-vn",
		"-c:a", "libopus", "-b:a", "32k", "-ac", "1", "-ar", strconv.Itoa(voiceRate), "-application", "voip",
		// 20 ms frames: the frame size is what a sample counts by when reading
		// where the note starts, so it stays written here instead of following
		// the ffmpeg default (#587).
		"-frame_duration", "20",
		// The encoder delay of the input becomes a non-zero (or negative) start
		// in the OGG, and WhatsApp Web and the desktop apps refuse an audio
		// message that does not start at zero ("This audio is no longer
		// available"). Shifting the timestamps to zero makes the note start
		// where a note recorded by the phone starts (#587).
		"-avoid_negative_ts", "make_zero",
		"-f", "ogg", "pipe:1")
	var out, stderr bytes.Buffer
	cmd.Stdout, cmd.Stderr = &out, &stderr
	if err := cmd.Run(); err != nil {
		var exitErr *exec.ExitError
		if errors.As(err, &exitErr) && ctx.Err() == nil {
			return nil, 0, fmt.Errorf("%w: %s", ErrInvalid, strings.TrimSpace(stderr.String()))
		}
		return nil, 0, fmt.Errorf("run ffmpeg: %w", err)
	}
	seconds := duration(out.Bytes())
	if seconds == 0 {
		return nil, 0, fmt.Errorf("%w: empty audio", ErrInvalid)
	}
	return out.Bytes(), seconds, nil
}

// OpusPreSkip reads the pre-skip of an OGG/Opus file from its OpusHead
// header, in 48 kHz samples: the samples a decoder drops at the start of the
// stream before the audio the file holds. It reports false when the file has
// no OpusHead header.
func OpusPreSkip(ogg []byte) (int, bool) {
	head := bytes.Index(ogg, []byte("OpusHead"))
	if head < 0 || len(ogg) < head+12 {
		return 0, false
	}
	return int(binary.LittleEndian.Uint16(ogg[head+10 : head+12])), true
}

// duration reads the length of an OGG/Opus file from the granule position
// of its last page, counted in 48 kHz samples after the pre-skip of the
// Opus header. Any audio at all counts as at least one second.
func duration(ogg []byte) int {
	last := bytes.LastIndex(ogg, []byte("OggS"))
	if last < 0 || len(ogg) < last+14 {
		return 0
	}
	samples := int64(binary.LittleEndian.Uint64(ogg[last+6 : last+14]))
	if preSkip, ok := OpusPreSkip(ogg); ok {
		samples -= int64(preSkip)
	}
	if samples <= 0 {
		return 0
	}
	return max(1, int(math.Round(float64(samples)/48000)))
}

// Waveform reads the loudness values WhatsApp draws next to a voice note from
// the OGG/Opus file: WaveformSamples values from 0 to 100, the mean amplitude
// of each slice of the audio scaled so the loudest slice is 100. The drawing
// is cosmetic, so a file that cannot be read gives an error and the message
// goes without it. OGG reads from a pipe, so the audio goes in stdin.
func Waveform(ctx context.Context, ogg []byte) ([]byte, error) {
	ctx, cancel := context.WithTimeout(ctx, convertTimeout)
	defer cancel()
	cmd := exec.CommandContext(ctx, "ffmpeg", "-hide_banner", "-loglevel", "error", "-nostdin",
		"-i", "pipe:0", "-ac", "1", "-ar", strconv.Itoa(waveformRate), "-f", "s16le", "pipe:1")
	cmd.Stdin = bytes.NewReader(ogg)
	var out, stderr bytes.Buffer
	cmd.Stdout, cmd.Stderr = &out, &stderr
	if err := cmd.Run(); err != nil {
		var exitErr *exec.ExitError
		if errors.As(err, &exitErr) && ctx.Err() == nil {
			return nil, fmt.Errorf("%w: %s", ErrWaveform, strings.TrimSpace(stderr.String()))
		}
		return nil, fmt.Errorf("run ffmpeg: %w", err)
	}
	return waveform(out.Bytes()), nil
}

// waveform summarizes 16-bit mono PCM into WaveformSamples values from 0 to
// 100. Silence is all zeros.
func waveform(pcm []byte) []byte {
	out := make([]byte, WaveformSamples)
	samples := len(pcm) / 2
	if samples == 0 {
		return out
	}
	size := (samples + WaveformSamples - 1) / WaveformSamples
	levels := make([]float64, WaveformSamples)
	peak := 0.0
	for i := range levels {
		start := i * size
		if start >= samples {
			break
		}
		end := min(start+size, samples)
		sum := 0.0
		for j := start; j < end; j++ {
			sum += math.Abs(float64(int16(binary.LittleEndian.Uint16(pcm[j*2 : j*2+2]))))
		}
		levels[i] = sum / float64(end-start)
		peak = max(peak, levels[i])
	}
	if peak == 0 {
		return out
	}
	for i, level := range levels {
		out[i] = byte(math.Round(level / peak * 100))
	}
	return out
}
