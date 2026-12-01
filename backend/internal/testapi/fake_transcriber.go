package testapi

import (
	"net/http/httptest"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/transcriber/fake"
)

// FakeTranscriber stands in for the transcription service over HTTP, as the
// fake CNPJ API does for the lookup: the real client talks to it, and a test
// holds the answer, forces an error or an invalid response and reads how many
// transcriptions were asked.
type FakeTranscriber struct {
	*fake.Fake
	srv *httptest.Server
}

func newFakeTranscriber(t *testing.T) *FakeTranscriber {
	t.Helper()
	f := fake.New()
	srv := httptest.NewServer(f.Handler())
	t.Cleanup(srv.Close)
	return &FakeTranscriber{Fake: f, srv: srv}
}

// URL is the base address of the fake service.
func (f *FakeTranscriber) URL() string { return f.srv.URL }
