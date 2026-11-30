package helpdesk_test

import (
	"context"
	"net/http"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

// CountInProgressTicketsOfAssignee is the answer the helpdesk gives the core:
// only the tickets in progress of that assignee count (#538).
func TestCountInProgressTicketsOfAssignee(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab := e.Sector("Contabilidade")
	ana := e.User("ana@exemplo.com", db.UserRoleAgent, &contab.ID)
	bia := e.User("bia@exemplo.com", db.UserRoleAgent, &contab.ID)
	anaToken := e.Login("ana@exemplo.com", testPassword)

	queued := e.queuedTicket(contab.ID, "MSG-1", "5511988887777")
	anaTicket := e.queuedTicket(contab.ID, "MSG-2", "5511977776666")
	biaTicket := e.queuedTicket(contab.ID, "MSG-3", "5511966665555")
	if resp := e.assign(anaTicket.ID, anaToken); resp.Status != http.StatusOK {
		t.Fatalf("assign to ana: status %d", resp.Status)
	}
	if _, err := e.Pool.Exec(t.Context(),
		"update tickets set status = 'in_progress', assignee_id = $2, assigned_at = now(), started_at = now() where id = $1",
		biaTicket.ID, bia.ID); err != nil {
		t.Fatal(err)
	}

	// The queued ticket has no assignee and does not count.
	count, err := e.TicketService.CountInProgressTicketsOfAssignee(t.Context(), e.Pool, ana.ID)
	if err != nil {
		t.Fatalf("count ana: %v", err)
	}
	if count != 1 {
		t.Fatalf("ana has %d tickets in progress, want 1 (the queued %d does not count)", count, queued.ID)
	}

	// Each assignee counts only their own.
	count, err = e.TicketService.CountInProgressTicketsOfAssignee(t.Context(), e.Pool, bia.ID)
	if err != nil {
		t.Fatalf("count bia: %v", err)
	}
	if count != 1 {
		t.Fatalf("bia has %d tickets in progress, want 1", count)
	}

	// A closed ticket stops counting.
	if _, err := e.Pool.Exec(t.Context(), `update tickets set status = 'closed', ended_at = now(), closed_at = now(),
		closed_by_id = $2, closure_type = 'cancelled' where id = $1`, anaTicket.ID, ana.ID); err != nil {
		t.Fatal(err)
	}
	count, err = e.TicketService.CountInProgressTicketsOfAssignee(t.Context(), e.Pool, ana.ID)
	if err != nil {
		t.Fatalf("count ana after closing: %v", err)
	}
	if count != 0 {
		t.Fatalf("ana has %d tickets in progress after closing, want 0", count)
	}
}

// The count runs on the transaction the core passes in: a ticket still
// uncommitted there counts through the transaction and not through the pool, so
// the core keeps the count inside the transaction that locks the user (#538).
func TestCountInProgressTicketsOfAssigneeUsesTheGivenTransaction(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab := e.Sector("Contabilidade")
	ana := e.User("ana@exemplo.com", db.UserRoleAgent, &contab.ID)
	queued := e.queuedTicket(contab.ID, "MSG-1", "5511988887777")

	tx, err := e.Pool.Begin(t.Context())
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = tx.Rollback(context.Background()) }()
	if _, err := tx.Exec(t.Context(),
		"update tickets set status = 'in_progress', assignee_id = $2, assigned_at = now(), started_at = now() where id = $1",
		queued.ID, ana.ID); err != nil {
		t.Fatal(err)
	}

	count, err := e.TicketService.CountInProgressTicketsOfAssignee(t.Context(), tx, ana.ID)
	if err != nil {
		t.Fatalf("count inside the transaction: %v", err)
	}
	if count != 1 {
		t.Fatalf("count inside the transaction = %d, want 1 (the ticket is uncommitted)", count)
	}

	count, err = e.TicketService.CountInProgressTicketsOfAssignee(t.Context(), e.Pool, ana.ID)
	if err != nil {
		t.Fatalf("count outside the transaction: %v", err)
	}
	if count != 0 {
		t.Fatalf("count outside the transaction = %d, want 0 (the ticket is not committed yet)", count)
	}
}
