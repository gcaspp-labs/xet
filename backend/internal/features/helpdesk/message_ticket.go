package helpdesk

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

const messageTicketAttempts = 3

var errMessageMoved = errors.New("message moved to another ticket")

func (s *Service) withMovedTicketRetry(ctx context.Context, fn func(q *db.Queries) error) error {
	var err error
	for attempt := 0; attempt < messageTicketAttempts; attempt++ {
		err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
			return fn(s.q.WithTx(tx))
		})
		if !errors.Is(err, errMessageMoved) {
			return err
		}
	}
	return err
}

func (s *Service) withMessageTicket(ctx context.Context, messageID int64, fn func(q *db.Queries, ticket db.Ticket) error) error {
	return s.withMovedTicketRetry(ctx, func(q *db.Queries) error {
		ticket, err := lockTicketOfMessage(ctx, q, messageID)
		if err != nil {
			return err
		}
		return fn(q, ticket)
	})
}

func lockTicketOfMessage(ctx context.Context, q *db.Queries, messageID int64) (db.Ticket, error) {
	ticketID, err := q.GetMessageTicketID(ctx, messageID)
	if errors.Is(err, pgx.ErrNoRows) {
		return db.Ticket{}, ErrMessageNotFound
	}
	if err != nil {
		return db.Ticket{}, fmt.Errorf("get message ticket: %w", err)
	}
	ticket, err := db.AsTicket(q.GetTicketForUpdate(ctx, ticketID))
	if errors.Is(err, pgx.ErrNoRows) {
		return db.Ticket{}, ErrNotFound
	}
	if err != nil {
		return db.Ticket{}, fmt.Errorf("lock ticket: %w", err)
	}
	current, err := q.GetMessageTicketID(ctx, messageID)
	if err != nil {
		return db.Ticket{}, fmt.Errorf("get message ticket: %w", err)
	}
	if current != ticketID {
		return db.Ticket{}, errMessageMoved
	}
	return ticket, nil
}
