package helpdesk_test

import (
	"fmt"
	"net/http"
	"testing"
	"time"
)

func TestDashboardListsShowMostRecentAssignmentAfterReturn(t *testing.T) {
	d := newDashboard(t)
	ticket := d.assigned(d.contab.ID, d.orgA, d.anaToken)
	old := time.Now().Add(-24 * time.Hour)
	d.setTimes(ticket.ID, ticketTimes{assigned: &old})
	if resp := d.e.returnToQueue(ticket.ID, d.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("return: %v", resp.Body)
	}
	before := time.Now().Add(-time.Minute)
	if resp := d.e.assign(ticket.ID, d.biaToken); resp.Status != http.StatusOK {
		t.Fatalf("assign: %v", resp.Body)
	}
	resp := d.e.Do(http.MethodGet, "/api/dashboard/tickets", d.supToken, nil)
	if resp.Status != http.StatusOK {
		t.Fatalf("status: %d", resp.Status)
	}
	rows := resp.Body["inProgress"].([]any)
	got, err := time.Parse(time.RFC3339Nano, rows[0].(map[string]any)["assignedAt"].(string))
	if err != nil || got.Before(before) {
		t.Fatalf("assignedAt = %v, err %v", got, err)
	}
}

func TestDashboardListsAccessAndFilters(t *testing.T) {
	d := newDashboard(t)
	queued := d.received(d.contab.ID, d.orgA)
	d.received(d.rh.ID, d.orgB)
	assigned := d.assigned(d.contab.ID, d.orgA, d.anaToken)
	d.assigned(d.contab.ID, d.orgB, d.biaToken)
	path := fmt.Sprintf("/api/dashboard/tickets?sectorId=%d&organizationId=%d&assigneeId=%d&period=30d", d.contab.ID, d.orgA, d.ana.ID)
	resp := d.e.Do(http.MethodGet, path, d.supToken, nil)
	if resp.Status != http.StatusOK {
		t.Fatalf("status %d: %v", resp.Status, resp.Body)
	}
	for key, id := range map[string]int64{"queued": queued.ID, "inProgress": assigned.ID} {
		rows, ok := resp.Body[key].([]any)
		if !ok || len(rows) != 1 || rows[0].(map[string]any)["id"] != float64(id) {
			t.Errorf("%s: got %v, want ticket %d", key, resp.Body[key], id)
		}
	}
	all := d.e.Do(http.MethodGet, "/api/dashboard/tickets", d.adminToken, nil)
	if all.Status != http.StatusOK || len(all.Body["queued"].([]any)) != 2 || len(all.Body["inProgress"].([]any)) != 2 {
		t.Errorf("administrator sees all sectors: %d %v", all.Status, all.Body)
	}
	supervisor := d.e.Do(http.MethodGet, "/api/dashboard/tickets", d.supToken, nil)
	if supervisor.Status != http.StatusOK || len(supervisor.Body["queued"].([]any)) != 1 || len(supervisor.Body["inProgress"].([]any)) != 2 {
		t.Errorf("supervisor sees own sector: %d %v", supervisor.Status, supervisor.Body)
	}
	agent := d.e.Do(http.MethodGet, "/api/dashboard/tickets", d.anaToken, nil)
	if agent.Status != http.StatusOK || len(agent.Body["queued"].([]any)) != 1 || len(agent.Body["inProgress"].([]any)) != 2 {
		t.Errorf("agent sees own sector: %d %v", agent.Status, agent.Body)
	} else {
		for _, key := range []string{"queued", "inProgress"} {
			for _, row := range agent.Body[key].([]any) {
				item := row.(map[string]any)
				if item["sector"].(map[string]any)["id"] != float64(d.contab.ID) {
					t.Errorf("agent sees another sector in %s: %v", key, item)
				}
				if key == "inProgress" && item["assignee"] == nil {
					t.Errorf("agent: assignee missing in the in-progress line: %v", item)
				}
			}
		}
	}
	if got := d.e.Do(http.MethodGet, fmt.Sprintf("/api/dashboard/tickets?sectorId=%d", d.rh.ID), d.supToken, nil).Status; got != http.StatusForbidden {
		t.Errorf("other sector: %d", got)
	}
}

func TestDashboardAgentCannotReachAnotherSector(t *testing.T) {
	d := newDashboard(t)
	d.received(d.rh.ID, d.orgA)
	for _, path := range []string{"/api/dashboard/tickets", "/api/dashboard/pending"} {
		resp := d.e.Do(http.MethodGet, fmt.Sprintf("%s?sectorId=%d", path, d.rh.ID), d.anaToken, nil)
		if resp.Status != http.StatusForbidden {
			t.Errorf("%s asking for another sector: status %d, body %v", path, resp.Status, resp.Body)
			continue
		}
		if resp.Body["queued"] != nil || resp.Body["inProgress"] != nil || resp.Body["tickets"] != nil || resp.Body["count"] != nil {
			t.Errorf("%s: another sector leaked in the refusal: %v", path, resp.Body)
		}
	}
}

func dashboardListIDs(t *testing.T, label string, value any) map[int64]bool {
	t.Helper()
	rows, ok := value.([]any)
	if !ok {
		t.Fatalf("%s: list = %v", label, value)
	}
	out := make(map[int64]bool, len(rows))
	for _, row := range rows {
		out[int64(row.(map[string]any)["id"].(float64))] = true
	}
	return out
}

func assertDashboardListIDs(t *testing.T, label string, value any, want ...int64) {
	t.Helper()
	got := dashboardListIDs(t, label, value)
	if len(got) != len(want) {
		t.Errorf("%s: got %d tickets, want %d (%v)", label, len(got), len(want), want)
	}
	for _, id := range want {
		if !got[id] {
			t.Errorf("%s: ticket %d missing from %v", label, id, got)
		}
	}
}

func TestDashboardListsAcceptSeveralSectors(t *testing.T) {
	d := newDashboard(t)
	contabQueued := d.received(d.contab.ID, d.orgA)
	contabAssigned := d.assigned(d.contab.ID, d.orgA, d.anaToken)
	rhQueued := d.received(d.rh.ID, d.orgB)
	rhAssigned := d.assigned(d.rh.ID, d.orgB, d.rhToken)

	path := fmt.Sprintf("/api/dashboard/tickets?sectorId=%d&sectorId=%d", d.contab.ID, d.rh.ID)
	resp := d.e.Do(http.MethodGet, path, d.adminToken, nil)
	if resp.Status != http.StatusOK {
		t.Fatalf("status %d: %v", resp.Status, resp.Body)
	}
	assertDashboardListIDs(t, "queued", resp.Body["queued"], contabQueued.ID, rhQueued.ID)
	assertDashboardListIDs(t, "inProgress", resp.Body["inProgress"], contabAssigned.ID, rhAssigned.ID)

	for _, path := range []string{
		"/api/dashboard/tickets?sectorId=999999",
		fmt.Sprintf("/api/dashboard/tickets?sectorId=%d&sectorId=999999", d.contab.ID),
	} {
		resp := d.e.Do(http.MethodGet, path, d.adminToken, nil)
		if resp.Status != http.StatusBadRequest || resp.Body["error"] != "Filtro inválido." {
			t.Errorf("%s: status %d, body %v", path, resp.Status, resp.Body)
		}
	}
}

func TestDashboardListsAcceptAssigneeFromEachSector(t *testing.T) {
	d := newDashboard(t)
	anaTicket := d.assigned(d.contab.ID, d.orgA, d.anaToken)
	rhTicket := d.assigned(d.rh.ID, d.orgB, d.rhToken)
	d.assigned(d.contab.ID, d.orgA, d.biaToken)

	path := fmt.Sprintf("/api/dashboard/tickets?sectorId=%d&sectorId=%d&assigneeId=%d&assigneeId=%d", d.contab.ID, d.rh.ID, d.ana.ID, d.rhUser.ID)
	resp := d.e.Do(http.MethodGet, path, d.adminToken, nil)
	if resp.Status != http.StatusOK {
		t.Fatalf("status %d: %v", resp.Status, resp.Body)
	}
	assertDashboardListIDs(t, "inProgress", resp.Body["inProgress"], anaTicket.ID, rhTicket.ID)
}

func TestDashboardListsAcceptSeveralAssignees(t *testing.T) {
	d := newDashboard(t)
	anaTicket := d.assigned(d.contab.ID, d.orgA, d.anaToken)
	biaTicket := d.assigned(d.contab.ID, d.orgB, d.biaToken)
	queued := d.received(d.contab.ID, d.orgA)
	d.assigned(d.rh.ID, d.orgA, d.rhToken)

	path := fmt.Sprintf("/api/dashboard/tickets?sectorId=%d&assigneeId=%d&assigneeId=%d", d.contab.ID, d.ana.ID, d.bia.ID)
	resp := d.e.Do(http.MethodGet, path, d.adminToken, nil)
	if resp.Status != http.StatusOK {
		t.Fatalf("status %d: %v", resp.Status, resp.Body)
	}
	assertDashboardListIDs(t, "queued", resp.Body["queued"], queued.ID)
	assertDashboardListIDs(t, "inProgress", resp.Body["inProgress"], anaTicket.ID, biaTicket.ID)

	for _, path := range []string{
		fmt.Sprintf("/api/dashboard/tickets?assigneeId=%d", d.ana.ID),
		fmt.Sprintf("/api/dashboard/tickets?sectorId=%d&assigneeId=%d", d.contab.ID, d.rhUser.ID),
		fmt.Sprintf("/api/dashboard/tickets?sectorId=%d&assigneeId=999999", d.contab.ID),
	} {
		resp := d.e.Do(http.MethodGet, path, d.adminToken, nil)
		if resp.Status != http.StatusBadRequest || resp.Body["error"] != "Filtro inválido." {
			t.Errorf("%s: status %d, body %v", path, resp.Status, resp.Body)
		}
	}
}

func TestDashboardListsAcceptSeveralOrganizations(t *testing.T) {
	d := newDashboard(t)
	queuedA := d.received(d.contab.ID, d.orgA)
	queuedB := d.received(d.contab.ID, d.orgB)
	assignedA := d.assigned(d.contab.ID, d.orgA, d.anaToken)
	assignedB := d.assigned(d.rh.ID, d.orgB, d.rhToken)
	orgless := d.e.queuedTicket(d.contab.ID, fmt.Sprintf("IN-%d", d.next()), d.phone(d.next()))
	if orgless.OrganizationID != nil {
		t.Fatalf("orgless ticket has organization %d", *orgless.OrganizationID)
	}

	path := fmt.Sprintf("/api/dashboard/tickets?organizationId=%d&organizationId=%d", d.orgA, d.orgB)
	resp := d.e.Do(http.MethodGet, path, d.adminToken, nil)
	if resp.Status != http.StatusOK {
		t.Fatalf("status %d: %v", resp.Status, resp.Body)
	}
	assertDashboardListIDs(t, "queued", resp.Body["queued"], queuedA.ID, queuedB.ID)
	assertDashboardListIDs(t, "inProgress", resp.Body["inProgress"], assignedA.ID, assignedB.ID)

	for _, path := range []string{
		"/api/dashboard/tickets?organizationId=999999",
		fmt.Sprintf("/api/dashboard/tickets?organizationId=%d&organizationId=999999", d.orgA),
	} {
		resp := d.e.Do(http.MethodGet, path, d.adminToken, nil)
		if resp.Status != http.StatusBadRequest || resp.Body["error"] != "Filtro inválido." {
			t.Errorf("%s: status %d, body %v", path, resp.Status, resp.Body)
		}
	}
}

func TestDashboardListsKeepSectorAccessWithSeveralValues(t *testing.T) {
	d := newDashboard(t)
	d.received(d.contab.ID, d.orgA)
	d.received(d.rh.ID, d.orgA)
	contabPending := d.assigned(d.contab.ID, d.orgA, d.anaToken)
	d.e.markPending(contabPending.ID, d.anaToken, "Aguardando")
	rhPending := d.assigned(d.rh.ID, d.orgA, d.rhToken)
	d.e.markPending(rhPending.ID, d.rhToken, "Aguardando")

	for _, who := range []struct{ name, token string }{{"agent", d.anaToken}, {"supervisor", d.supToken}} {
		for _, path := range []string{"/api/dashboard/tickets", "/api/dashboard/pending"} {
			for _, query := range []string{
				"",
				fmt.Sprintf("?sectorId=%d", d.contab.ID),
				fmt.Sprintf("?sectorId=%d&sectorId=%d", d.contab.ID, d.contab.ID),
			} {
				resp := d.e.Do(http.MethodGet, path+query, who.token, nil)
				if resp.Status != http.StatusOK {
					t.Errorf("%s %s %s: status %d, body %v", who.name, path, query, resp.Status, resp.Body)
				}
			}
			for _, query := range []string{
				fmt.Sprintf("?sectorId=%d", d.rh.ID),
				fmt.Sprintf("?sectorId=%d&sectorId=%d", d.contab.ID, d.rh.ID),
			} {
				resp := d.e.Do(http.MethodGet, path+query, who.token, nil)
				if resp.Status != http.StatusForbidden {
					t.Errorf("%s %s %s: status %d, body %v", who.name, path, query, resp.Status, resp.Body)
					continue
				}
				if resp.Body["queued"] != nil || resp.Body["inProgress"] != nil || resp.Body["tickets"] != nil || resp.Body["count"] != nil {
					t.Errorf("%s %s %s: another sector leaked in the refusal: %v", who.name, path, query, resp.Body)
				}
			}
		}
	}
}
