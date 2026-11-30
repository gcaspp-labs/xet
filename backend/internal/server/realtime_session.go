package server

import (
	"context"
	"errors"
	"net/http"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/platform/realtime"
)

// realtimeSession adapts the core authentication to the connection of the
// realtime platform, which knows nothing of users, roles or cookies.
type realtimeSession struct {
	auth *auth.Service
}

var _ realtime.Session = realtimeSession{}

func (s realtimeSession) CanAccessSector(r *http.Request) func(sectorID int64) bool {
	return auth.CurrentUser(r.Context()).CanAccessSector
}

func (s realtimeSession) Token(r *http.Request) string { return auth.SessionToken(r) }

func (s realtimeSession) CheckSession(ctx context.Context, token string) (bool, error) {
	_, err := s.auth.CheckSession(ctx, token)
	if errors.Is(err, auth.ErrInvalidSession) {
		return true, nil
	}
	return false, err
}
