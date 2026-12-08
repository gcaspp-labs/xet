package helpdesk_test

import (
	"fmt"
	"net/http"
	"testing"
)

func TestAssignmentLogsShowTheMergeOfTheClosedTicket(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	a, b, _, _ := c.pendingAndClosed()
	if resp := e.mergeIntoPending(b.ID, c.anaToken, a.ID); resp.Status != http.StatusOK {
		t.Fatalf("merge: status %d, body %v", resp.Status, resp.Body)
	}

	notices := 0
	for _, entry := range e.DoList(http.MethodGet, fmt.Sprintf("/api/tickets/%d/assignments", a.ID), c.biaToken) {
		if entry["action"] != "ticket_closed_by_merge" {
			continue
		}
		notices++
		if entry["mergedProtocol"] != b.Protocol || entry["reason"] != nil {
			t.Fatalf("merge notice = %v", entry)
		}
		if entry["actor"].(map[string]any)["name"] != "ana@exemplo.com" {
			t.Fatalf("merge notice actor = %v", entry["actor"])
		}
	}
	if notices != 1 {
		t.Fatalf("merge notices in A = %d", notices)
	}

	plain := e.queuedTicket(c.sector.ID, "MSG-30", "5511955554444")
	for _, id := range []int64{b.ID, plain.ID} {
		for _, entry := range e.DoList(http.MethodGet, fmt.Sprintf("/api/tickets/%d/assignments", id), c.biaToken) {
			if entry["action"] == "ticket_closed_by_merge" {
				t.Fatalf("ticket %d brought the merge notice of A: %v", id, entry)
			}
		}
	}
}

func TestAssignmentLogsShowTheCancellationReasonOfTheMerge(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	b := c.pendingThenNewTicket()
	a := c.ticket
	const reason = "Cliente desistiu do pedido"
	if resp := e.cancel(b.ID, c.anaToken, reason); resp.Status != http.StatusOK {
		t.Fatalf("cancel: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.mergeIntoPending(b.ID, c.anaToken, a.ID); resp.Status != http.StatusOK {
		t.Fatalf("merge: status %d, body %v", resp.Status, resp.Body)
	}
	found := false
	for _, entry := range e.DoList(http.MethodGet, fmt.Sprintf("/api/tickets/%d/assignments", a.ID), c.biaToken) {
		if entry["action"] != "ticket_closed_by_merge" {
			continue
		}
		found = true
		if entry["reason"] != reason || entry["mergedProtocol"] != b.Protocol {
			t.Fatalf("merge notice of the cancelled ticket = %v", entry)
		}
	}
	if !found {
		t.Fatalf("no merge notice with the cancellation reason")
	}
}
