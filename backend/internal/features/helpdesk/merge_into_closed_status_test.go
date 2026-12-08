package helpdesk_test

import (
	"encoding/json"
	"fmt"
	"net/http"
	"testing"
)

func TestMergeRefusesAStatusItDoesNotKnow(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	c.assign()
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

	if resp := e.mergeIntoClosed(c.ticket.ID, c.anaToken, "assigned", c.ticket.ID); resp.Status != http.StatusConflict || resp.Body["error"] != want {
		t.Errorf("merge from the attendance: status %d, body %v", resp.Status, resp.Body)
	}
}
