package testapi

import (
	"net/http/httptest"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/testapi/transcriberfake"
)

type FakeTranscriber struct {
	*transcriberfake.Fake
	srv *httptest.Server
}

func newFakeTranscriber(t *testing.T) *FakeTranscriber {
	t.Helper()
	f := transcriberfake.New()
	srv := httptest.NewServer(f.Handler())
	t.Cleanup(srv.Close)
	return &FakeTranscriber{Fake: f, srv: srv}
}

func (f *FakeTranscriber) URL() string { return f.srv.URL }
