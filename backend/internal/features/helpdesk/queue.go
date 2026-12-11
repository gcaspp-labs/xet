package helpdesk

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/core/audit"
	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
)

type Summary struct {
	db.ListOpenTicketsRow
	LastMessage *db.ListLastMessagesRow
}

func (s *Service) ListOpen(ctx context.Context, sectorID int64) ([]Summary, error) {
	return s.listOpen(ctx, &sectorID)
}

func (s *Service) ListOpenVisible(ctx context.Context, actor auth.User) ([]Summary, error) {
	sectorID, ok := visibleSector(actor)
	if !ok {
		return []Summary{}, nil
	}
	return s.listOpen(ctx, sectorID)
}

func visibleSector(actor auth.User) (*int64, bool) {
	if actor.Role == db.UserRoleAdmin {
		return nil, true
	}
	if actor.SectorID == nil {
		return nil, false
	}
	return actor.SectorID, true
}

func (s *Service) listOpen(ctx context.Context, sectorID *int64) ([]Summary, error) {
	rows, err := s.q.ListOpenTickets(ctx, sectorID)
	if err != nil {
		return nil, fmt.Errorf("list open tickets: %w", err)
	}
	ids := make([]int64, len(rows))
	for i, r := range rows {
		ids[i] = r.ID
	}
	last, err := s.q.ListLastMessages(ctx, ids)
	if err != nil {
		return nil, fmt.Errorf("list last messages: %w", err)
	}
	byTicket := make(map[int64]*db.ListLastMessagesRow, len(last))
	for i := range last {
		byTicket[last[i].TicketID] = &last[i]
	}
	out := make([]Summary, len(rows))
	for i, r := range rows {
		out[i] = Summary{ListOpenTicketsRow: r, LastMessage: byTicket[r.ID]}
	}
	return out, nil
}

func (s *Service) Workload(ctx context.Context, sectorID int64) ([]db.ListSectorWorkloadRow, error) {
	rows, err := s.q.ListSectorWorkload(ctx, sectorID)
	if err != nil {
		return nil, fmt.Errorf("list sector workload: %w", err)
	}
	return rows, nil
}

func (s *Service) Assign(ctx context.Context, actor auth.User, ticketID int64) (db.Ticket, error) {
	if _, err := s.accessible(ctx, actor, ticketID); err != nil {
		return db.Ticket{}, err
	}

	var ticket db.Ticket
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		var err error
		ticket, err = db.AsTicket(q.AssignTicket(ctx, db.AssignTicketParams{ID: ticketID, AssigneeID: &actor.ID}))
		if errors.Is(err, pgx.ErrNoRows) {
			return errNotQueued
		}
		if err != nil {
			return fmt.Errorf("assign ticket: %w", err)
		}
		changes := audit.Changes{}
		changes.Set("status", string(db.TicketStatusQueued), string(ticket.Status))
		changes.Set("assignee_id", (*int64)(nil), ticket.AssigneeID)
		return recordTicket(ctx, q, ticket.ID, "ticket_assigned", actor.ID, changes)
	})
	if errors.Is(err, errNotQueued) {
		return s.notQueued(ctx, actor, ticketID)
	}
	if err != nil {
		return db.Ticket{}, err
	}
	s.hub.Publish(TicketChanged(ticket.SectorID, ticket.ID))
	return ticket, nil
}

func (s *Service) notQueued(ctx context.Context, actor auth.User, ticketID int64) (db.Ticket, error) {
	ticket, err := db.AsTicket(s.q.GetTicket(ctx, ticketID))
	if err != nil {
		return db.Ticket{}, fmt.Errorf("get ticket: %w", err)
	}
	switch {
	case ticket.Status == db.TicketStatusClosed:
		return db.Ticket{}, ErrClosed
	case ticket.Status == db.TicketStatusPending:
		return db.Ticket{}, ErrPending
	case ticket.AssigneeID != nil && *ticket.AssigneeID == actor.ID:
		return ticket, nil
	default:
		return db.Ticket{}, ErrAlreadyAssigned
	}
}
