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

// fakeTickets answers the ticket counter of the users service without the
// helpdesk: the service asks, the fake decides (#538).
type fakeTickets struct {
	count int32
	err   error
	calls int
	asked int64
	tx    db.DBTX
}

func (f *fakeTickets) CountInProgressTicketsOfAssignee(_ context.Context, tx db.DBTX, assigneeID int64) (int32, error) {
	f.calls++
	f.asked = assigneeID
	f.tx = tx
	return f.count, f.err
}

// The core asks the injected counter before moving the user; with tickets in
// progress it refuses and changes nothing.
func TestUpdateUserBlocksWithTicketsInProgress(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab := e.Sector("Contabilidade")
	rh := e.Sector("RH")
	admin := e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	ana := e.User("ana@exemplo.com", db.UserRoleAgent, &contab.ID)

	counter := &fakeTickets{count: 2}
	svc := users.NewService(e.Pool, counter)
	_, err := svc.UpdateUser(t.Context(), auth.User{ID: admin.ID, Role: db.UserRoleAdmin}, ana.ID, users.UserInput{
		Name: "Ana", Nickname: "Ana", Email: "ana@exemplo.com", Role: db.UserRoleAgent, SectorID: &rh.ID, Active: true,
	})
	var blocked *users.UserHasTicketsError
	if !errors.As(err, &blocked) || blocked.Count != 2 {
		t.Fatalf("update with tickets in progress: err = %v, want UserHasTicketsError{Count: 2}", err)
	}
	if counter.calls != 1 || counter.asked != ana.ID {
		t.Fatalf("counter calls = %d, asked = %d; want 1 call for %d", counter.calls, counter.asked, ana.ID)
	}
	if counter.tx == nil {
		t.Fatal("counter ran outside the transaction that locks the user")
	}

	var sectorID *int64
	if err := e.Pool.QueryRow(t.Context(), "select sector_id from users where id = $1", ana.ID).Scan(&sectorID); err != nil {
		t.Fatal(err)
	}
	if sectorID == nil || *sectorID != contab.ID {
		t.Fatalf("sector after refused update = %v, want %d", sectorID, contab.ID)
	}
}

// Without tickets in progress the same update passes, so the core follows the
// answer of the injected counter.
func TestUpdateUserPassesWithoutTicketsInProgress(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab := e.Sector("Contabilidade")
	rh := e.Sector("RH")
	admin := e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	ana := e.User("ana@exemplo.com", db.UserRoleAgent, &contab.ID)

	counter := &fakeTickets{}
	svc := users.NewService(e.Pool, counter)
	u, err := svc.UpdateUser(t.Context(), auth.User{ID: admin.ID, Role: db.UserRoleAdmin}, ana.ID, users.UserInput{
		Name: "Ana", Nickname: "Ana", Email: "ana@exemplo.com", Role: db.UserRoleAgent, SectorID: &rh.ID, Active: true,
	})
	if err != nil {
		t.Fatalf("update without tickets in progress: %v", err)
	}
	if u.SectorID == nil || *u.SectorID != rh.ID {
		t.Fatalf("sector after update = %v, want %d", u.SectorID, rh.ID)
	}
	if counter.calls != 1 || counter.asked != ana.ID {
		t.Fatalf("counter calls = %d, asked = %d; want 1 call for %d", counter.calls, counter.asked, ana.ID)
	}
}

// The server must not start without the counter wired: nobody forgets to plug
// the helpdesk in.
func TestNewServiceRequiresTheTicketCounter(t *testing.T) {
	t.Parallel()
	defer func() {
		recovered := recover()
		if recovered == nil {
			t.Fatal("NewService without a ticket counter must panic")
		}
		if !strings.Contains(fmt.Sprint(recovered), "ticket counter") {
			t.Fatalf("panic = %v, want a message about the ticket counter", recovered)
		}
	}()
	users.NewService(nil, nil)
}
