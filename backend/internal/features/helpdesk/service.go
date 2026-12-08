package helpdesk

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"sync"
	"sync/atomic"
	"time"

	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gcaspp-labs/xet/backend/internal/core/audit"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
	"github.com/gcaspp-labs/xet/backend/internal/platform/realtime"
	"github.com/gcaspp-labs/xet/backend/internal/platform/storage"
)

type Service struct {
	pool    *pgxpool.Pool
	q       *db.Queries
	storage storage.Storage
	hub     *realtime.Hub

	provider   messaging.Provider
	background sync.WaitGroup
	queue      sync.WaitGroup

	changeTimeout time.Duration

	legacyRobotURL   string
	legacyRobotToken string
	wakeClient       *http.Client

	transcriberURL        string
	transcriberHTTP       *http.Client
	transcriptionTimeout  atomic.Int64
	transcriptionBusyWait atomic.Int64
	transcriptionWake     chan struct{}
}

func NewService(pool *pgxpool.Pool, files storage.Storage, hub *realtime.Hub) *Service {
	s := &Service{pool: pool, q: db.New(pool), storage: files, hub: hub, changeTimeout: sendTimeout, transcriberHTTP: &http.Client{}, wakeClient: &http.Client{}, transcriptionWake: make(chan struct{}, 1)}
	s.transcriptionTimeout.Store(int64(transcriptionTimeout))
	s.transcriptionBusyWait.Store(int64(transcriptionBusyWait))
	return s
}

func recordTicket(ctx context.Context, q *db.Queries, ticketID int64, action string, actorID int64, changes audit.Changes) error {
	return recordTicketReason(ctx, q, ticketID, action, actorID, nil, changes)
}

func recordTicketReason(ctx context.Context, q *db.Queries, ticketID int64, action string, actorID int64, reason *string, changes audit.Changes) error {
	raw, err := changes.JSON()
	if err != nil {
		return err
	}
	if err := q.CreateAuditLog(ctx, db.CreateAuditLogParams{
		TicketID:   &ticketID,
		EntityType: "ticket",
		EntityID:   ticketID,
		Action:     action,
		ActorID:    &actorID,
		Reason:     reason,
		Changes:    raw,
	}); err != nil {
		return fmt.Errorf("audit: %w", err)
	}
	return nil
}

func isConstraint(err error, name string) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.ConstraintName == name
}
