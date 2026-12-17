package helpdeskhttp

import (
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
)

func TestClassificationCreateSector(t *testing.T) {
	t.Parallel()
	sector := int64(7)
	for _, tc := range []struct {
		name      string
		actor     auth.User
		requested int64
		want      int64
		wantOK    bool
	}{
		{"requested sector wins", auth.User{Role: db.UserRoleSupervisor, SectorID: &sector}, 9, 9, true},
		{"supervisor without sectorId uses own sector", auth.User{Role: db.UserRoleSupervisor, SectorID: &sector}, 0, 7, true},
		{"supervisor without sector is refused", auth.User{Role: db.UserRoleSupervisor}, 0, 0, false},
		{"admin without sectorId is refused even with a sector set", auth.User{Role: db.UserRoleAdmin, SectorID: &sector}, 0, 0, false},
		{"admin without sectorId is refused", auth.User{Role: db.UserRoleAdmin}, 0, 0, false},
	} {
		got, ok := classificationCreateSector(tc.actor, tc.requested)
		if ok != tc.wantOK || got != tc.want {
			t.Errorf("%s: got (%d, %v), want (%d, %v)", tc.name, got, ok, tc.want, tc.wantOK)
		}
	}
}
