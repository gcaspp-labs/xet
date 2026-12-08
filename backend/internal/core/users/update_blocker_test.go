package users_test

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/core/users"
	"github.com/gcaspp-labs/xet/backend/internal/db"
)

type fakeBlocker struct {
	blockers int32
	err      error
	calls    int
	asked    int64
	tx       db.DBTX
}

func (f *fakeBlocker) CountBlockers(_ context.Context, tx db.DBTX, userID int64) (int32, error) {
	f.calls++
	f.asked = userID
	f.tx = tx
	return f.blockers, f.err
}

func TestUpdateUserBlocksWhenTheBlockerReportsPendingItems(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab := e.Sector("Contabilidade")
	rh := e.Sector("RH")
	admin := e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	ana := e.User("ana@exemplo.com", db.UserRoleAgent, &contab.ID)

	blocker := &fakeBlocker{blockers: 2}
	svc := users.NewService(e.Pool, blocker)
	_, err := svc.UpdateUser(t.Context(), auth.User{ID: admin.ID, Role: db.UserRoleAdmin}, ana.ID, users.UserInput{
		Name: "Ana", Nickname: "Ana", Email: "ana@exemplo.com", Role: db.UserRoleAgent, SectorID: &rh.ID, Active: true,
	})
	var blocked *users.UserHasTicketsError
	if !errors.As(err, &blocked) || blocked.Count != 2 {
		t.Fatalf("update with pending items: err = %v, want UserHasTicketsError{Count: 2}", err)
	}
	if blocker.calls != 1 || blocker.asked != ana.ID {
		t.Fatalf("blocker calls = %d, asked = %d; want 1 call for %d", blocker.calls, blocker.asked, ana.ID)
	}
	if blocker.tx == nil {
		t.Fatal("blocker ran outside the transaction that locks the user")
	}

	var sectorID *int64
	if err := e.Pool.QueryRow(t.Context(), "select sector_id from users where id = $1", ana.ID).Scan(&sectorID); err != nil {
		t.Fatal(err)
	}
	if sectorID == nil || *sectorID != contab.ID {
		t.Fatalf("sector after refused update = %v, want %d", sectorID, contab.ID)
	}
}

func TestUpdateUserPassesWhenTheBlockerReportsNone(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab := e.Sector("Contabilidade")
	rh := e.Sector("RH")
	admin := e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	ana := e.User("ana@exemplo.com", db.UserRoleAgent, &contab.ID)

	blocker := &fakeBlocker{}
	svc := users.NewService(e.Pool, blocker)
	u, err := svc.UpdateUser(t.Context(), auth.User{ID: admin.ID, Role: db.UserRoleAdmin}, ana.ID, users.UserInput{
		Name: "Ana", Nickname: "Ana", Email: "ana@exemplo.com", Role: db.UserRoleAgent, SectorID: &rh.ID, Active: true,
	})
	if err != nil {
		t.Fatalf("update without pending items: %v", err)
	}
	if u.SectorID == nil || *u.SectorID != rh.ID {
		t.Fatalf("sector after update = %v, want %d", u.SectorID, rh.ID)
	}
	if blocker.calls != 1 || blocker.asked != ana.ID {
		t.Fatalf("blocker calls = %d, asked = %d; want 1 call for %d", blocker.calls, blocker.asked, ana.ID)
	}
}

func TestNewServiceRequiresTheUpdateBlocker(t *testing.T) {
	t.Parallel()
	defer func() {
		recovered := recover()
		if recovered == nil {
			t.Fatal("NewService without an update blocker must panic")
		}
		if !strings.Contains(fmt.Sprint(recovered), "update blocker") {
			t.Fatalf("panic = %v, want a message about the update blocker", recovered)
		}
	}()
	users.NewService(nil, nil)
}
