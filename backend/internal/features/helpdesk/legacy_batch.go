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
	ClosedBy     string
	Reason       string
	Kind         string
	Attempts     int32
	MaxAttempts  int32
}

type LegacyLaunchPause struct {
	Reason string
	At     time.Time
}

func (s *Service) CountLegacyLaunchBatch(ctx context.Context, actor auth.User, since time.Time, userID *int64) (int64, error) {
	scope, err := s.legacyLaunchScope(ctx, actor, userID)
	if err != nil {
		return 0, err
	}
	total, err := s.q.CountLaunchableTicketsSince(ctx, db.CountLaunchableTicketsSinceParams{
		Since: &since, ClosedByID: scope.closedByID, SectorID: scope.sectorID,
	})
	if err != nil {
		return 0, fmt.Errorf("count launchable tickets since: %w", err)
	}
	return total, nil
}

func (s *Service) EnqueueLegacyLaunchBatch(ctx context.Context, actor auth.User, since time.Time, userID *int64) (int64, error) {
	scope, err := s.legacyLaunchScope(ctx, actor, userID)
	if err != nil {
		return 0, err
	}
	var created int64
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		n, err := s.q.WithTx(tx).EnqueueLegacyLaunchBatch(ctx, db.EnqueueLegacyLaunchBatchParams{
			Since: &since, ClosedByID: scope.closedByID, SectorID: scope.sectorID,
		})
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

func (s *Service) LegacyLaunchOverview(ctx context.Context, actor auth.User, userID *int64) (LegacyLaunchOverview, error) {
	scope, err := s.legacyLaunchScope(ctx, actor, userID)
	if err != nil {
		return LegacyLaunchOverview{}, err
	}
	counts, err := s.q.CountLegacyLaunchesOverview(ctx, db.CountLegacyLaunchesOverviewParams{
		MaxAttempts: legacyLaunchMaxAttempts, ClosedByID: scope.closedByID, SectorID: scope.sectorID,
	})
	if err != nil {
		return LegacyLaunchOverview{}, fmt.Errorf("count legacy launches: %w", err)
	}
	rows, err := s.q.ListFailedLegacyLaunches(ctx, db.ListFailedLegacyLaunchesParams{
		ClosedByID: scope.closedByID, SectorID: scope.sectorID,
	})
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
			ClosedBy:    row.ClosedByName,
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

func (s *Service) RetryLegacyLaunch(ctx context.Context, actor auth.User, ticketID int64) error {
	if err := s.checkLegacyLaunchRetry(ctx, actor, ticketID); err != nil {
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

// checkLegacyLaunchRetry is the permission of the Tentar de novo: the supervisor
// of the ticket's sector, the administrator, and the attendant who closed it.
func (s *Service) checkLegacyLaunchRetry(ctx context.Context, actor auth.User, ticketID int64) error {
	if actor.HasRole(db.UserRoleSupervisor, db.UserRoleAdmin) {
		_, err := s.accessible(ctx, actor, ticketID)
		return err
	}
	ticket, err := db.AsTicket(s.q.GetTicket(ctx, ticketID))
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNotFound
	}
	if err != nil {
		return fmt.Errorf("get ticket: %w", err)
	}
	if ticket.ClosedByID == nil || *ticket.ClosedByID != actor.ID {
		return ErrForbidden
	}
	return nil
}

// CountFailedLegacyLaunchesForCloser is the bell count of the attendant's own
// launches waiting for someone: the failed group, without the passing error
// that the robot still retries on its own.
func (s *Service) CountFailedLegacyLaunchesForCloser(ctx context.Context, actor auth.User) (int64, error) {
	failed, err := s.q.CountFailedLegacyLaunchesForCloser(ctx, db.CountFailedLegacyLaunchesForCloserParams{
		ClosedByID: &actor.ID, MaxAttempts: legacyLaunchMaxAttempts,
	})
	if err != nil {
		return 0, fmt.Errorf("count failed legacy launches for the closer: %w", err)
	}
	return failed, nil
}
