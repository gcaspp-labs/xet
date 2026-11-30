package realtime_test

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/coder/websocket"
	"github.com/go-chi/chi/v5"

	"github.com/gcaspp-labs/xet/backend/internal/platform/realtime"
)

// testEvent is an event as a feature defines it: the platform only knows the
// sector it belongs to.
type testEvent struct {
	Type     string `json:"type"`
	SectorID int64  `json:"sectorId"`
}

func (e testEvent) Sector() int64 { return e.SectorID }

// testSession is the authentication an open connection needs, without the core.
type testSession struct {
	canAccess func(sectorID int64) bool
	token     string
	check     func(ctx context.Context, token string) (bool, error)
	onAccess  func()
}

func (s testSession) CanAccessSector(*http.Request) func(sectorID int64) bool {
	if s.onAccess != nil {
		s.onAccess()
	}
	return s.canAccess
}

func (s testSession) Token(*http.Request) string { return s.token }

func (s testSession) CheckSession(ctx context.Context, token string) (bool, error) {
	return s.check(ctx, token)
}

// The connection delivers the event the feature published, with its own JSON,
// only to the subscribers of the sector.
func TestHandlerDeliversTheEventOfTheSector(t *testing.T) {
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	hub := realtime.NewHub()

	// The handler asks for the filter right before subscribing, so the channel
	// tells the test when the subscriber is in place.
	subscribed := make(chan struct{})
	var once sync.Once
	session := testSession{
		canAccess: func(sectorID int64) bool { return sectorID == 1 },
		token:     "token",
		check:     func(context.Context, string) (bool, error) { return false, nil },
		onAccess:  func() { once.Do(func() { close(subscribed) }) },
	}
	handler := realtime.NewHandler(logger, session, hub, time.Hour)

	r := chi.NewRouter()
	handler.Routes(r)
	srv := httptest.NewServer(r)
	t.Cleanup(srv.Close)

	ctx, cancel := context.WithTimeout(t.Context(), 5*time.Second)
	defer cancel()
	conn, resp, err := websocket.Dial(ctx, "ws"+strings.TrimPrefix(srv.URL, "http")+"/ws", nil)
	if err != nil {
		t.Fatalf("dial: %v", err)
	}
	if resp != nil && resp.Body != nil {
		defer resp.Body.Close()
	}
	defer func() { _ = conn.CloseNow() }()

	select {
	case <-subscribed:
	case <-ctx.Done():
		t.Fatal("a conexão não assinou")
	}
	// The filter is taken just before Subscribe locks the hub.
	time.Sleep(20 * time.Millisecond)

	hub.Publish(testEvent{Type: "ticket", SectorID: 1})
	readCtx, cancelRead := context.WithTimeout(ctx, time.Second)
	defer cancelRead()
	_, data, err := conn.Read(readCtx)
	if err != nil {
		t.Fatalf("read: %v", err)
	}
	var got testEvent
	if err := json.Unmarshal(data, &got); err != nil {
		t.Fatalf("json: %v", err)
	}
	if want := (testEvent{Type: "ticket", SectorID: 1}); got != want {
		t.Errorf("evento = %+v; quer %+v", got, want)
	}
	if want := `{"type":"ticket","sectorId":1}`; strings.TrimSpace(string(data)) != want {
		t.Errorf("JSON = %s; quer %s", data, want)
	}

	// An event of another sector does not reach this subscriber.
	hub.Publish(testEvent{Type: "ticket", SectorID: 2})
	otherCtx, cancelOther := context.WithTimeout(ctx, 200*time.Millisecond)
	defer cancelOther()
	if _, data, err := conn.Read(otherCtx); err == nil {
		t.Errorf("recebeu evento de outro setor: %s", data)
	}
}
