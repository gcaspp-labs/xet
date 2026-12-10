package helpdesk

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
)

// legacyLaunchScope is the server-side limit of the legacy launch screen: the
// attendant sees the tickets he closed, the supervisor the tickets of the
// sectors he acts in and the administrator everyone. The optional filter by
// user narrows the same scope to the tickets one person closed.
type legacyLaunchScope struct {
	closedByID *int64
	sectorID   *int64
}

func (s *Service) legacyLaunchScope(ctx context.Context, actor auth.User, userID *int64) (legacyLaunchScope, error) {
	switch actor.Role {
	case db.UserRoleAdmin:
		if userID == nil {
			return legacyLaunchScope{}, nil
		}
		if _, err := s.legacyLaunchFilterUser(ctx, *userID); err != nil {
			return legacyLaunchScope{}, err
		}
		return legacyLaunchScope{closedByID: userID}, nil
	case db.UserRoleSupervisor:
		if actor.SectorID == nil {
			return legacyLaunchScope{}, ErrForbidden
		}
		sectorID := *actor.SectorID
		if userID == nil {
			return legacyLaunchScope{sectorID: &sectorID}, nil
		}
		user, err := s.legacyLaunchFilterUser(ctx, *userID)
		if err != nil {
			return legacyLaunchScope{}, err
		}
		if user.SectorID == nil || *user.SectorID != sectorID {
			return legacyLaunchScope{}, ErrForbidden
		}
		return legacyLaunchScope{closedByID: userID, sectorID: &sectorID}, nil
	default:
		if userID != nil {
			return legacyLaunchScope{}, ErrForbidden
		}
		closedByID := actor.ID
		return legacyLaunchScope{closedByID: &closedByID}, nil
	}
}

func (s *Service) legacyLaunchFilterUser(ctx context.Context, userID int64) (db.GetLegacyLaunchFilterUserRow, error) {
	user, err := s.q.GetLegacyLaunchFilterUser(ctx, userID)
	if errors.Is(err, pgx.ErrNoRows) {
		return db.GetLegacyLaunchFilterUserRow{}, ErrForbidden
	}
	if err != nil {
		return db.GetLegacyLaunchFilterUserRow{}, fmt.Errorf("get legacy launch filter user: %w", err)
	}
	return user, nil
}

func (s *Service) LegacyLaunchFilterUsers(ctx context.Context, actor auth.User) ([]db.ListLegacyLaunchFilterUsersRow, error) {
	if !actor.HasRole(db.UserRoleSupervisor, db.UserRoleAdmin) {
		return nil, ErrForbidden
	}
	if actor.HasRole(db.UserRoleAdmin) {
		users, err := s.q.ListLegacyLaunchFilterUsers(ctx, nil)
		if err != nil {
			return nil, fmt.Errorf("list legacy launch filter users: %w", err)
		}
		return users, nil
	}
	if actor.SectorID == nil {
		return nil, ErrForbidden
	}
	users, err := s.q.ListLegacyLaunchFilterUsers(ctx, actor.SectorID)
	if err != nil {
		return nil, fmt.Errorf("list legacy launch filter users: %w", err)
	}
	return users, nil
}
