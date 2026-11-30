package helpdesk_test

import (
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
	count, err := e.TicketService.CountInProgressTicketsOfAssignee(t.Context(), ana.ID)
	if err != nil {
		t.Fatalf("count ana: %v", err)
	}
	if count != 1 {
		t.Fatalf("ana has %d tickets in progress, want 1 (the queued %d does not count)", count, queued.ID)
	}

	// Each assignee counts only their own.
	count, err = e.TicketService.CountInProgressTicketsOfAssignee(t.Context(), bia.ID)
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
	count, err = e.TicketService.CountInProgressTicketsOfAssignee(t.Context(), ana.ID)
	if err != nil {
		t.Fatalf("count ana after closing: %v", err)
	}
	if count != 0 {
		t.Fatalf("ana has %d tickets in progress after closing, want 0", count)
	}
}
