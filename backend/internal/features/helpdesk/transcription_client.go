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

var ErrTranscriberInvalidResponse = errors.New("transcriber: invalid response")

type TranscriberStatusError struct {
	Code int
}

func (e TranscriberStatusError) Error() string { return fmt.Sprintf("transcriber: status %d", e.Code) }

const transcriberMaxResponseBytes = 1 << 20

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
