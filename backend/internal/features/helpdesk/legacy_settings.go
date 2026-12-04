package helpdesk

import (
	"context"
	"fmt"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

// LegacyLaunchSettings is the state of the automatic launch: the key that
// decides whether a closing enters the queue by itself, and the pause by
// followed failures, with the reason and how many failures there were. The key
// and the pause are separate: turning the key on or off never resumes the
// queue (#418, spec #410).
type LegacyLaunchSettings struct {
	AutomaticEnabled    bool
	Paused              bool
	PausedReason        string
	ConsecutiveFailures int32
}

// LegacyLaunchSettingsUpdate is what the administrator changes: the key and,
// with Resume, the pause. A nil AutomaticEnabled leaves the key as it is, so
// the Retomar lançamentos of #422 clears the pause without touching the key.
type LegacyLaunchSettingsUpdate struct {
	AutomaticEnabled *bool
	Resume           bool
}

// LegacyLaunchSettings returns the key of the automatic launch and the current
// pause.
func (s *Service) LegacyLaunchSettings(ctx context.Context) (LegacyLaunchSettings, error) {
	row, err := s.q.GetLegacyLaunchSettings(ctx)
	if err != nil {
		return LegacyLaunchSettings{}, fmt.Errorf("get legacy launch settings: %w", err)
	}
	return legacyLaunchSettingsOf(row), nil
}

// UpdateLegacyLaunchSettings saves the key and, with Resume, clears the pause
// and the followed failures. Any other change leaves the pause as it is: the
// key and the pause are separate (decision of 03/12/2026).
func (s *Service) UpdateLegacyLaunchSettings(ctx context.Context, in LegacyLaunchSettingsUpdate) (LegacyLaunchSettings, error) {
	row, err := s.q.UpdateLegacyLaunchSettings(ctx, db.UpdateLegacyLaunchSettingsParams{
		AutomaticEnabled: in.AutomaticEnabled,
		Resume:           in.Resume,
	})
	if err != nil {
		return LegacyLaunchSettings{}, fmt.Errorf("update legacy launch settings: %w", err)
	}
	return legacyLaunchSettingsOf(row), nil
}

// legacyLaunchSettingsOf turns the stored row into the settings of the screen.
func legacyLaunchSettingsOf(row db.LegacyLaunchSetting) LegacyLaunchSettings {
	settings := LegacyLaunchSettings{
		AutomaticEnabled:    row.AutomaticEnabled,
		ConsecutiveFailures: row.ConsecutiveFailures,
	}
	if row.PausedAt != nil {
		settings.Paused = true
		settings.PausedReason = optional(row.PausedReason)
	}
	return settings
}

// automaticLegacyLaunch remembers, while the ticket transaction runs, whether a
// new launch entered the queue; the caller wakes the robot once, after the
// commit. It is the common piece of the closing, the phone registration and the
// merge, so each flow does not repeat the same trio (#418).
type automaticLegacyLaunch struct {
	enqueued bool
}

// enqueue puts the ticket in the legacy launch queue inside the caller's
// transaction, when the automatic key is on, and keeps whether anything new was
// created. It never talks to the robot nor the legacy: the closing stays fast
// and does not depend on them (#418, spec #410).
func (l *automaticLegacyLaunch) enqueue(ctx context.Context, q *db.Queries, ticketID int64) error {
	settings, err := q.GetLegacyLaunchSettings(ctx)
	if err != nil {
		return fmt.Errorf("get legacy launch settings: %w", err)
	}
	if !settings.AutomaticEnabled {
		return nil
	}
	created, err := q.EnqueueLegacyLaunch(ctx, ticketID)
	if err != nil {
		return fmt.Errorf("enqueue legacy launch: %w", err)
	}
	l.enqueued = l.enqueued || created > 0
	return nil
}

// wake tells the robot that there is new work, after the commit and only when
// the transaction created a launch.
func (l *automaticLegacyLaunch) wake(s *Service) {
	if l.enqueued {
		s.wakeLegacyRobotAfterCommit()
	}
}

// wakeLegacyRobotAfterCommit tells the robot that there is new work, without
// holding the request: the closing returns as soon as the launch is committed,
// and a robot that does not answer finds the work on its own poll.
func (s *Service) wakeLegacyRobotAfterCommit() {
	if s.legacyRobotURL == "" || s.legacyRobotToken == "" {
		return
	}
	s.background.Go(func() {
		_ = s.WakeLegacyRobot(context.Background())
	})
}
