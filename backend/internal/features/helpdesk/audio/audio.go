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

const VoiceMimeType = "audio/ogg; codecs=opus"

const voiceRate = 16000

const WaveformSamples = 64

const waveformRate = 8000

const convertTimeout = time.Minute

var ErrInvalid = errors.New("invalid audio")

var ErrWaveform = errors.New("read voice waveform")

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
		"-frame_duration", "20",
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

func OpusPreSkip(ogg []byte) (int, bool) {
	head := bytes.Index(ogg, []byte("OpusHead"))
	if head < 0 || len(ogg) < head+12 {
		return 0, false
	}
	return int(binary.LittleEndian.Uint16(ogg[head+10 : head+12])), true
}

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
