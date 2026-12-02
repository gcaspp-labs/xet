package helpdesk_test

import (
	"fmt"
	"net/http"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

// TestTicketEventKeepsTheWebSocketJSON checks the exact frame of the ticket
// notice on the real WebSocket of the API. The event types are defined by the
// feature, but the protocol stays the same (docs/architecture.md, Tempo real):
// the same fields and the same "type" values as before the move to
// internal/platform.
func TestTicketEventKeepsTheWebSocketJSON(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab := e.Sector("Contabilidade")
	e.User("ana@exemplo.com", db.UserRoleAgent, &contab.ID)
	events := e.subscribe(e.Login("ana@exemplo.com", testPassword))

	tk := e.queuedTicket(contab.ID, "MSG-1", "5511988887777")
	want := fmt.Sprintf(`{"type":"ticket","sectorId":%d,"ticketId":%d}`, contab.ID, tk.ID)
	if got := e.nextFrame(events); got != want {
		t.Fatalf("ticket frame = %s, want %s", got, want)
	}
}

// TestConnectionEventKeepsTheWebSocketJSON checks the exact frame of the
// connection notice, published by a real status change through the fake
// messaging adapter.
func TestConnectionEventKeepsTheWebSocketJSON(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab := e.Sector("Contabilidade")
	e.User("sup@exemplo.com", db.UserRoleSupervisor, &contab.ID)
	token := e.Login("sup@exemplo.com", testPassword)
	events := e.subscribe(token)

	// O aviso de chamado confirma que a conexão já assinou antes do próximo.
	e.queuedTicket(contab.ID, "MSG-1", "5511988887777")
	e.nextFrame(events)

	resp := e.Do(http.MethodPost, fmt.Sprintf("/api/sectors/%d/connection", contab.ID), token, nil)
	if resp.Status != http.StatusOK {
		t.Fatalf("connect: status %d, body %v", resp.Status, resp.Body)
	}
	want := fmt.Sprintf(`{"type":"connection","sectorId":%d}`, contab.ID)
	if got := e.nextFrame(events); got != want {
		t.Fatalf("connection frame = %s, want %s", got, want)
	}
}
