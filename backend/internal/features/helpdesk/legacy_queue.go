package helpdesk

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

const (
	// LegacyLaunchStaleAfter is how long a claim may stay without the robot's
	// answer before it becomes an unknown result: the next attempt searches
	// the legacy before launching again.
	LegacyLaunchStaleAfter = 10 * time.Minute
	// legacyLaunchMaxAttempts is the last automatic attempt. At the fifth
	// passing error, the launch waits for the Tentar de novo.
	legacyLaunchMaxAttempts = 5
	// legacyLaunchWakeTimeout bounds the wake request.
	legacyLaunchWakeTimeout = 2 * time.Second
	// legacyLaunchPauseAfter is how many counted failures in a row pause the
	// queue. Login refused and an unrecognized screen pause on the first.
	legacyLaunchPauseAfter = 3
)

// The pause reasons stored with the queue, in the Portuguese of the screen.
const (
	legacyLaunchPauseUnavailable        = "O legado ficou fora do ar"
	legacyLaunchPauseLoginRefused       = "O login no legado foi recusado"
	legacyLaunchPauseScreenUnrecognized = "A tela do legado mudou"
)

// legacyLaunchRetryWaits is the growing wait before the 2nd, 3rd, 4th and 5th
// attempt of a passing error.
var legacyLaunchRetryWaits = []time.Duration{
	time.Minute, 5 * time.Minute, 15 * time.Minute, time.Hour,
}

// ErrLegacyLaunchResultRejected says the result does not belong to an open
// claim: repeated, expired or from another request. Nothing changes.
var ErrLegacyLaunchResultRejected = errors.New("legacy launch result rejected")

// InvalidLegacyLaunchResultError refuses a result that does not match the
// contract of the robot (#411).
type InvalidLegacyLaunchResultError struct {
	Reason string
}

func (e *InvalidLegacyLaunchResultError) Error() string {
	return e.Reason
}

// LegacyLaunchReservation is the work the XET hands to the robot.
type LegacyLaunchReservation struct {
	ClaimID pgtype.UUID
	Data    LaunchData
}

// LegacyLaunchResult is the robot's answer about a reservation.
type LegacyLaunchResult struct {
	ClaimID      pgtype.UUID
	Launched     bool
	LegacyNumber string
	ErrorKind    db.LegacyLaunchError
	ErrorReason  string
}

// SetLegacyRobot sets the address of the robot and the service token, both
// from the environment. An empty address leaves the wake off.
func (s *Service) SetLegacyRobot(url, token string) {
	s.legacyRobotURL = strings.TrimRight(url, "/")
	s.legacyRobotToken = token
}

// NextLegacyLaunch reserves the next launch for the robot, or returns nil when
// there is nothing to do. A paused queue delivers nothing, whatever the mode: a
// batch already enqueued stays pending and is delivered after the Retomar
// lançamentos (#422). A claim without an answer for LegacyLaunchStaleAfter
// becomes an unknown result before the reservation. On a missing de-para, the
// launch is marked failed with the Portuguese reason (rule of #416), nothing
// goes to the robot, and the next launch is reserved instead.
func (s *Service) NextLegacyLaunch(ctx context.Context) (*LegacyLaunchReservation, error) {
	settings, err := s.q.GetLegacyLaunchSettings(ctx)
	if err != nil {
		return nil, fmt.Errorf("get legacy launch settings: %w", err)
	}
	if settings.PausedAt != nil {
		return nil, nil
	}
	if _, err := s.q.ReleaseStaleLegacyLaunchClaim(ctx, LegacyLaunchStaleAfter); err != nil {
		return nil, fmt.Errorf("release stale legacy launch claim: %w", err)
	}
	for {
		row, err := s.q.ClaimLegacyLaunch(ctx, LegacyLaunchStaleAfter)
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, nil
		}
		if err != nil {
			return nil, fmt.Errorf("claim legacy launch: %w", err)
		}
		data, err := PrepareLegacyLaunch(ctx, s.q, row.TicketID, row.ClaimID)
		if err == nil {
			return &LegacyLaunchReservation{ClaimID: row.ClaimID, Data: data}, nil
		}
		var missing *MappingMissingError
		if errors.As(err, &missing) || errors.Is(err, ErrLegacyLaunchClaimLost) {
			// The mapping is already recorded on the claim and never reaches
			// the robot; the next launch can be reserved.
			continue
		}
		return nil, err
	}
}

// RecordLegacyLaunchResult stores the robot's answer. Only the claim that is
// still open is accepted: a repeated, expired or foreign claim comes back as
// ErrLegacyLaunchResultRejected and changes nothing. A launch that worked
// zeros the followed failures; a passing failure schedules the next attempt
// with the growing wait, and the fifth has none.
func (s *Service) RecordLegacyLaunchResult(ctx context.Context, result LegacyLaunchResult) error {
	launch, err := s.q.GetLegacyLaunchByClaimID(ctx, result.ClaimID)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrLegacyLaunchResultRejected
	}
	if err != nil {
		return fmt.Errorf("get legacy launch by claim: %w", err)
	}
	// The reservation expired: it no longer accepts an answer, and the next
	// reservation already treats it as an unknown result.
	if launch.ClaimedAt == nil || time.Since(*launch.ClaimedAt) > LegacyLaunchStaleAfter {
		return ErrLegacyLaunchResultRejected
	}

	if result.Launched {
		number := strings.TrimSpace(result.LegacyNumber)
		if number == "" {
			return &InvalidLegacyLaunchResultError{Reason: "Informe o número do legado."}
		}
		now := time.Now()
		tx, err := s.pool.Begin(ctx)
		if err != nil {
			return fmt.Errorf("begin legacy launch result: %w", err)
		}
		defer func() { _ = tx.Rollback(ctx) }()
		q := s.q.WithTx(tx)
		if _, err := q.RecordLegacyLaunchLaunched(ctx, db.RecordLegacyLaunchLaunchedParams{
			LegacyNumber: &number,
			LaunchedAt:   &now,
			TicketID:     launch.TicketID,
			ClaimID:      result.ClaimID,
		}); errors.Is(err, pgx.ErrNoRows) {
			return ErrLegacyLaunchResultRejected
		} else if err != nil {
			return fmt.Errorf("record legacy launch launched: %w", err)
		}
		if err := q.ResetLegacyLaunchConsecutiveFailures(ctx); err != nil {
			return fmt.Errorf("reset legacy launch consecutive failures: %w", err)
		}
		if err := tx.Commit(ctx); err != nil {
			return fmt.Errorf("commit legacy launch result: %w", err)
		}
		return nil
	}

	reason := strings.TrimSpace(result.ErrorReason)
	if !legacyLaunchRobotError(result.ErrorKind) {
		return &InvalidLegacyLaunchResultError{Reason: "Tipo de erro desconhecido."}
	}
	if reason == "" {
		return &InvalidLegacyLaunchResultError{Reason: "Informe o motivo do erro."}
	}
	next := legacyLaunchNextAttempt(launch.Attempts, result.ErrorKind, time.Now())
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return fmt.Errorf("begin legacy launch failure: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()
	q := s.q.WithTx(tx)
	if _, err := q.RecordLegacyLaunchFailed(ctx, db.RecordLegacyLaunchFailedParams{
		ErrorKind:     db.NullLegacyLaunchError{LegacyLaunchError: result.ErrorKind, Valid: true},
		ErrorReason:   &reason,
		NextAttemptAt: next,
		TicketID:      launch.TicketID,
		ClaimID:       result.ClaimID,
	}); errors.Is(err, pgx.ErrNoRows) {
		return ErrLegacyLaunchResultRejected
	} else if err != nil {
		return fmt.Errorf("record legacy launch failed: %w", err)
	}
	// Count the followed failure and pause the queue when it asks attention,
	// in the same transaction of the result (#422).
	if err := recordLegacyLaunchFailure(ctx, q, result.ErrorKind); err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("commit legacy launch failure: %w", err)
	}
	return nil
}

// recordLegacyLaunchFailure counts the followed failure and pauses the queue
// when it asks attention. The error is already recorded on the launch by the
// caller, in the same transaction; the settings row is locked so two results
// never lose a failure. A launch that worked zeroes the count
// (RecordLegacyLaunchResult).
func recordLegacyLaunchFailure(ctx context.Context, q *db.Queries, kind db.LegacyLaunchError) error {
	if !legacyLaunchCountedFailure(kind) {
		return nil
	}
	settings, err := q.LockLegacyLaunchSettings(ctx)
	if err != nil {
		return fmt.Errorf("lock legacy launch settings: %w", err)
	}
	failures := settings.ConsecutiveFailures + 1
	// A queue already paused keeps the reason and the date of the first failure
	// that paused it: only the Retomar lançamentos clears the pause.
	pause := settings.PausedAt == nil && legacyLaunchPauses(kind, failures)
	var reason *string
	if pause {
		text := legacyLaunchPauseReason(kind)
		reason = &text
	}
	if _, err := q.RecordLegacyLaunchFailure(ctx, db.RecordLegacyLaunchFailureParams{
		Pause:        pause,
		PausedReason: reason,
	}); err != nil {
		return fmt.Errorf("record legacy launch failure: %w", err)
	}
	return nil
}

// legacyLaunchCountedFailure says whether the failure counts as a followed
// failure. A field refused is a single ticket's cadastro problem and the
// missing mapping never reaches the robot: neither counts nor pauses the queue.
func legacyLaunchCountedFailure(kind db.LegacyLaunchError) bool {
	switch kind {
	case db.LegacyLaunchErrorUnavailable, db.LegacyLaunchErrorLoginRefused,
		db.LegacyLaunchErrorScreenUnrecognized, db.LegacyLaunchErrorUnknownResult:
		return true
	default:
		return false
	}
}

// legacyLaunchPauses says whether this failure pauses the queue. Login refused
// and an unrecognized screen pause on the first, because trying again does not
// fix them; the legacy unavailable pauses after three failures in a row.
func legacyLaunchPauses(kind db.LegacyLaunchError, failures int32) bool {
	switch kind {
	case db.LegacyLaunchErrorLoginRefused, db.LegacyLaunchErrorScreenUnrecognized:
		return true
	case db.LegacyLaunchErrorUnavailable:
		return failures >= legacyLaunchPauseAfter
	default:
		return false
	}
}

// legacyLaunchPauseReason is the reason stored and shown to the administrator.
func legacyLaunchPauseReason(kind db.LegacyLaunchError) string {
	switch kind {
	case db.LegacyLaunchErrorLoginRefused:
		return legacyLaunchPauseLoginRefused
	case db.LegacyLaunchErrorScreenUnrecognized:
		return legacyLaunchPauseScreenUnrecognized
	default:
		return legacyLaunchPauseUnavailable
	}
}

// WakeLegacyRobot tells the robot that there is new work, with the service
// token and a 2 second limit. The caller ignores the error: a lost notice only
// means the robot finds the work on its own one-minute poll.
func (s *Service) WakeLegacyRobot(ctx context.Context) error {
	if s.legacyRobotURL == "" || s.legacyRobotToken == "" {
		return nil
	}
	ctx, cancel := context.WithTimeout(ctx, legacyLaunchWakeTimeout)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, s.legacyRobotURL+"/wake", nil)
	if err != nil {
		return fmt.Errorf("wake legacy robot: %w", err)
	}
	req.Header.Set("Authorization", "Bearer "+s.legacyRobotToken)
	resp, err := s.wakeClient.Do(req)
	if err != nil {
		return fmt.Errorf("wake legacy robot: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("wake legacy robot: status %d", resp.StatusCode)
	}
	return nil
}

// legacyLaunchNextAttempt returns the next automatic attempt of a passing
// error, or nil when it waits for the Tentar de novo. The attempts already
// count the reservation that just happened.
func legacyLaunchNextAttempt(attempts int32, kind db.LegacyLaunchError, now time.Time) *time.Time {
	if !legacyLaunchPassingError(kind) || attempts >= legacyLaunchMaxAttempts || attempts < 1 {
		return nil
	}
	index := int(attempts) - 1
	if index >= len(legacyLaunchRetryWaits) {
		return nil
	}
	next := now.Add(legacyLaunchRetryWaits[index])
	return &next
}

// legacyLaunchPassingError says the error may be retried by the robot on its
// own. The others are fixed in the cadastro or need the Tentar de novo.
func legacyLaunchPassingError(kind db.LegacyLaunchError) bool {
	return kind == db.LegacyLaunchErrorUnavailable || kind == db.LegacyLaunchErrorUnknownResult
}

// legacyLaunchRobotError says the error is one the robot may report. A missing
// de-para is found by the XET, before the robot, and is refused here.
func legacyLaunchRobotError(kind db.LegacyLaunchError) bool {
	switch kind {
	case db.LegacyLaunchErrorUnavailable, db.LegacyLaunchErrorLoginRefused,
		db.LegacyLaunchErrorScreenUnrecognized, db.LegacyLaunchErrorFieldRefused,
		db.LegacyLaunchErrorUnknownResult:
		return true
	default:
		return false
	}
}
