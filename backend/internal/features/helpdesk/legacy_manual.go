package helpdesk

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
)

var (
	ErrLegacyLaunchManualRefused = errors.New("legacy launch cannot be marked manual in this situation")
	ErrLegacyLaunchNumberTaken   = errors.New("legacy launch number already in use")
	ErrLegacyLaunchNotManual     = errors.New("legacy launch is not manual")
	ErrLegacyLaunchManualSet     = errors.New("ticket is marked as manually launched")
)

func (s *Service) MarkLegacyLaunchManual(ctx context.Context, actor auth.User, ticketID int64, legacyNumber *string) error {
	ticket, err := s.legacyManualTicket(ctx, ticketID)
	if err != nil {
		return err
	}
	if !mayMarkLegacyLaunchManual(actor, ticket) {
		return ErrForbidden
	}
	number := legacyManualNumber(legacyNumber)
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		launch, err := q.GetLegacyLaunchForUpdate(ctx, ticketID)
		switch {
		case errors.Is(err, pgx.ErrNoRows):
			if !legacyLaunchable(ticket) {
				return ErrLegacyLaunchNotLaunchable
			}
			_, err = q.InsertLegacyLaunchManual(ctx, db.InsertLegacyLaunchManualParams{
				TicketID: ticketID, LegacyNumber: number, MarkedByID: &actor.ID,
			})
			return legacyLaunchManualWriteError(err)
		case err != nil:
			return fmt.Errorf("lock legacy launch: %w", err)
		case launch.ClaimedAt != nil:
			return ErrLegacyLaunchInProgress
		case launch.Status != db.LegacyLaunchStatusFailed:
			return ErrLegacyLaunchManualRefused
		default:
			_, err = q.MarkLegacyLaunchManual(ctx, db.MarkLegacyLaunchManualParams{
				TicketID: ticketID, LegacyNumber: number, MarkedByID: &actor.ID,
			})
			return legacyLaunchManualWriteError(err)
		}
	})
	if err != nil {
		return err
	}
	return nil
}

func (s *Service) UnmarkLegacyLaunchManual(ctx context.Context, actor auth.User, ticketID int64) error {
	ticket, err := s.legacyManualTicket(ctx, ticketID)
	if err != nil {
		return err
	}
	if !mayUndoLegacyLaunchManual(actor, ticket) {
		return ErrForbidden
	}
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		launch, err := q.GetLegacyLaunchForUpdate(ctx, ticketID)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrLegacyLaunchNotManual
		}
		if err != nil {
			return fmt.Errorf("lock legacy launch: %w", err)
		}
		if launch.Status != db.LegacyLaunchStatusManual {
			return ErrLegacyLaunchNotManual
		}
		deleted, err := q.DeleteLegacyLaunchManual(ctx, ticketID)
		if err != nil {
			return fmt.Errorf("delete the manual legacy launch: %w", err)
		}
		if deleted == 0 {
			return ErrLegacyLaunchNotManual
		}
		return nil
	})
}

func (s *Service) legacyManualTicket(ctx context.Context, ticketID int64) (db.Ticket, error) {
	ticket, err := db.AsTicket(s.q.GetTicket(ctx, ticketID))
	if errors.Is(err, pgx.ErrNoRows) {
		return db.Ticket{}, ErrNotFound
	}
	if err != nil {
		return db.Ticket{}, fmt.Errorf("get ticket: %w", err)
	}
	return ticket, nil
}

func mayMarkLegacyLaunchManual(actor auth.User, ticket db.Ticket) bool {
	if actor.HasRole(db.UserRoleAdmin) {
		return true
	}
	if ticket.ClosedByID != nil && *ticket.ClosedByID == actor.ID {
		return true
	}
	return actor.HasRole(db.UserRoleSupervisor) && actor.CanAccessSector(ticket.SectorID)
}

func mayUndoLegacyLaunchManual(actor auth.User, ticket db.Ticket) bool {
	return actor.HasRole(db.UserRoleAdmin) ||
		(actor.HasRole(db.UserRoleSupervisor) && actor.CanAccessSector(ticket.SectorID))
}

func legacyManualNumber(number *string) *string {
	if number == nil {
		return nil
	}
	trimmed := strings.TrimSpace(*number)
	if trimmed == "" {
		return nil
	}
	return &trimmed
}

func legacyLaunchManualWriteError(err error) error {
	switch {
	case err == nil:
		return nil
	case isConstraint(err, "legacy_launches_number_key"):
		return ErrLegacyLaunchNumberTaken
	case errors.Is(err, pgx.ErrNoRows):
		return ErrLegacyLaunchManualRefused
	default:
		return fmt.Errorf("write the manual legacy launch: %w", err)
	}
}
