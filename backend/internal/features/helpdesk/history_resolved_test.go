package helpdesk_test

import (
	"fmt"
	"net/http"
	"net/url"
	"testing"
	"time"
)

type historyStates struct {
	*historySearch
	protocols map[int64]string
}

func newHistoryStates(h *historySearch) *historyStates {
	return &historyStates{historySearch: h, protocols: map[int64]string{}}
}

func (h *historyStates) insert(status string, closure *string, resolution *string, channel string, sectorID int64, mergedInto *int64) int64 {
	h.e.T.Helper()
	h.next++
	protocol := fmt.Sprintf("8200-%06d", h.next)
	arrived := time.Date(2026, 3, 1, 12, 0, 0, 0, time.UTC).Add(time.Duration(h.next) * time.Minute)
	startedAt := &arrived
	var (
		assignee      *int64
		endedAt       *time.Time
		closedAt      *time.Time
		closedBy      *int64
		closureType   *string
		subject       *string
		resolutionVal = resolution
		pendingReason *string
		pendingBy     *int64
		pendingAt     *time.Time
	)
	switch status {
	case "queued":
	case "in_progress":
		assignee = &h.ana.ID
	case "pending":
		pendingReason = new("Aguardando")
		pendingBy = &h.ana.ID
		pendingAt = &arrived
	case "closed":
		assignee = &h.ana.ID
		endedAt = &arrived
		closedAt = &arrived
		closedBy = &h.ana.ID
		closureType = closure
		if *closure != "merged" {
			value := "Assunto " + protocol
			subject = &value
		} else {
			resolutionVal = nil
		}
	}
	var id int64
	err := h.e.Pool.QueryRow(h.e.T.Context(), `
		insert into tickets (protocol, sector_id, contact_id, organization_id, status, assignee_id,
		    arrived_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution,
		    channel, pending_reason, pending_by_id, pending_at, merged_into_ticket_id)
		values ($1, $2, $3, $4, $5::ticket_status, $6, $7, $8, $9, $10, $11, $12::closure_type, $13, $14,
		    $15::ticket_channel, $16, $17, $18, $19)
		returning id`,
		protocol, sectorID, h.ticket.ContactID, h.org, status, assignee,
		arrived, startedAt, endedAt, closedAt, closedBy, closureType, subject, resolutionVal,
		channel, pendingReason, pendingBy, pendingAt, mergedInto).Scan(&id)
	if err != nil {
		h.e.T.Fatal(err)
	}
	h.protocols[id] = protocol
	return id
}

func (h *historyStates) resolved() *string {
	return new("resolved")
}

func (h *historyStates) item(token, query string) ([]map[string]any, response) {
	h.e.T.Helper()
	return h.result(token, query)
}

func (h *historyStates) get(path, token string) ([]map[string]any, response) {
	h.e.T.Helper()
	items, resp := h.e.DoPage(path, token)
	if resp.Status != http.StatusOK {
		h.e.T.Fatalf("%s: status %d, body %v", path, resp.Status, resp.Body)
	}
	return items, resp
}

func TestContactHistoryCarriesResolution(t *testing.T) {
	t.Parallel()
	h := newHistorySearch(t)
	st := newHistoryStates(h)
	withResolution := st.insert("closed", st.resolved(), new("Enviada a segunda via."), "whatsapp", h.sector.ID, nil)
	without := h.ticket.ID

	items := h.page(h.anaToken, "")
	if len(items) != 2 {
		t.Fatalf("itens: %v", protocols(items))
	}
	for _, item := range items {
		value, ok := item["resolution"]
		if !ok {
			t.Fatalf("item sem o campo resolution: %v", item)
		}
		switch id(item) {
		case withResolution:
			if value != "Enviada a segunda via." {
				t.Errorf("resolution do encerrado: %v", value)
			}
		case without:
			if value != nil {
				t.Errorf("resolution do ativo: %v", value)
			}
		}
	}
}

func TestContactHistoryResolvedFilter(t *testing.T) {
	t.Parallel()
	h := newHistorySearch(t)
	st := newHistoryStates(h)
	rhSector := *h.e.userSector("rh@exemplo.com")

	first := st.insert("closed", st.resolved(), new("Resolvida primeira"), "whatsapp", h.sector.ID, nil)
	avulso := st.insert("closed", st.resolved(), new("Resolvida avulso"), "phone", h.sector.ID, nil)
	current := st.insert("closed", st.resolved(), new("Resolvida atual"), "whatsapp", h.sector.ID, nil)
	merged := st.insert("closed", new("merged"), nil, "whatsapp", h.sector.ID, &first)
	st.insert("closed", new("cancelled"), nil, "whatsapp", h.sector.ID, nil)
	st.insert("closed", new("transferred"), nil, "whatsapp", h.sector.ID, nil)
	st.insert("pending", nil, nil, "whatsapp", h.sector.ID, nil)
	st.insert("in_progress", nil, nil, "whatsapp", rhSector, nil)

	all := h.page(h.adminToken, "")
	if len(all) != 9 {
		t.Fatalf("sem filtro: %v", protocols(all))
	}
	for _, item := range all {
		if id(item) == merged && item["resolution"] != nil {
			t.Errorf("mesclado com resolução: %v", item["resolution"])
		}
	}

	items, resp := st.item(h.adminToken, "?resolved=1")
	want := fmt.Sprint([]string{st.protocols[current], st.protocols[avulso], st.protocols[first]})
	if got := protocols(items); got != want {
		t.Fatalf("resolved=1: %s, esperado %s", got, want)
	}
	if resp.Body["total"] != float64(3) {
		t.Errorf("resolved=1: total %v", resp.Body["total"])
	}
	for _, item := range items {
		if item["resolution"] == nil {
			t.Errorf("item filtrado sem resolução: %v", item)
		}
	}

	items, resp = st.item(h.adminToken, fmt.Sprintf("?resolved=1&exclude=%d", current))
	if got, want := protocols(items), fmt.Sprint([]string{st.protocols[avulso], st.protocols[first]}); got != want {
		t.Fatalf("exclude do chamado atual: %s, esperado %s", got, want)
	}
	if resp.Body["total"] != float64(2) {
		t.Errorf("exclude do chamado atual: total %v", resp.Body["total"])
	}

	items, _ = st.item(h.adminToken, fmt.Sprintf("?resolved=1&exclude=%d", first))
	if got, want := protocols(items), fmt.Sprint([]string{st.protocols[current], st.protocols[avulso]}); got != want {
		t.Errorf("exclude de outro chamado: %s, esperado %s", got, want)
	}

	items, resp = st.item(h.adminToken, fmt.Sprintf("?exclude=%d", first))
	if got, want := protocols(items), protocols(all); got != want {
		t.Errorf("exclude sem resolved=1 mudou o resultado: %s, esperado %s", got, want)
	}
	if resp.Body["total"] != float64(9) {
		t.Errorf("exclude sem resolved=1: total %v", resp.Body["total"])
	}

	items = h.page(h.anaToken, "?resolved=1")
	if got, want := protocols(items), fmt.Sprint([]string{st.protocols[current], st.protocols[avulso], st.protocols[first]}); got != want {
		t.Errorf("resolved=1 para o atendente: %s, esperado %s", got, want)
	}
	if items := h.page(h.rhToken, "?resolved=1"); len(items) != 0 {
		t.Errorf("resolved=1 para outro setor: %v", protocols(items))
	}
}

func TestContactHistoryResolvedPaginatesAndSearches(t *testing.T) {
	t.Parallel()
	h := newHistorySearch(t)
	st := newHistoryStates(h)
	var ids []int64
	for i := 1; i <= 21; i++ {
		ids = append(ids, st.insert("closed", st.resolved(), new(fmt.Sprintf("Resolvida %02d", i)), "whatsapp", h.sector.ID, nil))
	}
	cancelled := st.insert("closed", new("cancelled"), nil, "whatsapp", h.sector.ID, nil)
	if _, err := h.e.Pool.Exec(h.e.T.Context(), "update tickets set subject = 'Resolvida cancelada' where id = $1", cancelled); err != nil {
		t.Fatal(err)
	}

	items, resp := h.result(h.anaToken, "?resolved=1")
	if resp.Body["total"] != float64(21) || resp.Body["page"] != float64(1) || len(items) != 20 {
		t.Fatalf("primeira página: total %v, page %v, itens %d", resp.Body["total"], resp.Body["page"], len(items))
	}
	if id(items[0]) != ids[20] || id(items[19]) != ids[1] {
		t.Errorf("ordem da primeira página: %v", protocols(items))
	}
	items, resp = h.result(h.anaToken, "?resolved=1&page=2")
	if resp.Body["total"] != float64(21) || resp.Body["page"] != float64(2) || len(items) != 1 {
		t.Fatalf("segunda página: total %v, page %v, itens %d", resp.Body["total"], resp.Body["page"], len(items))
	}
	if id(items[0]) != ids[0] {
		t.Errorf("segunda página: %v", protocols(items))
	}

	items, resp = h.result(h.anaToken, "?resolved=1&q="+url.QueryEscape("cancelada"))
	if resp.Body["total"] != float64(0) || len(items) != 0 {
		t.Errorf("busca do cancelado dentro do filtro: total %v, itens %v", resp.Body["total"], protocols(items))
	}
	items, resp = h.result(h.anaToken, "?resolved=1&q="+url.QueryEscape("resolvida"))
	if resp.Body["total"] != float64(21) || len(items) != 20 {
		t.Errorf("busca resolvida dentro do filtro: total %v, itens %d", resp.Body["total"], len(items))
	}
	items, resp = h.result(h.anaToken, "?q="+url.QueryEscape("resolvida"))
	if resp.Body["total"] != float64(22) || len(items) != 20 {
		t.Errorf("busca sem filtro: total %v, itens %d", resp.Body["total"], len(items))
	}

	items, resp = h.result(h.anaToken, "?resolved=1&q="+url.QueryEscape("resolvida 01"))
	if resp.Body["total"] != float64(1) || len(items) != 1 || id(items[0]) != ids[0] {
		t.Errorf("busca dentro do filtro: total %v, itens %v", resp.Body["total"], protocols(items))
	}

	items, resp = h.result(h.anaToken, fmt.Sprintf("?resolved=1&exclude=%d&sort=protocol&direction=asc", ids[20]))
	if resp.Body["total"] != float64(20) || len(items) != 20 || id(items[0]) != ids[0] {
		t.Errorf("exclude com ordenação: total %v, itens %d, primeira %v", resp.Body["total"], len(items), protocols(items[:min(1, len(items))]))
	}
}

func TestOrganizationHistoryResolvedFilter(t *testing.T) {
	t.Parallel()
	h := newHistorySearch(t)
	st := newHistoryStates(h)
	rhSector := *h.e.userSector("rh@exemplo.com")
	orgPath := fmt.Sprintf("/api/organizations/%d/tickets", h.org)

	resolved := st.insert("closed", st.resolved(), new("Resolvida no órgão"), "whatsapp", h.sector.ID, nil)
	avulso := st.insert("closed", st.resolved(), new("Avulso no órgão"), "phone", h.sector.ID, nil)
	otherSector := st.insert("closed", st.resolved(), new("Resolvida no RH"), "whatsapp", rhSector, nil)
	current := st.insert("closed", st.resolved(), new("Resolvida atual"), "whatsapp", h.sector.ID, nil)
	merged := st.insert("closed", new("merged"), nil, "whatsapp", h.sector.ID, &resolved)
	st.insert("closed", new("cancelled"), nil, "whatsapp", h.sector.ID, nil)
	st.insert("closed", new("transferred"), nil, "whatsapp", h.sector.ID, nil)
	st.insert("pending", nil, nil, "whatsapp", h.sector.ID, nil)

	items, resp := st.get(orgPath+"?resolved=1", h.adminToken)
	want := fmt.Sprint([]string{st.protocols[current], st.protocols[otherSector], st.protocols[avulso], st.protocols[resolved]})
	if got := protocols(items); got != want {
		t.Fatalf("resolved=1 no órgão: %s, esperado %s", got, want)
	}
	if resp.Body["total"] != float64(4) {
		t.Errorf("resolved=1 no órgão: total %v", resp.Body["total"])
	}
	for _, item := range items {
		if item["resolution"] == nil {
			t.Errorf("item do órgão sem resolução: %v", item)
		}
		if id(item) == merged {
			t.Errorf("mesclado entrou no filtro: %v", item)
		}
	}

	items, resp = st.get(orgPath+fmt.Sprintf("?resolved=1&exclude=%d", current), h.adminToken)
	if got, want := protocols(items), fmt.Sprint([]string{st.protocols[otherSector], st.protocols[avulso], st.protocols[resolved]}); got != want {
		t.Errorf("exclude no órgão: %s, esperado %s", got, want)
	}
	if resp.Body["total"] != float64(3) {
		t.Errorf("exclude no órgão: total %v", resp.Body["total"])
	}

	all, allResp := st.get(orgPath, h.adminToken)
	if allResp.Body["total"] != float64(8) {
		t.Errorf("sem filtro no órgão: total %v", allResp.Body["total"])
	}
	items, resp = st.get(orgPath+fmt.Sprintf("?exclude=%d", resolved), h.adminToken)
	if got, want := protocols(items), protocols(all); got != want || resp.Body["total"] != allResp.Body["total"] {
		t.Errorf("exclude sem resolved=1 no órgão mudou o resultado: %s, esperado %s", got, want)
	}

	items = h.e.DoPageItems(orgPath+"?resolved=1", h.anaToken)
	if got, want := protocols(items), fmt.Sprint([]string{st.protocols[current], st.protocols[avulso], st.protocols[resolved]}); got != want {
		t.Errorf("resolved=1 no órgão para o atendente: %s, esperado %s", got, want)
	}
	items = h.e.DoPageItems(orgPath+"?resolved=1", h.rhToken)
	if got, want := protocols(items), fmt.Sprint([]string{st.protocols[otherSector]}); got != want {
		t.Errorf("resolved=1 no órgão para outro setor: %s, esperado %s", got, want)
	}
	resp = h.e.Do(http.MethodGet, orgPath+"?resolved=1", h.rhToken, nil)
	if resp.Body["items"] == nil {
		t.Fatalf("histórico do órgão para outro setor: status %d, body %v", resp.Status, resp.Body)
	}
}
