package helpdesk

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
)

var ErrLegacyLaunchPaused = errors.New("legacy launch paused")

var ErrLegacyLaunchNotRetryable = errors.New("legacy launch not retryable")

var ErrLegacyLaunchNotFound = errors.New("legacy launch not found")

var ErrLegacyLaunchNotLaunchable = errors.New("ticket cannot be launched to the legacy system")

var ErrLegacyLaunchAlreadyLaunched = errors.New("ticket already launched to the legacy system")

var ErrLegacyLaunchNeedsRetry = errors.New("legacy launch failed and awaits a retry")

type LegacyLaunchOverview struct {
	Launched            int64
	Failed              int64
	Pending             int64
	WaitingRetry        int64
	WaitingRetryAttempt int32
	Errors              []LegacyLaunchError
	Paused              *LegacyLaunchPause
}

type LegacyLaunchError struct {
	TicketID     int64
	Protocol     string
	Contact      string
	Organization string
	Reason       string
	Kind         string
	Attempts     int32
	MaxAttempts  int32
}

type LegacyLaunchPause struct {
	Reason string
	At     time.Time
}

func (s *Service) CountLegacyLaunchBatch(ctx context.Context, since time.Time) (int64, error) {
	total, err := s.q.CountLaunchableTicketsSince(ctx, &since)
	if err != nil {
		return 0, fmt.Errorf("count launchable tickets since: %w", err)
	}
	return total, nil
}

func (s *Service) EnqueueLegacyLaunchBatch(ctx context.Context, since time.Time) (int64, error) {
	var created int64
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		n, err := s.q.WithTx(tx).EnqueueLegacyLaunchBatch(ctx, &since)
		created = n
		if err != nil {
			return fmt.Errorf("enqueue legacy launch batch: %w", err)
		}
		return nil
	})
	if err != nil {
		return 0, err
	}
	if created > 0 {
		_ = s.WakeLegacyRobot(ctx)
	}
	return created, nil
}

func (s *Service) LegacyLaunchOverview(ctx context.Context) (LegacyLaunchOverview, error) {
	counts, err := s.q.CountLegacyLaunchesOverview(ctx, legacyLaunchMaxAttempts)
	if err != nil {
		return LegacyLaunchOverview{}, fmt.Errorf("count legacy launches: %w", err)
	}
	rows, err := s.q.ListFailedLegacyLaunches(ctx)
	if err != nil {
		return LegacyLaunchOverview{}, fmt.Errorf("list failed legacy launches: %w", err)
	}
	settings, err := s.q.GetLegacyLaunchSettings(ctx)
	if err != nil {
		return LegacyLaunchOverview{}, fmt.Errorf("get legacy launch settings: %w", err)
	}

	overview := LegacyLaunchOverview{
		Launched:     counts.Launched,
		Failed:       counts.Failed,
		Pending:      counts.Pending,
		WaitingRetry: counts.WaitingRetry,
		Errors:       make([]LegacyLaunchError, 0, len(rows)),
	}
	for _, row := range rows {
		item := LegacyLaunchError{
			TicketID:    row.TicketID,
			Protocol:    row.Protocol,
			Contact:     row.ContactName,
			Reason:      optional(row.ErrorReason),
			Attempts:    row.Attempts,
			MaxAttempts: legacyLaunchMaxAttempts,
		}
		if row.OrganizationName != nil {
			item.Organization = *row.OrganizationName
		}
		if row.ErrorKind.Valid {
			item.Kind = string(row.ErrorKind.LegacyLaunchError)
			if legacyLaunchPassingError(row.ErrorKind.LegacyLaunchError) &&
				row.Attempts < legacyLaunchMaxAttempts &&
				row.Attempts > overview.WaitingRetryAttempt {
				overview.WaitingRetryAttempt = row.Attempts
			}
		}
		overview.Errors = append(overview.Errors, item)
	}
	if settings.PausedAt != nil {
		overview.Paused = &LegacyLaunchPause{Reason: optional(settings.PausedReason), At: *settings.PausedAt}
	}
	return overview, nil
}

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
	return ticket.Status == db.TicketStatusClosed && ticket.ClosureType.ClosureType == db.ClosureTypeResolved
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
	default:
		return ErrLegacyLaunchNeedsRetry
	}
}

func (s *Service) RetryLegacyLaunch(ctx context.Context, actor auth.User, ticketID int64) error {
	if !actor.HasRole(db.UserRoleSupervisor, db.UserRoleAdmin) {
		return ErrForbidden
	}
	if _, err := s.accessible(ctx, actor, ticketID); err != nil {
		return err
	}
	if _, err := s.q.GetLegacyLaunch(ctx, ticketID); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrLegacyLaunchNotFound
		}
		return fmt.Errorf("get legacy launch: %w", err)
	}
	settings, err := s.q.GetLegacyLaunchSettings(ctx)
	if err != nil {
		return fmt.Errorf("get legacy launch settings: %w", err)
	}
	if settings.PausedAt != nil {
		return ErrLegacyLaunchPaused
	}
	retried, err := s.q.RetryLegacyLaunch(ctx, ticketID)
	if err != nil {
		return fmt.Errorf("retry legacy launch: %w", err)
	}
	if retried == 0 {
		return ErrLegacyLaunchNotRetryable
	}
	_ = s.WakeLegacyRobot(ctx)
	return nil
}
