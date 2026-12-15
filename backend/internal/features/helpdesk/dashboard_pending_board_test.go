package helpdesk_test

import (
	"fmt"
	"net/http"
	"testing"
	"time"
)

func (d *dashboardFixture) setPendingAt(ticketID int64, at time.Time) {
	d.e.T.Helper()
	if _, err := d.e.Pool.Exec(d.e.T.Context(), "update tickets set pending_at = $2 where id = $1", ticketID, at); err != nil {
		d.e.T.Fatal(err)
	}
}

func TestDashboardPendingBoard(t *testing.T) {
	d := newDashboard(t)
	at := time.Now().Add(-time.Hour)

	var contab []ticketRow
	for i := 0; i < 12; i++ {
		ticket := d.assigned(d.contab.ID, d.orgA, d.anaToken)
		if resp := d.e.markPending(ticket.ID, d.anaToken, fmt.Sprintf("Aguardando o item %d", i)); resp.Status != http.StatusOK {
			t.Fatalf("mark pending: %d %v", resp.Status, resp.Body)
		}
		d.setPendingAt(ticket.ID, at.Add(-time.Duration(12-i)*time.Minute))
		contab = append(contab, ticket)
	}
	rh := d.assigned(d.rh.ID, d.orgB, d.rhToken)
	if resp := d.e.markPending(rh.ID, d.rhToken, "Aguardando o ponto"); resp.Status != http.StatusOK {
		t.Fatalf("mark pending: %d %v", resp.Status, resp.Body)
	}
	d.setPendingAt(rh.ID, at.Add(-2*time.Hour))

	board := func(path, token string) (int64, []any) {
		t.Helper()
		resp := d.e.Do(http.MethodGet, path, token, nil)
		if resp.Status != http.StatusOK {
			t.Fatalf("%s: status %d, body %v", path, resp.Status, resp.Body)
		}
		count, ok := resp.Body["count"].(float64)
		if !ok {
			t.Fatalf("%s: count = %v", path, resp.Body["count"])
		}
		tickets, ok := resp.Body["tickets"].([]any)
		if !ok {
			t.Fatalf("%s: tickets = %v", path, resp.Body["tickets"])
		}
		return int64(count), tickets
	}

	count, tickets := board("/api/dashboard/pending", d.supToken)
	if count != 12 || len(tickets) != 10 {
		t.Fatalf("supervisor: count %d, %d tickets", count, len(tickets))
	}
	for i, ticket := range contab[:10] {
		row := tickets[i].(map[string]any)
		if row["id"] != float64(ticket.ID) || row["protocol"] != ticket.Protocol {
			t.Fatalf("row %d = %v, want ticket %d", i, row, ticket.ID)
		}
		if row["reason"] != fmt.Sprintf("Aguardando o item %d", i) {
			t.Errorf("row %d reason = %v", i, row["reason"])
		}
		contact, ok := row["contact"].(map[string]any)
		if !ok {
			t.Fatalf("row %d: contact missing in the item: %v", i, row)
		}
		if contact["id"] != float64(ticket.ContactID) {
			t.Errorf("row %d: contact id = %v, want %d", i, contact["id"], ticket.ContactID)
		}
		if row["pendingAt"] == nil {
			t.Errorf("row %d: pendingAt (since when) missing in the item: %v", i, row)
		}
		if row["sector"] == nil {
			t.Errorf("row %d: sector missing in the item: %v", i, row)
		}
		if row["organizationName"] != "Prefeitura A" || row["municipalityName"] != "Itu" {
			t.Errorf("row %d: organization = %v, municipality = %v; want Prefeitura A, Itu", i, row["organizationName"], row["municipalityName"])
		}
	}
	if count, tickets := board("/api/dashboard/pending", d.anaToken); count != 12 || len(tickets) != 10 {
		t.Errorf("agent: count %d, %d tickets", count, len(tickets))
	}
	if got := d.e.Do(http.MethodGet, fmt.Sprintf("/api/dashboard/pending?sectorId=%d", d.rh.ID), d.supToken, nil).Status; got != http.StatusForbidden {
		t.Errorf("supervisor of the other sector: %d", got)
	}

	for _, path := range []string{
		"/api/dashboard/pending?period=7d",
		"/api/dashboard/pending?from=2020-01-01&to=2020-01-02",
	} {
		if got, rows := board(path, d.supToken); got != 12 || len(rows) != 10 {
			t.Errorf("%s: count %d, %d tickets", path, got, len(rows))
		}
	}

	count, tickets = board("/api/dashboard/pending", d.adminToken)
	if count != 13 || len(tickets) != 10 {
		t.Fatalf("administrator: count %d, %d tickets", count, len(tickets))
	}
	first := tickets[0].(map[string]any)
	firstSector, ok := first["sector"].(map[string]any)
	if !ok {
		t.Fatalf("administrator: sector missing in the first item: %v", first)
	}
	if first["id"] != float64(rh.ID) || firstSector["id"] != float64(d.rh.ID) {
		t.Fatalf("administrator first row = %v, want the RH ticket %d", first, rh.ID)
	}
	count, tickets = board(fmt.Sprintf("/api/dashboard/pending?sectorId=%d", d.contab.ID), d.adminToken)
	if count != 12 || len(tickets) != 10 || tickets[0].(map[string]any)["id"] != float64(contab[0].ID) {
		t.Fatalf("administrator with the sector: count %d, rows %v", count, tickets)
	}
	if got := d.e.Do(http.MethodGet, "/api/dashboard/pending?sectorId=9999", d.adminToken, nil).Status; got != http.StatusBadRequest {
		t.Errorf("unknown sector: %d", got)
	}
}

func TestDashboardPendingBoardAcceptsSeveralSectors(t *testing.T) {
	d := newDashboard(t)
	at := time.Now().Add(-time.Hour)
	pending := func(sectorID, org int64, token, reason string, when time.Time) ticketRow {
		ticket := d.assigned(sectorID, org, token)
		if resp := d.e.markPending(ticket.ID, token, reason); resp.Status != http.StatusOK {
			t.Fatalf("mark pending: %d %v", resp.Status, resp.Body)
		}
		d.setPendingAt(ticket.ID, when)
		return ticket
	}
	var contab, rh []ticketRow
	for i := 0; i < 6; i++ {
		contab = append(contab, pending(d.contab.ID, d.orgA, d.anaToken, fmt.Sprintf("Contab %d", i), at.Add(-time.Duration(6-i)*time.Minute)))
		rh = append(rh, pending(d.rh.ID, d.orgB, d.rhToken, fmt.Sprintf("RH %d", i), at.Add(-time.Duration(12-i)*time.Minute)))
	}

	board := func(path, token string) (int64, []any) {
		t.Helper()
		resp := d.e.Do(http.MethodGet, path, token, nil)
		if resp.Status != http.StatusOK {
			t.Fatalf("%s: status %d, body %v", path, resp.Status, resp.Body)
		}
		count, ok := resp.Body["count"].(float64)
		if !ok {
			t.Fatalf("%s: count = %v", path, resp.Body["count"])
		}
		tickets, ok := resp.Body["tickets"].([]any)
		if !ok {
			t.Fatalf("%s: tickets = %v", path, resp.Body["tickets"])
		}
		return int64(count), tickets
	}

	both := fmt.Sprintf("/api/dashboard/pending?sectorId=%d&sectorId=%d", d.contab.ID, d.rh.ID)
	count, tickets := board(both, d.adminToken)
	if count != 12 || len(tickets) != 10 {
		t.Fatalf("administrator with the two sectors: count %d, %d tickets", count, len(tickets))
	}
	want := append(append([]ticketRow{}, rh...), contab[:4]...)
	for i, ticket := range want {
		if row := tickets[i].(map[string]any); row["id"] != float64(ticket.ID) {
			t.Errorf("row %d = %v, want ticket %d", i, row, ticket.ID)
		}
	}
	if count, tickets := board(fmt.Sprintf("/api/dashboard/pending?sectorId=%d", d.contab.ID), d.adminToken); count != 6 || len(tickets) != 6 || tickets[0].(map[string]any)["id"] != float64(contab[0].ID) {
		t.Errorf("administrator with one sector: count %d, rows %v", count, tickets)
	}
	if count, _ := board(fmt.Sprintf("/api/dashboard/pending?sectorId=%d&sectorId=%d", d.contab.ID, d.contab.ID), d.supToken); count != 6 {
		t.Errorf("supervisor with own sector repeated: count %d", count)
	}
	for _, path := range []string{
		fmt.Sprintf("/api/dashboard/pending?sectorId=%d", d.rh.ID),
		both,
	} {
		resp := d.e.Do(http.MethodGet, path, d.supToken, nil)
		if resp.Status != http.StatusForbidden {
			t.Errorf("supervisor %s: status %d, body %v", path, resp.Status, resp.Body)
			continue
		}
		if resp.Body["count"] != nil || resp.Body["tickets"] != nil || resp.Body["queued"] != nil || resp.Body["inProgress"] != nil {
			t.Errorf("supervisor %s: another sector leaked in the refusal: %v", path, resp.Body)
		}
	}
	for _, path := range []string{
		"/api/dashboard/pending?sectorId=999999",
		fmt.Sprintf("/api/dashboard/pending?sectorId=%d&sectorId=999999", d.contab.ID),
	} {
		resp := d.e.Do(http.MethodGet, path, d.adminToken, nil)
		if resp.Status != http.StatusBadRequest || resp.Body["error"] != "Filtro inválido." {
			t.Errorf("%s: status %d, body %v", path, resp.Status, resp.Body)
		}
	}
}
