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
	LegacyLaunchStaleAfter  = 10 * time.Minute
	legacyLaunchMaxAttempts = 5
	legacyLaunchWakeTimeout = 2 * time.Second
	legacyLaunchPauseAfter  = 3
)

const (
	legacyLaunchPauseUnavailable          = "O legado ficou fora do ar"
	legacyLaunchPauseUnavailableExhausted = "O legado ficou fora do ar; as tentativas automáticas acabaram e a fila precisa de ação manual"
	legacyLaunchPauseLoginRefused         = "O login no legado foi recusado"
	legacyLaunchPauseScreenUnrecognized   = "A tela do legado mudou"
)

var legacyLaunchRetryWaits = []time.Duration{
	time.Minute, 5 * time.Minute, 15 * time.Minute, time.Hour,
}

var legacyLaunchAutoResumeWaits = []time.Duration{
	15 * time.Minute, time.Hour, 4 * time.Hour,
}

var ErrLegacyLaunchResultRejected = errors.New("legacy launch result rejected")

type InvalidLegacyLaunchResultError struct {
	Reason string
}

func (e *InvalidLegacyLaunchResultError) Error() string {
	return e.Reason
}

type LegacyLaunchReservation struct {
	ClaimID pgtype.UUID
	Data    LaunchData
}

type LegacyLaunchResult struct {
	ClaimID      pgtype.UUID
	Launched     bool
	LegacyNumber string
	ErrorKind    db.LegacyLaunchError
	ErrorReason  string
}

func (s *Service) SetLegacyRobot(url, token string) {
	s.legacyRobotURL = strings.TrimRight(url, "/")
	s.legacyRobotToken = token
}

func (s *Service) NextLegacyLaunch(ctx context.Context) (*LegacyLaunchReservation, error) {
	settings, err := s.q.GetLegacyLaunchSettings(ctx)
	if err != nil {
		return nil, fmt.Errorf("get legacy launch settings: %w", err)
	}
	if settings.PausedAt != nil {
		resumed, err := s.q.ResumeDueLegacyLaunchPause(ctx)
		if err != nil {
			return nil, fmt.Errorf("resume due legacy launch pause: %w", err)
		}
		if resumed == 0 {
			return nil, nil
		}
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
			continue
		}
		return nil, err
	}
}

func (s *Service) RecordLegacyLaunchResult(ctx context.Context, result LegacyLaunchResult) error {
	launch, err := s.q.GetLegacyLaunchByClaimID(ctx, result.ClaimID)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrLegacyLaunchResultRejected
	}
	if err != nil {
		return fmt.Errorf("get legacy launch by claim: %w", err)
	}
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
	if err := recordLegacyLaunchFailure(ctx, q, result.ErrorKind); err != nil {
		return err
	}
	if err := tx.Commit(ctx); err != nil {
		return fmt.Errorf("commit legacy launch failure: %w", err)
	}
	return nil
}

func recordLegacyLaunchFailure(ctx context.Context, q *db.Queries, kind db.LegacyLaunchError) error {
	if !legacyLaunchCountedFailure(kind) {
		return nil
	}
	settings, err := q.LockLegacyLaunchSettings(ctx)
	if err != nil {
		return fmt.Errorf("lock legacy launch settings: %w", err)
	}
	failures := settings.ConsecutiveFailures + 1
	pause := settings.PausedAt == nil && legacyLaunchPauses(kind, failures)
	params := db.RecordLegacyLaunchFailureParams{
		Pause:           pause,
		AutoResumeCount: settings.AutoResumeCount,
	}
	if pause {
		now := time.Now()
		params.PausedAt = &now
		reason := legacyLaunchPauseReason(kind)
		if kind == db.LegacyLaunchErrorUnavailable {
			if params.AutoResumeCount < int32(len(legacyLaunchAutoResumeWaits)) {
				resumeAt := now.Add(legacyLaunchAutoResumeWaits[params.AutoResumeCount])
				params.ResumeAt = &resumeAt
				params.AutoResumeCount++
			} else {
				reason = legacyLaunchPauseUnavailableExhausted
			}
		}
		params.PausedReason = &reason
	}
	if _, err := q.RecordLegacyLaunchFailure(ctx, params); err != nil {
		return fmt.Errorf("record legacy launch failure: %w", err)
	}
	return nil
}

func legacyLaunchCountedFailure(kind db.LegacyLaunchError) bool {
	switch kind {
	case db.LegacyLaunchErrorUnavailable, db.LegacyLaunchErrorLoginRefused,
		db.LegacyLaunchErrorScreenUnrecognized, db.LegacyLaunchErrorUnknownResult:
		return true
	default:
		return false
	}
}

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

func legacyLaunchPassingError(kind db.LegacyLaunchError) bool {
	return kind == db.LegacyLaunchErrorUnavailable || kind == db.LegacyLaunchErrorUnknownResult
}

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
