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

type Session interface {
	CanAccessSector(r *http.Request) func(sectorID int64) bool
	CheckSession(ctx context.Context, r *http.Request) (ended bool, err error)
}

type Handler struct {
	logger               *slog.Logger
	session              Session
	hub                  *Hub
	sessionCheckInterval time.Duration
}

func NewHandler(logger *slog.Logger, session Session, hub *Hub, sessionCheckInterval time.Duration) *Handler {
	return &Handler{logger: logger, session: session, hub: hub, sessionCheckInterval: sessionCheckInterval}
}

func (h *Handler) Routes(r chi.Router) {
	r.Get("/ws", h.events)
}

const eventsCheckInterval = time.Minute

const eventsWriteTimeout = 10 * time.Second

func (h *Handler) events(w http.ResponseWriter, r *http.Request) {
	conn, err := websocket.Accept(w, r, nil)
	if err != nil {
		return
	}
	defer func() { _ = conn.CloseNow() }()

	sub := h.hub.Subscribe(h.session.CanAccessSector(r))
	defer h.hub.Unsubscribe(sub)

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
			ended, err := h.session.CheckSession(ctx, r)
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
