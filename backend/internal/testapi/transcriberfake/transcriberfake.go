// Package transcriberfake stands in for the transcription service in the tests
// and in the end-to-end server (MESSAGING_PROVIDER=fake). It answers a fixed
// text and lets a test hold the answer, force an error or an invalid response,
// and read how many transcriptions were asked.
package transcriberfake

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"sync"

	"github.com/go-chi/chi/v5"
)

// DefaultText is the text a fake transcription returns until a test changes it.
const DefaultText = "Transcrição de teste do áudio."

// maxBodyBytes bounds the audio read from the caller: the tests send a few
// bytes, and the real service never accepts ten minutes of audio past this.
const maxBodyBytes = 1 << 20

// What a test can force the fake to answer.
var (
	errFail            = errors.New("fake transcriber failure")
	errInvalidResponse = errors.New("fake transcriber invalid response")
	errBusy            = errors.New("fake transcriber busy")
)

// Fake is the controllable transcription service.
type Fake struct {
	mu          sync.Mutex
	text        string
	failNext    bool
	invalidNext bool
	busyNext    int
	gate        chan struct{}
	calls       int
	running     int
	maxRunning  int
}

// New returns a fake that answers DefaultText.
func New() *Fake { return &Fake{text: DefaultText} }

// Transcribe answers the fixed text, waiting for Release while held.
func (f *Fake) Transcribe(ctx context.Context, audio []byte) (string, error) {
	f.mu.Lock()
	f.calls++
	f.running++
	if f.running > f.maxRunning {
		f.maxRunning = f.running
	}
	gate, fail, invalid, text := f.gate, f.failNext, f.invalidNext, f.text
	busy := f.busyNext > 0
	if busy {
		f.busyNext--
	}
	f.failNext, f.invalidNext = false, false
	f.mu.Unlock()
	defer func() {
		f.mu.Lock()
		f.running--
		f.mu.Unlock()
	}()

	if gate != nil {
		select {
		case <-gate:
		case <-ctx.Done():
			return "", ctx.Err()
		}
	}
	if busy {
		return "", errBusy
	}
	if fail {
		return "", errFail
	}
	if invalid {
		return "", errInvalidResponse
	}
	return text, nil
}

// SetText changes the text answered by the next transcriptions.
func (f *Fake) SetText(text string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.text = text
}

// Hold makes the transcriptions wait until Release.
func (f *Fake) Hold() {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.gate == nil {
		f.gate = make(chan struct{})
	}
}

// Release answers the transcriptions waiting for the hold.
func (f *Fake) Release() {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.releaseLocked()
}

// releaseLocked lets the transcriptions waiting for the hold go. The caller
// holds f.mu.
func (f *Fake) releaseLocked() {
	if f.gate != nil {
		close(f.gate)
		f.gate = nil
	}
}

// ReleaseAndHold releases the transcriptions waiting for the hold and holds the
// next one to arrive, in one step. The end-to-end queue processes one audio at
// a time, so the next audio waits until Release: a test sees it go from pending
// to processing without depending on the time the queue waits between tries.
func (f *Fake) ReleaseAndHold() {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.releaseLocked()
	f.gate = make(chan struct{})
}

// FailNext makes the next transcription fail.
func (f *Fake) FailNext() {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.failNext = true
}

// BusyTimes makes the next n transcriptions answer "busy" (429), as the real
// service does while it works on another audio.
func (f *Fake) BusyTimes(n int) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.busyNext = n
}

// BusyNext makes the next transcription answer "busy" (429).
func (f *Fake) BusyNext() { f.BusyTimes(1) }

// InvalidNext makes the next transcription answer an invalid response.
func (f *Fake) InvalidNext() {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.invalidNext = true
}

// Reset releases what is held and forgets the counts and the forced results.
func (f *Fake) Reset() {
	f.Release()
	f.mu.Lock()
	defer f.mu.Unlock()
	f.text = DefaultText
	f.failNext, f.invalidNext = false, false
	f.busyNext = 0
	f.calls, f.running, f.maxRunning = 0, 0, 0
}

// Calls is how many transcriptions were asked.
func (f *Fake) Calls() int {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.calls
}

// MaxRunning is the most transcriptions the fake processed at the same time.
func (f *Fake) MaxRunning() int {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.maxRunning
}

// Handler serves the service contract (POST /transcribe) and the controls of
// the tests. In the end-to-end server it is mounted at /api/test/transcriber.
func (f *Fake) Handler() http.Handler {
	r := chi.NewRouter()
	r.Post("/transcribe", func(w http.ResponseWriter, r *http.Request) {
		_, _ = io.Copy(io.Discard, io.LimitReader(r.Body, maxBodyBytes))
		text, err := f.Transcribe(r.Context(), nil)
		switch {
		case errors.Is(err, errInvalidResponse):
			// The client sees an invalid answer, as from a broken service.
			writeJSON(w, http.StatusOK, map[string]string{"text": ""})
		case isBusy(err):
			// The service is working on another audio, as the real one does.
			writeJSON(w, http.StatusTooManyRequests, map[string]string{"error": "busy"})
		case err != nil:
			writeJSON(w, http.StatusBadGateway, map[string]string{"error": "transcription failed"})
		default:
			writeJSON(w, http.StatusOK, map[string]string{"text": text})
		}
	})
	r.Post("/hold", func(w http.ResponseWriter, _ *http.Request) {
		f.Hold()
		w.WriteHeader(http.StatusNoContent)
	})
	r.Post("/release", func(w http.ResponseWriter, _ *http.Request) {
		f.Release()
		w.WriteHeader(http.StatusNoContent)
	})
	r.Post("/release-and-hold", func(w http.ResponseWriter, _ *http.Request) {
		f.ReleaseAndHold()
		w.WriteHeader(http.StatusNoContent)
	})
	r.Post("/fail", func(w http.ResponseWriter, _ *http.Request) {
		f.FailNext()
		w.WriteHeader(http.StatusNoContent)
	})
	r.Post("/invalid", func(w http.ResponseWriter, _ *http.Request) {
		f.InvalidNext()
		w.WriteHeader(http.StatusNoContent)
	})
	r.Post("/busy", func(w http.ResponseWriter, _ *http.Request) {
		f.BusyNext()
		w.WriteHeader(http.StatusNoContent)
	})
	r.Post("/reset", func(w http.ResponseWriter, _ *http.Request) {
		f.Reset()
		w.WriteHeader(http.StatusNoContent)
	})
	r.Get("/calls", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, map[string]int{"calls": f.Calls(), "maxRunning": f.MaxRunning()})
	})
	return r
}

// isBusy reports the service answered it is working on another audio.
func isBusy(err error) bool { return errors.Is(err, errBusy) }

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}
