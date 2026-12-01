package helpdesk

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
)

// ErrTranscriberInvalidResponse is an answer that is not the expected JSON
// with a text.
var ErrTranscriberInvalidResponse = errors.New("transcriber: invalid response")

// TranscriberStatusError is an error answer of the transcription service.
type TranscriberStatusError struct {
	Code int
}

func (e TranscriberStatusError) Error() string { return fmt.Sprintf("transcriber: status %d", e.Code) }

// transcriberMaxResponseBytes bounds the answer read from the service: ten
// minutes of audio never comes close to this much text.
const transcriberMaxResponseBytes = 1 << 20

// transcribeAudio sends the audio to the service and returns the text. There
// is no adapter: the helpdesk calls the service with net/http, as the
// directory calls the CNPJ lookup (docs/architecture.md). An error answer, an
// answer that is not the expected JSON with a non-blank text and a call that
// runs out of time are failures; the caller decides what to record. The client
// has no timeout of its own: the queue bounds the whole audio with its context.
func (s *Service) transcribeAudio(ctx context.Context, audio []byte) (string, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, s.transcriberURL+"/transcribe", bytes.NewReader(audio))
	if err != nil {
		return "", fmt.Errorf("transcriber request: %w", err)
	}
	req.Header.Set("Content-Type", "application/octet-stream")
	resp, err := s.transcriberHTTP.Do(req)
	if err != nil {
		return "", err
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, transcriberMaxResponseBytes))
		return "", TranscriberStatusError{Code: resp.StatusCode}
	}
	var out struct {
		Text string `json:"text"`
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, transcriberMaxResponseBytes)).Decode(&out); err != nil {
		return "", ErrTranscriberInvalidResponse
	}
	if strings.TrimSpace(out.Text) == "" {
		return "", ErrTranscriberInvalidResponse
	}
	return out.Text, nil
}
