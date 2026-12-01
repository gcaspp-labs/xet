// Package transcriber talks to the transcription service: the backend sends
// the bytes of a received audio and reads the text back. The service itself
// (Python, Whisper small) is a separate component (docs/architecture.md,
// spec #569).
package transcriber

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

// ErrInvalidResponse is an answer that is not the expected JSON with a text.
var ErrInvalidResponse = errors.New("transcriber: invalid response")

// StatusError is an error answer of the service.
type StatusError struct {
	Code int
}

func (e StatusError) Error() string { return fmt.Sprintf("transcriber: status %d", e.Code) }

// Client calls the transcription service over HTTP.
type Client struct {
	url  string
	http *http.Client
}

// NewClient returns a client of the service at url, without a trailing slash.
func NewClient(url string) *Client {
	return &Client{url: strings.TrimRight(url, "/"), http: &http.Client{}}
}

// MaxResponseBytes bounds the answer read from the service: ten minutes of
// audio never comes close to this much text.
const MaxResponseBytes = 1 << 20

// Transcribe sends the audio to the service and returns the text. An error
// answer, an answer that is not the expected JSON with a non-blank text and a
// call that runs out of time are failures; the caller decides what to record.
func (c *Client) Transcribe(ctx context.Context, audio []byte) (string, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.url+"/transcribe", bytes.NewReader(audio))
	if err != nil {
		return "", fmt.Errorf("transcriber request: %w", err)
	}
	req.Header.Set("Content-Type", "application/octet-stream")
	resp, err := c.http.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, MaxResponseBytes))
		return "", StatusError{Code: resp.StatusCode}
	}
	var out struct {
		Text string `json:"text"`
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, MaxResponseBytes)).Decode(&out); err != nil {
		return "", ErrInvalidResponse
	}
	if strings.TrimSpace(out.Text) == "" {
		return "", ErrInvalidResponse
	}
	return out.Text, nil
}
