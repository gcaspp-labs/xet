package realtime

import (
	"context"
	"log/slog"
	"net/http"
	"time"

	"github.com/coder/websocket"
	"github.com/coder/websocket/wsjson"
	"github.com/go-chi/chi/v5"
)

// Session is what an open connection needs from authentication: the sectors
// the user of the request can see, the session token and the periodic check.
// The platform has no login rule; the caller passes the authentication of the
// core.
type Session interface {
	// CanAccessSector returns the filter of the sectors the user of the request
	// may see.
	CanAccessSector(r *http.Request) func(sectorID int64) bool
	// Token returns the session token of the request.
	Token(r *http.Request) string
	// CheckSession reports ended when the session is no longer valid, or an
	// error when the check itself failed.
	CheckSession(ctx context.Context, token string) (ended bool, err error)
}

// Handler serves the realtime connection.
type Handler struct {
	logger  *slog.Logger
	session Session
	hub     *Hub
	// sessionCheckInterval is how often an open connection checks its session;
	// one minute when zero.
	sessionCheckInterval time.Duration
}

func NewHandler(logger *slog.Logger, session Session, hub *Hub, sessionCheckInterval time.Duration) *Handler {
	return &Handler{logger: logger, session: session, hub: hub, sessionCheckInterval: sessionCheckInterval}
}

// Routes registers the realtime route, behind the session middleware.
func (h *Handler) Routes(r chi.Router) {
	r.Get("/ws", h.events)
}

// Default interval between session checks and pings of an open connection.
const eventsCheckInterval = time.Minute

const eventsWriteTimeout = 10 * time.Second

// events streams the realtime events of the sectors the user can access
// (docs/architecture.md, Tempo real). The client sends nothing; the session is
// checked periodically without renewing it, and the connection closes when
// the session ends.

func (h *Handler) events(w http.ResponseWriter, r *http.Request) {
	token := h.session.Token(r)
	conn, err := websocket.Accept(w, r, nil)
	if err != nil {
		// Accept already wrote the response.
		return
	}
	defer func() { _ = conn.CloseNow() }()

	sub := h.hub.Subscribe(h.session.CanAccessSector(r))
	defer h.hub.Unsubscribe(sub)

	// CloseRead ends the context when the client closes the connection.
	ctx := conn.CloseRead(r.Context())
	interval := h.sessionCheckInterval
	if interval <= 0 {
		interval = eventsCheckInterval
	}
	ticker := time.NewTicker(interval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-sub.Dropped():
			_ = conn.Close(websocket.StatusTryAgainLater, "eventos atrasados")
			return
		case ev := <-sub.Events():
			wctx, cancel := context.WithTimeout(ctx, eventsWriteTimeout)
			err := wsjson.Write(wctx, conn, ev)
			cancel()
			if err != nil {
				return
			}
		case <-ticker.C:
			ended, err := h.session.CheckSession(ctx, token)
			if ended {
				_ = conn.Close(websocket.StatusPolicyViolation, "sessão encerrada")
				return
			}
			if err != nil {
				h.logger.Error("check websocket session", "error", err)
				continue
			}
			pctx, cancel := context.WithTimeout(ctx, eventsWriteTimeout)
			err = conn.Ping(pctx)
			cancel()
			if err != nil {
				return
			}
		}
	}
}
