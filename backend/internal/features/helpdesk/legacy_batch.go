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

// ErrLegacyLaunchPaused refuses the Tentar de novo while the queue is paused by
// followed failures; the handler shows the reason and how to resume.
var ErrLegacyLaunchPaused = errors.New("legacy launch paused")

// ErrLegacyLaunchNotRetryable refuses the Tentar de novo of a launch that is
// not failed or is being attempted right now.
var ErrLegacyLaunchNotRetryable = errors.New("legacy launch not retryable")

// ErrLegacyLaunchNotFound says the Tentar de novo points to a ticket without a
// launch: there is nothing to retry.
var ErrLegacyLaunchNotFound = errors.New("legacy launch not found")

// LegacyLaunchOverview is the progress of the batch screen: the four groups add
// up to every launch of legacy_launches. WaitingRetry is the passing errors
// that still come back on their own; Failed is what waits for someone to fix
// the cadastro and ask to try again.
type LegacyLaunchOverview struct {
	Launched     int64
	Failed       int64
	Pending      int64
	WaitingRetry int64
	// WaitingRetryAttempt is the attempt number of the launch that is farthest
	// along among the ones still waiting for an automatic retry; 0 when none is
	// waiting. It feeds the "Xª de MaxAttempts" legend and never counts a launch
	// that already spent the last attempt and waits for the Tentar de novo.
	WaitingRetryAttempt int32
	Errors              []LegacyLaunchError
	Paused              *LegacyLaunchPause
}

// LegacyLaunchError is one launch with an error, as the screen lists it. Kind
// is the type of the error: mapping_missing is the de-para error, which never
// reaches the robot, and the screen shows "—" in the attempts column. The
// passing errors (unavailable, unknown_result) show "Xª de MaxAttempts" while
// they still come back on their own.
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

// LegacyLaunchPause is why the queue is paused and since when.
type LegacyLaunchPause struct {
	Reason string
	At     time.Time
}

// CountLegacyLaunchBatch returns how many tickets the batch from since would
// enqueue: closed as resolved from the start of that day on, still without a
// launch. It is the count the screen shows before the administrator confirms.
func (s *Service) CountLegacyLaunchBatch(ctx context.Context, since time.Time) (int64, error) {
	total, err := s.q.CountLaunchableTicketsSince(ctx, &since)
	if err != nil {
		return 0, fmt.Errorf("count launchable tickets since: %w", err)
	}
	return total, nil
}

// EnqueueLegacyLaunchBatch puts every launchable ticket from since in the queue
// as pending, in one transaction, and only then wakes the robot. Repeating it
// with the same day creates nothing: a ticket with a launch never enters
// another batch. A robot that does not answer the wake does not fail the batch;
// it finds the work on its own poll.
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
	// The wake is a notice, not part of the batch: the robot also asks on its
	// own, so a failure here changes nothing for the administrator.
	if created > 0 {
		_ = s.WakeLegacyRobot(ctx)
	}
	return created, nil
}

// LegacyLaunchOverview returns the progress of the launches, the list of the
// errors and the pause, if there is one.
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
			// Só quem ainda volta sozinho entra na legenda "Xª de 5": o erro
			// que gastou a última tentativa espera o Tentar de novo.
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

// RetryLegacyLaunch is the Tentar de novo: a launch with an error goes back to
// pending, without attempts or a next wait, and the robot is woken. It is the
// supervisor of the ticket's sector and the administrator (#421); any other
// user comes back as ErrForbidden. A ticket without a launch comes back as
// ErrLegacyLaunchNotFound; a paused queue as ErrLegacyLaunchPaused; and a
// launch that is not failed or is being attempted now, as
// ErrLegacyLaunchNotRetryable.
func (s *Service) RetryLegacyLaunch(ctx context.Context, actor auth.User, ticketID int64) error {
	if !actor.HasRole(db.UserRoleSupervisor, db.UserRoleAdmin) {
		return ErrForbidden
	}
	// O supervisor só tenta de novo no setor do chamado; o administrador, em
	// qualquer setor. accessible também devolve ErrNotFound para um chamado que
	// não existe.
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
