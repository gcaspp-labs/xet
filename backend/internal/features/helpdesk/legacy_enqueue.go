package helpdesk

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
)

var ErrLegacyLaunchNotLaunchable = errors.New("ticket cannot be launched to the legacy system")

var ErrLegacyLaunchAlreadyLaunched = errors.New("ticket already launched to the legacy system")

var ErrLegacyLaunchNeedsRetry = errors.New("legacy launch failed and awaits a retry")

var ErrLegacyLaunchWillRetry = errors.New("legacy launch failed and will be retried automatically")

func (s *Service) EnqueueLegacyLaunchTicket(ctx context.Context, actor auth.User, ticketID int64) error {
	if !actor.HasRole(db.UserRoleSupervisor, db.UserRoleAdmin) {
		return ErrForbidden
	}
	ticket, err := s.accessible(ctx, actor, ticketID)
	if err != nil {
		return err
	}

	created := false
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		launch, err := q.GetLegacyLaunchForUpdate(ctx, ticketID)
		if err == nil {
			return legacyLaunchEnqueueRefusal(launch)
		}
		if !errors.Is(err, pgx.ErrNoRows) {
			return fmt.Errorf("lock legacy launch: %w", err)
		}
		if !legacyLaunchable(ticket) {
			return ErrLegacyLaunchNotLaunchable
		}
		inserted, err := q.EnqueueLegacyLaunch(ctx, ticketID)
		if err != nil {
			return fmt.Errorf("enqueue legacy launch: %w", err)
		}
		if inserted > 0 {
			created = true
			return nil
		}
		launch, err = q.GetLegacyLaunchForUpdate(ctx, ticketID)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrLegacyLaunchNotLaunchable
		}
		if err != nil {
			return fmt.Errorf("lock legacy launch: %w", err)
		}
		return legacyLaunchEnqueueRefusal(launch)
	})
	if err != nil {
		return err
	}
	if created {
		s.wakeLegacyRobotAfterCommit()
	}
	return nil
}

func legacyLaunchable(ticket db.Ticket) bool {
	return ticket.Status == db.TicketStatusClosed &&
		ticket.ClosureType.Valid &&
		ticket.ClosureType.ClosureType == db.ClosureTypeResolved
}

func legacyLaunchEnqueueRefusal(launch db.LegacyLaunch) error {
	if launch.ClaimedAt != nil {
		return ErrLegacyLaunchInProgress
	}
	switch launch.Status {
	case db.LegacyLaunchStatusPending:
		return nil
	case db.LegacyLaunchStatusLaunched:
		return ErrLegacyLaunchAlreadyLaunched
	case db.LegacyLaunchStatusManual:
		return ErrLegacyLaunchManualSet
	default:
		if legacyLaunchRetriesAutomatically(launch) {
			return ErrLegacyLaunchWillRetry
		}
		return ErrLegacyLaunchNeedsRetry
	}
}

func legacyLaunchRetriesAutomatically(launch db.LegacyLaunch) bool {
	return launch.ErrorKind.Valid &&
		legacyLaunchPassingError(launch.ErrorKind.LegacyLaunchError) &&
		launch.Attempts < legacyLaunchMaxAttempts
}
