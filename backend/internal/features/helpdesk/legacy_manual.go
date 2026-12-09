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
	number := legacyManualNumber(legacyNumber)
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		ticket, err := legacyManualTicket(ctx, q, ticketID)
		if err != nil {
			return err
		}
		if !mayMarkLegacyLaunchManual(actor, ticket) {
			return ErrForbidden
		}
		launch, err := q.GetLegacyLaunchForUpdate(ctx, ticketID)
		switch {
		case errors.Is(err, pgx.ErrNoRows):
			if !legacyLaunchable(ticket) {
				return ErrLegacyLaunchNotLaunchable
			}
			inserted, err := q.InsertLegacyLaunchManual(ctx, db.InsertLegacyLaunchManualParams{
				TicketID: ticketID, LegacyNumber: number, MarkedByID: &actor.ID,
			})
			if err != nil {
				return legacyLaunchManualWriteError(err)
			}
			if inserted > 0 {
				return nil
			}
			// Another launch for this ticket won the race (robot, batch or
			// individual enqueue): decide from the row that exists now.
			launch, err = q.GetLegacyLaunchForUpdate(ctx, ticketID)
			if errors.Is(err, pgx.ErrNoRows) {
				return ErrLegacyLaunchNotLaunchable
			}
			if err != nil {
				return fmt.Errorf("lock legacy launch: %w", err)
			}
			return markLockedLegacyLaunchManual(ctx, q, ticketID, actor.ID, number, launch)
		case err != nil:
			return fmt.Errorf("lock legacy launch: %w", err)
		default:
			return markLockedLegacyLaunchManual(ctx, q, ticketID, actor.ID, number, launch)
		}
	})
}

func (s *Service) UnmarkLegacyLaunchManual(ctx context.Context, actor auth.User, ticketID int64) error {
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		ticket, err := legacyManualTicket(ctx, q, ticketID)
		if err != nil {
			return err
		}
		if !mayUndoLegacyLaunchManual(actor, ticket) {
			return ErrForbidden
		}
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
		if _, err := q.DeleteLegacyLaunchManual(ctx, ticketID); err != nil {
			return fmt.Errorf("delete the manual legacy launch: %w", err)
		}
		return nil
	})
}

// legacyManualTicket locks the ticket inside the caller's transaction, so the
// permission check, the eligibility check and the write see the same ticket: a
// merge into a closed ticket that runs in between cannot leave a manual launch
// on a ticket that is no longer resolved.
func legacyManualTicket(ctx context.Context, q *db.Queries, ticketID int64) (db.Ticket, error) {
	ticket, err := db.AsTicket(q.GetTicketForUpdate(ctx, ticketID))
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

// markLockedLegacyLaunchManual marks the launch the caller already locked,
// refusing from the row itself instead of from a decision taken in Go.
func markLockedLegacyLaunchManual(ctx context.Context, q *db.Queries, ticketID, markedBy int64, number *string, launch db.LegacyLaunch) error {
	if launch.ClaimedAt != nil {
		return ErrLegacyLaunchInProgress
	}
	switch launch.Status {
	case db.LegacyLaunchStatusFailed:
		_, err := q.MarkLegacyLaunchManual(ctx, db.MarkLegacyLaunchManualParams{
			TicketID: ticketID, LegacyNumber: number, MarkedByID: &markedBy,
		})
		return legacyLaunchManualWriteError(err)
	case db.LegacyLaunchStatusManual:
		return ErrLegacyLaunchManualSet
	default:
		return ErrLegacyLaunchManualRefused
	}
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
