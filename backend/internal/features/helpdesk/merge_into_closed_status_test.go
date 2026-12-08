package helpdesk_test

import (
	"encoding/json"
	"fmt"
	"net/http"
	"testing"
)

// TestMergeRefusesAStatusItDoesNotKnow keeps the merge failing closed: a status
// this code does not know is refused, not treated as mergeable, on both routes
// (#689). Today the database only has queued, in progress, pending and closed,
// so the unknown status is written straight into the database, as a later
// version could add it.
func TestMergeRefusesAStatusItDoesNotKnow(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	c.assign()
	// O status não existe no código: entra no enum só neste banco de teste,
	// como uma versão futura o traria.
	if _, err := e.Pool.Exec(t.Context(), "alter type ticket_status add value if not exists 'archived'"); err != nil {
		t.Fatal(err)
	}
	if _, err := e.Pool.Exec(t.Context(),
		"update tickets set status = 'archived' where id = $1", c.ticket.ID); err != nil {
		t.Fatal(err)
	}

	const want = "Este chamado está numa situação que não permite mesclar."
	status, _, raw := e.get(fmt.Sprintf("/api/tickets/%d/merge-targets", c.ticket.ID), c.anaToken)
	if status != http.StatusConflict {
		t.Fatalf("merge targets: status %d, body %s", status, raw)
	}
	var body map[string]any
	if err := json.Unmarshal(raw, &body); err != nil {
		t.Fatalf("decode merge targets error: %v", err)
	}
	if body["error"] != want {
		t.Errorf("merge targets error = %v, want %q", body["error"], want)
	}

	// O status é recusado antes da elegibilidade do destino, então o próprio
	// chamado serve de destino só para a rota chegar à checagem.
	if resp := e.mergeIntoClosed(c.ticket.ID, c.anaToken, "assigned", c.ticket.ID); resp.Status != http.StatusConflict || resp.Body["error"] != want {
		t.Errorf("merge from the attendance: status %d, body %v", resp.Status, resp.Body)
	}
}
