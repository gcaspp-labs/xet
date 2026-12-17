package helpdesk_test

import (
	"fmt"
	"net/http"
	"slices"
	"testing"
	"time"
)

func classificationID(t *testing.T, body map[string]any) int64 {
	t.Helper()
	value, ok := body["id"].(float64)
	if !ok {
		t.Fatalf("classification without id: %v", body)
	}
	return int64(value)
}

func (e *testEnv) setTicketClassification(ticketID, classificationID int64) {
	e.T.Helper()
	if _, err := e.Pool.Exec(e.T.Context(), "update tickets set classification_id = $2 where id = $1", ticketID, classificationID); err != nil {
		e.T.Fatal(err)
	}
}

func TestClosedTicketsShowAndFilterByClassification(t *testing.T) {
	t.Parallel()
	c := newClosedList(t)
	e := c.e

	abertura := classificationID(t, e.createClassification(0, c.supToken, "Abertura", "Abertura"))
	duvidas := classificationID(t, e.createClassification(0, c.supToken, "Dúvidas", "Dúvidas"))
	erros := classificationID(t, e.createClassification(0, c.supToken, "Erros", "Erros"))
	if resp := e.Do(http.MethodPut, classificationActivePath(erros), c.supToken, map[string]any{"active": false}); resp.Status != http.StatusOK {
		t.Fatalf("deactivate classification: status %d, body %v", resp.Status, resp.Body)
	}
	admissao := classificationID(t, e.createClassification(c.rh, c.adminToken, "Admissão", "Admissão"))

	e.setTicketClassification(c.closedToday, abertura)
	e.setTicketClassification(c.closedYesterday, duvidas)
	e.setTicketClassification(c.closedTenDaysAgo, erros)
	e.setTicketClassification(c.rhDone, admissao)

	byProtocol := map[string]map[string]any{}
	for _, item := range e.DoPageItems("/api/closed-tickets", c.adminToken) {
		byProtocol[item["protocol"].(string)] = item
	}
	for protocol, want := range map[string]struct {
		id   int64
		name string
	}{
		"9001-000001": {abertura, "Abertura"},
		"9001-000002": {duvidas, "Dúvidas"},
		"9001-000003": {erros, "Erros"},
		"9001-000004": {0, ""},
		"9001-000005": {admissao, "Admissão"},
	} {
		item := byProtocol[protocol]
		if want.id == 0 {
			if item["classification"] != nil {
				t.Errorf("%s: classification = %v, want null", protocol, item["classification"])
			}
			continue
		}
		classification, ok := item["classification"].(map[string]any)
		if !ok || classification["id"] != float64(want.id) || classification["name"] != want.name {
			t.Errorf("%s: classification = %v, want %d %q", protocol, item["classification"], want.id, want.name)
		}
	}

	id := func(v int64) string { return fmt.Sprint(v) }
	c.expect(c.supToken, qs("classificationId", id(abertura)+","+id(duvidas)), "9001-000001", "9001-000002")
	c.expect(c.supToken, qsm("classificationId", id(abertura), "classificationId", id(duvidas)), "9001-000001", "9001-000002")
	c.expect(c.supToken, qs("classificationId", id(erros)), "9001-000003")
	c.expect(c.supToken, qs("classificationId", "none"), "9001-000004")
	c.expect(c.supToken, qs("classificationId", id(erros)+",none"), "9001-000003", "9001-000004")
	c.expect(c.supToken, qs("classificationId", id(abertura)+","+id(duvidas), "situation", "cancelled"))
	c.expect(c.supToken, qs("classificationId", id(erros)+",none", "situation", "cancelled"), "9001-000003")
	c.expect(c.supToken, qs("classificationId", id(erros)+",none", "q", "imposto"), "9001-000004")
	c.expect(c.adminToken, qs("classificationId", id(admissao)), "9001-000005")
	c.expect(c.adminToken, qs("classificationId", id(abertura)+","+id(admissao)), "9001-000005", "9001-000001")

	c.refuse(c.supToken, qs("classificationId", id(admissao)), http.StatusBadRequest)
	c.refuse(c.anaToken, qs("classificationId", id(admissao)), http.StatusBadRequest)
	c.refuse(c.adminToken, qs("classificationId", "999999"), http.StatusBadRequest)
	c.refuse(c.supToken, qs("classificationId", "x"), http.StatusBadRequest)
	c.refuse(c.supToken, qs("classificationId", "0"), http.StatusBadRequest)
	c.refuse(c.supToken, qs("classificationId", "-1"), http.StatusBadRequest)
}

func TestClosedTicketsClassificationCountsAndPages(t *testing.T) {
	t.Parallel()
	c := newClosedList(t)
	e := c.e

	erros := classificationID(t, e.createClassification(0, c.supToken, "Erros", "Erros"))
	for _, ticket := range []int64{c.closedToday, c.closedYesterday, c.closedTenDaysAgo} {
		e.setTicketClassification(ticket, erros)
	}
	for index := 1; index <= 11; index++ {
		inserted := e.insertClosed(closedTicket{
			protocol:     fmt.Sprintf("9001-2000%02d", index),
			closureType:  "resolved",
			sector:       c.sector.ID,
			contact:      c.maria,
			organization: &c.org,
			assignee:     c.ana.ID,
			subject:      fmt.Sprintf("Classificado %02d", index),
			closedAt:     dayStart(t, 0).AddDate(0, 0, -index).Add(time.Hour),
		})
		e.setTicketClassification(inserted, erros)
	}

	page := func(query string) ([]map[string]any, map[string]any) {
		items, resp := e.DoPage("/api/closed-tickets"+query, c.supToken)
		return items, resp.Body
	}
	items, body := page(qs("classificationId", fmt.Sprint(erros), "pageSize", "10"))
	if body["total"] != float64(14) || body["page"] != float64(1) || len(items) != 10 {
		t.Fatalf("classified page 1: total %v page %v items %d", body["total"], body["page"], len(items))
	}
	items, body = page(qs("classificationId", fmt.Sprint(erros), "pageSize", "10", "page", "2"))
	if body["total"] != float64(14) || body["page"] != float64(2) || len(items) != 4 {
		t.Fatalf("classified page 2: total %v page %v items %d", body["total"], body["page"], len(items))
	}
	items, body = page(qs("classificationId", "none"))
	if body["total"] != float64(1) || len(items) != 1 || items[0]["protocol"] != "9001-000004" {
		t.Fatalf("unclassified: total %v items %v", body["total"], protocols(items))
	}
	items, body = page(qs("classificationId", fmt.Sprint(erros)+",none", "pageSize", "10", "page", "2"))
	if body["total"] != float64(15) || body["page"] != float64(2) || len(items) != 5 {
		t.Fatalf("classified or unclassified page 2: total %v page %v items %d", body["total"], body["page"], len(items))
	}
}

func TestClosedTicketsClassificationSortsLikeText(t *testing.T) {
	t.Parallel()
	c := newClosedList(t)
	e := c.e

	zebra := classificationID(t, e.createClassification(0, c.supToken, "Zebra", "Zebra"))
	abertura := classificationID(t, e.createClassification(0, c.supToken, "abertura", "abertura"))
	arvore := classificationID(t, e.createClassification(0, c.supToken, "Árvore", "Árvore"))
	e.setTicketClassification(c.closedToday, zebra)
	e.setTicketClassification(c.closedYesterday, abertura)
	e.setTicketClassification(c.closedTenDaysAgo, arvore)

	c.expect(c.supToken, qs("sort", "classification", "direction", "asc"),
		"9001-000002", "9001-000003", "9001-000001", "9001-000004")
	c.expect(c.supToken, qs("sort", "classification", "direction", "desc"),
		"9001-000001", "9001-000003", "9001-000002", "9001-000004")
	c.expect(c.supToken, qs("sort", "classification", "direction", "asc", "classificationId", fmt.Sprint(arvore)),
		"9001-000003")
}

func TestClosedTicketClassificationOptions(t *testing.T) {
	t.Parallel()
	c := newClosedList(t)
	e := c.e

	duvidas := classificationID(t, e.createClassification(0, c.supToken, "Dúvidas", "Dúvidas"))
	erros := classificationID(t, e.createClassification(0, c.supToken, "Erros", "Erros"))
	if resp := e.Do(http.MethodPut, classificationActivePath(erros), c.supToken, map[string]any{"active": false}); resp.Status != http.StatusOK {
		t.Fatalf("deactivate classification: status %d, body %v", resp.Status, resp.Body)
	}
	admissao := classificationID(t, e.createClassification(c.rh, c.adminToken, "Admissão", "Admissão"))

	options := func(token, query string) []map[string]any {
		t.Helper()
		return e.DoList(http.MethodGet, "/api/closed-tickets/classifications"+query, token)
	}
	optionNames := func(items []map[string]any) []string {
		out := make([]string, len(items))
		for i, item := range items {
			out[i], _ = item["name"].(string)
		}
		return out
	}

	for _, token := range []string{c.anaToken, c.supToken} {
		items := options(token, "")
		if got := optionNames(items); !slices.Equal(got, []string{"Dúvidas", "Erros"}) {
			t.Fatalf("sector options = %v", got)
		}
		if items[0]["id"] != float64(duvidas) || items[0]["active"] != true || items[1]["id"] != float64(erros) || items[1]["active"] != false {
			t.Fatalf("option fields = %v", items)
		}
	}

	admin := options(c.adminToken, "")
	if got := optionNames(admin); !slices.Equal(got, []string{"Admissão", "Dúvidas", "Erros"}) {
		t.Fatalf("admin options = %v", got)
	}
	if got := optionNames(options(c.adminToken, qs("sectorId", fmt.Sprint(c.rh)))); !slices.Equal(got, []string{"Admissão"}) {
		t.Fatalf("admin RH options = %v", got)
	}
	if got := optionNames(options(c.adminToken, qs("sectorId", fmt.Sprint(c.sector.ID)))); !slices.Equal(got, []string{"Dúvidas", "Erros"}) {
		t.Fatalf("admin sector options = %v", got)
	}
	if got := options(c.adminToken, qs("sectorId", fmt.Sprint(c.rh))); len(got) != 1 || got[0]["id"] != float64(admissao) {
		t.Fatalf("admin RH option fields = %v", got)
	}

	for _, tc := range []struct {
		token, query string
		want         int
	}{
		{c.anaToken, qs("sectorId", fmt.Sprint(c.rh)), http.StatusForbidden},
		{c.supToken, qs("sectorId", fmt.Sprint(c.rh)), http.StatusForbidden},
		{c.adminToken, qs("sectorId", "9999"), http.StatusBadRequest},
		{c.adminToken, qs("sectorId", "x"), http.StatusBadRequest},
		{"", "", http.StatusUnauthorized},
	} {
		if resp := e.Do(http.MethodGet, "/api/closed-tickets/classifications"+tc.query, tc.token, nil); resp.Status != tc.want {
			t.Errorf("%s %q: status %d, want %d (%v)", tc.token, tc.query, resp.Status, tc.want, resp.Body)
		}
	}
}
