package helpdesk_test

import (
	"fmt"
	"net/http"
	"slices"
	"testing"
)

func classificationID(t *testing.T, body map[string]any) int64 {
	t.Helper()
	value, ok := body["id"].(float64)
	if !ok {
		t.Fatalf("classification without id: %v", body)
	}
	return int64(value)
}

// closeClassification opens a ticket in the sector, registers its contact, assigns it and
// closes it through the API with the given classification (nil for none).
func (e *testEnv) closeClassification(t *testing.T, sectorID int64, token, phone, subject string, moduleID, organizationID int64, classificationID *int64) ticketRow {
	t.Helper()
	tk := e.queuedTicket(sectorID, "MSG-"+phone, phone)
	if resp := e.Do(http.MethodPut, fmt.Sprintf("/api/contacts/%d", tk.ContactID), token,
		map[string]any{"name": "Contato " + phone, "phone": phone, "organizationId": organizationID, "sectorIds": []int64{sectorID}}); resp.Status != http.StatusOK {
		t.Fatalf("register contact: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.assign(tk.ID, token); resp.Status != http.StatusOK {
		t.Fatalf("assign: status %d, body %v", resp.Status, resp.Body)
	}
	body := map[string]any{
		"subject": subject, "resolution": "Orientado.",
		"moduleIds": []int64{moduleID}, "organizationId": organizationID,
	}
	if classificationID != nil {
		body["classificationId"] = *classificationID
	}
	if resp := e.closeForm(tk.ID, token, body); resp.Status != http.StatusOK {
		t.Fatalf("close: status %d, body %v", resp.Status, resp.Body)
	}
	for _, row := range e.tickets(sectorID) {
		if row.ID == tk.ID {
			return row
		}
	}
	t.Fatalf("closed ticket %d not found", tk.ID)
	return ticketRow{}
}

func TestClosedTicketsShowAndFilterByClassification(t *testing.T) {
	t.Parallel()
	c := newClosedList(t)
	e := c.e
	e.connectSector(c.rh)

	abertura := classificationID(t, e.createClassification(0, c.supToken, "Abertura", "Abertura"))
	duvidas := classificationID(t, e.createClassification(0, c.supToken, "Dúvidas", "Dúvidas"))
	erros := classificationID(t, e.createClassification(0, c.supToken, "Erros", "Erros"))
	admissao := classificationID(t, e.createClassification(c.rh, c.adminToken, "Admissão", "Admissão"))

	aberturaTicket := e.closeClassification(t, c.sector.ID, c.anaToken, "5511900000001", "Abertura", c.modules[0], c.org, &abertura)
	duvidasTicket := e.closeClassification(t, c.sector.ID, c.anaToken, "5511900000002", "Dúvidas", c.modules[0], c.org, &duvidas)
	errosTicket := e.closeClassification(t, c.sector.ID, c.anaToken, "5511900000003", "Erros", c.modules[0], c.org, &erros)
	admissaoTicket := e.closeClassification(t, c.rh, c.rhToken, "5511900000004", "Admissão", c.rhModule, c.org, &admissao)
	if resp := e.Do(http.MethodPut, classificationActivePath(erros), c.supToken, map[string]any{"active": false}); resp.Status != http.StatusOK {
		t.Fatalf("deactivate classification: status %d, body %v", resp.Status, resp.Body)
	}

	byProtocol := map[string]map[string]any{}
	for _, item := range e.DoPageItems("/api/closed-tickets", c.adminToken) {
		byProtocol[item["protocol"].(string)] = item
	}
	for protocol, want := range map[string]struct {
		id   int64
		name string
	}{
		aberturaTicket.Protocol: {abertura, "Abertura"},
		duvidasTicket.Protocol:  {duvidas, "Dúvidas"},
		errosTicket.Protocol:    {erros, "Erros"},
		"9001-000004":           {0, ""},
		admissaoTicket.Protocol: {admissao, "Admissão"},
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
	c.expect(c.supToken, qs("classificationId", id(abertura)+","+id(duvidas)), duvidasTicket.Protocol, aberturaTicket.Protocol)
	c.expect(c.supToken, qsm("classificationId", id(abertura), "classificationId", id(duvidas)), duvidasTicket.Protocol, aberturaTicket.Protocol)
	c.expect(c.supToken, qs("classificationId", id(erros)), errosTicket.Protocol)
	c.expect(c.supToken, qs("classificationId", "none"), "9001-000001", "9001-000002", "9001-000003", "9001-000004")
	c.expect(c.supToken, qs("classificationId", id(erros)+",none"), errosTicket.Protocol, "9001-000001", "9001-000002", "9001-000003", "9001-000004")
	c.expect(c.supToken, qs("classificationId", id(abertura)+","+id(duvidas), "situation", "cancelled"))
	c.expect(c.supToken, qs("classificationId", id(erros)+",none", "situation", "cancelled"), "9001-000003")
	c.expect(c.supToken, qs("classificationId", id(erros)+",none", "q", "imposto"), "9001-000004")
	c.expect(c.adminToken, qs("classificationId", id(admissao)), admissaoTicket.Protocol)
	c.expect(c.adminToken, qs("classificationId", id(abertura)+","+id(admissao)), admissaoTicket.Protocol, aberturaTicket.Protocol)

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
	for index := 1; index <= 14; index++ {
		e.closeClassification(t, c.sector.ID, c.anaToken,
			fmt.Sprintf("55119100%05d", index), fmt.Sprintf("Classificado %02d", index), c.modules[0], c.org, &erros)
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
	if body["total"] != float64(4) || protocols(items) != "[9001-000001 9001-000002 9001-000003 9001-000004]" {
		t.Fatalf("unclassified: total %v items %v", body["total"], protocols(items))
	}
	items, body = page(qs("classificationId", fmt.Sprint(erros)+",none", "pageSize", "10", "page", "2"))
	if body["total"] != float64(18) || body["page"] != float64(2) || len(items) != 8 {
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
	zebraTicket := e.closeClassification(t, c.sector.ID, c.anaToken, "5511920000001", "Zebra", c.modules[0], c.org, &zebra)
	aberturaTicket := e.closeClassification(t, c.sector.ID, c.anaToken, "5511920000002", "Abertura", c.modules[0], c.org, &abertura)
	arvoreTicket := e.closeClassification(t, c.sector.ID, c.anaToken, "5511920000003", "Árvore", c.modules[0], c.org, &arvore)

	c.expect(c.supToken, qs("sort", "classification", "direction", "asc"),
		aberturaTicket.Protocol, arvoreTicket.Protocol, zebraTicket.Protocol,
		"9001-000001", "9001-000002", "9001-000003", "9001-000004")
	c.expect(c.supToken, qs("sort", "classification", "direction", "desc"),
		zebraTicket.Protocol, arvoreTicket.Protocol, aberturaTicket.Protocol,
		"9001-000004", "9001-000003", "9001-000002", "9001-000001")
	c.expect(c.supToken, qs("sort", "classification", "direction", "asc", "classificationId", fmt.Sprint(arvore)),
		arvoreTicket.Protocol)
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
