package helpdesk

import (
	"context"
	"fmt"
	"time"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

type LegacyLaunchSettings struct {
	AutomaticEnabled    bool
	Paused              bool
	PausedReason        string
	PausedResumeAt      *time.Time
	ConsecutiveFailures int32
}

type LegacyLaunchSettingsUpdate struct {
	AutomaticEnabled *bool
	Resume           bool
}

func (s *Service) LegacyLaunchSettings(ctx context.Context) (LegacyLaunchSettings, error) {
	row, err := s.q.GetLegacyLaunchSettings(ctx)
	if err != nil {
		return LegacyLaunchSettings{}, fmt.Errorf("get legacy launch settings: %w", err)
	}
	return legacyLaunchSettingsOf(row), nil
}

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

func legacyLaunchSettingsOf(row db.LegacyLaunchSetting) LegacyLaunchSettings {
	settings := LegacyLaunchSettings{
		AutomaticEnabled:    row.AutomaticEnabled,
		ConsecutiveFailures: row.ConsecutiveFailures,
	}
	if row.PausedAt != nil {
		settings.Paused = true
		settings.PausedReason = optional(row.PausedReason)
		settings.PausedResumeAt = row.ResumeAt
	}
	return settings
}

type automaticLegacyLaunch struct {
	enqueued bool
}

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

func (l *automaticLegacyLaunch) wake(s *Service) {
	if l.enqueued {
		s.wakeLegacyRobotAfterCommit()
	}
}

func (s *Service) wakeLegacyRobotAfterCommit() {
	if s.legacyRobotURL == "" || s.legacyRobotToken == "" {
		return
	}
	s.background.Go(func() {
		_ = s.WakeLegacyRobot(context.Background())
	})
}
