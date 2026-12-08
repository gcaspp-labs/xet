package helpdesk

import (
	"context"
	"errors"
	"fmt"
	"slices"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
)

func (s *Service) accessible(ctx context.Context, actor auth.User, ticketID int64) (db.Ticket, error) {
	t, err := db.AsTicket(s.q.GetTicket(ctx, ticketID))
	if errors.Is(err, pgx.ErrNoRows) {
		return db.Ticket{}, ErrNotFound
	}
	if err != nil {
		return db.Ticket{}, fmt.Errorf("get ticket: %w", err)
	}
	if !actor.CanAccessSector(t.SectorID) {
		return db.Ticket{}, ErrForbidden
	}
	return t, nil
}

func (s *Service) viewable(ctx context.Context, actor auth.User, ticketID int64) (db.Ticket, error) {
	t, err := db.AsTicket(s.q.GetTicket(ctx, ticketID))
	if errors.Is(err, pgx.ErrNoRows) {
		return db.Ticket{}, ErrNotFound
	}
	if err != nil {
		return db.Ticket{}, fmt.Errorf("get ticket: %w", err)
	}
	if actor.CanAccessSector(t.SectorID) {
		return t, nil
	}
	sectors, err := s.q.ListLaterTicketSectors(ctx, ticketID)
	if err != nil {
		return db.Ticket{}, fmt.Errorf("list later ticket sectors: %w", err)
	}
	if slices.ContainsFunc(sectors, actor.CanAccessSector) {
		return t, nil
	}
	return db.Ticket{}, ErrForbidden
}

func conducts(t db.Ticket, actor auth.User) error {
	switch t.Status {
	case db.TicketStatusClosed:
		return ErrClosed
	case db.TicketStatusPending:
		return ErrPending
	}
	if t.AssigneeID == nil || *t.AssigneeID != actor.ID {
		return ErrNotAssignee
	}
	return nil
}

func mayCorrect(t db.Ticket, actor auth.User) bool {
	return MayCorrectCloser(t.ClosedByID, actor)
}

func MayCorrectCloser(closedByID *int64, actor auth.User) bool {
	return (closedByID != nil && *closedByID == actor.ID) || actor.HasRole(db.UserRoleSupervisor, db.UserRoleAdmin)
}
