package helpdesk_test

import (
	"fmt"
	"net/http"
	"slices"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

func listIDs(items []map[string]any) []int64 {
	out := make([]int64, len(items))
	for i, item := range items {
		out[i] = int64(item["id"].(float64))
	}
	return out
}

func containsID(ids []int64, want int64) bool {
	for _, id := range ids {
		if id == want {
			return true
		}
	}
	return false
}

func TestAggregatedListsCoverEveryVisibleSector(t *testing.T) {
	t.Parallel()
	d := newDashboard(t)
	inactive := d.e.Sector("Inativo")
	d.e.User("inativo@exemplo.com", db.UserRoleAgent, &inactive.ID)
	d.e.connectSector(inactive.ID)
	inactiveToken := d.e.Login("inativo@exemplo.com", testPassword)
	if _, err := d.e.Pool.Exec(d.e.T.Context(), "update sectors set active = false where id = $1", inactive.ID); err != nil {
		d.e.T.Fatal(err)
	}

	queuedA := d.received(d.contab.ID, d.orgA)
	inProgressA := d.assigned(d.contab.ID, d.orgA, d.anaToken)
	inProgressB := d.assigned(d.rh.ID, d.orgB, d.rhToken)
	pendingB := d.assigned(d.rh.ID, d.orgB, d.rhToken)
	if resp := d.e.markPending(pendingB.ID, d.rhToken, "Aguardando documento"); resp.Status != http.StatusOK {
		t.Fatalf("mark pending: status %d, body %v", resp.Status, resp.Body)
	}
	queuedInactive := d.received(inactive.ID, d.orgA)

	adminQueue := d.e.DoList(http.MethodGet, "/api/tickets/queue", d.adminToken)
	adminIDs := listIDs(adminQueue)
	for _, want := range []int64{queuedA.ID, inProgressA.ID, inProgressB.ID, queuedInactive.ID} {
		if !containsID(adminIDs, want) {
			t.Errorf("administrator queue misses ticket %d: %v", want, adminIDs)
		}
	}
	// Setor pelo nome (Contabilidade, Inativo, RH) e, dentro dele, por chegada.
	wantOrder := []int64{queuedA.ID, inProgressA.ID, queuedInactive.ID, inProgressB.ID}
	if !slices.Equal(adminIDs, wantOrder) {
		t.Errorf("administrator queue order = %v, want %v", adminIDs, wantOrder)
	}
	adminPending := d.e.DoList(http.MethodGet, "/api/tickets/pending", d.adminToken)
	if ids := listIDs(adminPending); len(ids) != 1 || !containsID(ids, pendingB.ID) {
		t.Errorf("administrator pending = %v, want only ticket %d", ids, pendingB.ID)
	}

	agentQueue := d.e.DoList(http.MethodGet, "/api/tickets/queue", d.anaToken)
	if ids := listIDs(agentQueue); len(ids) != 2 || !containsID(ids, queuedA.ID) || !containsID(ids, inProgressA.ID) {
		t.Errorf("agent queue = %v, want tickets %d and %d", ids, queuedA.ID, inProgressA.ID)
	}
	if list := d.e.DoList(http.MethodGet, "/api/tickets/pending", d.anaToken); len(list) != 0 {
		t.Errorf("agent pending = %v, want none", list)
	}

	rhQueue := d.e.DoList(http.MethodGet, "/api/tickets/queue", d.rhToken)
	if ids := listIDs(rhQueue); len(ids) != 1 || ids[0] != inProgressB.ID {
		t.Errorf("sector user queue = %v, want only ticket %d", ids, inProgressB.ID)
	}
	rhPending := d.e.DoList(http.MethodGet, "/api/tickets/pending", d.rhToken)
	if ids := listIDs(rhPending); len(ids) != 1 || ids[0] != pendingB.ID {
		t.Errorf("sector user pending = %v, want only ticket %d", ids, pendingB.ID)
	}

	inactiveQueue := d.e.DoList(http.MethodGet, "/api/tickets/queue", inactiveToken)
	if ids := listIDs(inactiveQueue); len(ids) != 1 || ids[0] != queuedInactive.ID {
		t.Errorf("sector user queue = %v, want only ticket %d", ids, queuedInactive.ID)
	}

	for _, item := range adminQueue {
		sector, ok := item["sector"].(map[string]any)
		if !ok || sector["id"] == nil || sector["name"] == nil {
			t.Errorf("queue item without sector: %v", item)
		}
	}
	for _, item := range adminPending {
		sector, ok := item["sector"].(map[string]any)
		if !ok || sector["id"] == nil || sector["name"] == nil {
			t.Errorf("pending item without sector: %v", item)
		}
	}

	if ids := listIDs(d.e.DoList(http.MethodGet, fmt.Sprintf("/api/sectors/%d/tickets", d.contab.ID), d.anaToken)); len(ids) != 2 {
		t.Errorf("per-sector queue still works: %v", ids)
	}
	if list := d.e.DoList(http.MethodGet, fmt.Sprintf("/api/sectors/%d/pending-tickets", d.rh.ID), d.rhToken); len(list) != 1 {
		t.Errorf("per-sector pending still works: %v", list)
	}
}
