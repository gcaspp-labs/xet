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

const DefaultText = "Transcrição de teste do áudio."

const maxBodyBytes = 1 << 20

var (
	errFail            = errors.New("fake transcriber failure")
	errInvalidResponse = errors.New("fake transcriber invalid response")
	errBusy            = errors.New("fake transcriber busy")
)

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

func New() *Fake { return &Fake{text: DefaultText} }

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

func (f *Fake) SetText(text string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.text = text
}

func (f *Fake) Hold() {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.gate == nil {
		f.gate = make(chan struct{})
	}
}

func (f *Fake) Release() {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.releaseLocked()
}

func (f *Fake) releaseLocked() {
	if f.gate != nil {
		close(f.gate)
		f.gate = nil
	}
}

func (f *Fake) ReleaseAndHold() {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.releaseLocked()
	f.gate = make(chan struct{})
}

func (f *Fake) FailNext() {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.failNext = true
}

func (f *Fake) BusyTimes(n int) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.busyNext = n
}

func (f *Fake) BusyNext() { f.BusyTimes(1) }

func (f *Fake) InvalidNext() {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.invalidNext = true
}

func (f *Fake) Reset() {
	f.Release()
	f.mu.Lock()
	defer f.mu.Unlock()
	f.text = DefaultText
	f.failNext, f.invalidNext = false, false
	f.busyNext = 0
	f.calls, f.running, f.maxRunning = 0, 0, 0
}

func (f *Fake) Calls() int {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.calls
}

func (f *Fake) MaxRunning() int {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.maxRunning
}

func (f *Fake) Handler() http.Handler {
	r := chi.NewRouter()
	r.Post("/transcribe", func(w http.ResponseWriter, r *http.Request) {
		_, _ = io.Copy(io.Discard, io.LimitReader(r.Body, maxBodyBytes))
		text, err := f.Transcribe(r.Context(), nil)
		switch {
		case errors.Is(err, errInvalidResponse):
			writeJSON(w, http.StatusOK, map[string]string{"text": ""})
		case isBusy(err):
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

func isBusy(err error) bool { return errors.Is(err, errBusy) }

func writeJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(body)
}
