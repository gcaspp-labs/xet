package directory_test

import (
	"fmt"
	"net/http"
	"net/url"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

func TestContactListPages(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab, rh := e.Sector("Contabilidade"), e.Sector("RH")
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	admin := e.Login("admin@exemplo.com", testPassword)
	org := e.Organization(admin, "Prefeitura de Itu", "")
	if _, err := e.Pool.Exec(t.Context(), `
		with c as (
			insert into contacts (name, phone, organization_id, registered)
			select 'Contato ' || lpad(n::text, 2, '0'), '55119000000' || lpad(n::text, 2, '0'), $1::bigint, true
			from generate_series(1, 45) n
			returning id, name)
		insert into contact_sectors (contact_id, sector_id)
		select id, $2::bigint from c
		union all
		select id, $3::bigint from c where name <= 'Contato 05'`, org, contab.ID, rh.ID); err != nil {
		t.Fatal(err)
	}

	numbered := func(from, to int) []string {
		step := 1
		if to < from {
			step = -1
		}
		var out []string
		for n := from; n != to+step; n += step {
			out = append(out, fmt.Sprintf("Contato %02d", n))
		}
		return out
	}
	for _, tc := range []struct {
		query       string
		want        []string
		total, page float64
		size        float64
	}{
		{"", numbered(1, 10), 45, 1, 10},
		{"?page=2", numbered(11, 20), 45, 2, 10},
		{"?page=3", numbered(21, 30), 45, 3, 10},
		{"?page=5", numbered(41, 45), 45, 5, 10},
		{"?page=9", numbered(41, 45), 45, 5, 10},
		{"?page=abc", numbered(1, 10), 45, 1, 10},
		{"?page=0", numbered(1, 10), 45, 1, 10},
		{"?page=-2", numbered(1, 10), 45, 1, 10},
		{"?direction=desc", numbered(45, 36), 45, 1, 10},
		{"?sort=name&direction=desc&page=3", numbered(25, 16), 45, 3, 10},
		{"?sort=phone&direction=desc", numbered(1, 10), 45, 1, 10},
		{"?sort=name&direction=sideways", numbered(1, 10), 45, 1, 10},
		{"?pageSize=20", numbered(1, 20), 45, 1, 20},
		{"?pageSize=50", numbered(1, 45), 45, 1, 50},
		{"?pageSize=100", numbered(1, 45), 45, 1, 100},
		{"?pageSize=20&page=2", numbered(21, 40), 45, 2, 20},
		{"?pageSize=20&page=9", numbered(41, 45), 45, 3, 20},
		{fmt.Sprintf("?sectorId=%d", rh.ID), numbered(1, 5), 5, 1, 10},
		{fmt.Sprintf("?sectorId=%d", contab.ID), numbered(1, 10), 45, 1, 10},
		{"?q=" + url.QueryEscape("contato 3"), numbered(30, 39), 10, 1, 10},
		{fmt.Sprintf("?q=prefeitura&sectorId=%d&sort=name&direction=desc&page=2", contab.ID), numbered(35, 26), 45, 2, 10},
		{fmt.Sprintf("?q=prefeitura&sectorId=%d&page=5", rh.ID), numbered(1, 5), 5, 1, 10},
		{"?q=inexistente&page=3", nil, 0, 1, 10},
	} {
		items, resp := e.DoPage("/api/contacts"+tc.query, admin)
		if got := names(items); fmt.Sprint(got) != fmt.Sprint(tc.want) {
			t.Errorf("contacts%s: got %v, want %v", tc.query, got, tc.want)
		}
		if resp.Body["total"] != tc.total || resp.Body["page"] != tc.page || resp.Body["pageSize"] != tc.size {
			t.Errorf("contacts%s: total %v, page %v, page size %v; want %v, %v, %v",
				tc.query, resp.Body["total"], resp.Body["page"], resp.Body["pageSize"], tc.total, tc.page, tc.size)
		}
	}
}

func TestContactListSorts(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab := e.Sector("Contabilidade")
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	admin := e.Login("admin@exemplo.com", testPassword)
	ituHall := e.Organization(admin, "Prefeitura de Itu", "")
	saltoChamber := e.Organization(admin, "câmara de Salto", "")
	central := e.Organization(admin, "Órgão Central", "")
	e.Contact(admin, "Érica", "5511988880001", ituHall, contab.ID)
	e.Contact(admin, "bruno", "5511988880002", saltoChamber, contab.ID)
	e.Contact(admin, "ana", "5511988880003", saltoChamber, contab.ID)
	e.Contact(admin, "Bruno", "5511988880004", central, contab.ID)
	e.Contact(admin, "Álvaro", "5511988880005", ituHall, contab.ID)
	if _, err := e.Pool.Exec(t.Context(),
		`insert into contacts (name, phone, registered) values ('Zeca', '5511988880006', false)`); err != nil {
		t.Fatal(err)
	}

	for _, tc := range []struct {
		query string
		want  []string
	}{
		{"", []string{"Álvaro", "ana", "bruno", "Bruno", "Érica", "Zeca"}},
		{"?sort=name", []string{"Álvaro", "ana", "bruno", "Bruno", "Érica", "Zeca"}},
		{"?sort=name&direction=asc", []string{"Álvaro", "ana", "bruno", "Bruno", "Érica", "Zeca"}},
		{"?sort=name&direction=desc", []string{"Zeca", "Érica", "Bruno", "bruno", "ana", "Álvaro"}},
		{"?sort=organization", []string{"ana", "bruno", "Bruno", "Álvaro", "Érica", "Zeca"}},
		{"?sort=organization&direction=desc", []string{"Érica", "Álvaro", "Bruno", "bruno", "ana", "Zeca"}},
		{"?sort=municipality&direction=desc", []string{"Álvaro", "ana", "bruno", "Bruno", "Érica", "Zeca"}},
	} {
		if got := names(e.DoPageItems("/api/contacts"+tc.query, admin)); fmt.Sprint(got) != fmt.Sprint(tc.want) {
			t.Errorf("contacts%s: got %v, want %v", tc.query, got, tc.want)
		}
	}
}

func TestContactListTieBreakIsStable(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	admin := e.Login("admin@exemplo.com", testPassword)
	if _, err := e.Pool.Exec(t.Context(), `
		insert into contacts (name, phone, registered)
		select case when n % 2 = 0 then 'MARIA' else 'mária' end, '55119000000' || lpad(n::text, 2, '0'), false
		from generate_series(1, 30) n`); err != nil {
		t.Fatal(err)
	}
	for _, direction := range []string{"asc", "desc"} {
		var ids []float64
		for page := 1; page <= 3; page++ {
			for _, item := range e.DoPageItems(fmt.Sprintf("/api/contacts?direction=%s&page=%d", direction, page), admin) {
				ids = append(ids, item["id"].(float64))
			}
		}
		if len(ids) != 30 {
			t.Fatalf("%s: got %d contacts, want 30", direction, len(ids))
		}
		for i := 1; i < len(ids); i++ {
			if direction == "asc" && ids[i] <= ids[i-1] || direction == "desc" && ids[i] >= ids[i-1] {
				t.Fatalf("%s: ids out of order: %v", direction, ids)
			}
		}
	}
}

func TestContactListEmpty(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	items, resp := e.DoPage("/api/contacts?page=4", e.Login("admin@exemplo.com", testPassword))
	if len(items) != 0 || resp.Body["total"] != float64(0) || resp.Body["page"] != float64(1) {
		t.Errorf("empty list: %v", resp.Body)
	}
}

func TestContactListPageSizeValidation(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	admin := e.Login("admin@exemplo.com", testPassword)
	for _, query := range []string{"?pageSize=15", "?pageSize=0", "?pageSize=abc", "?pageSize=-10"} {
		if resp := e.Do(http.MethodGet, "/api/contacts"+query, admin, nil); resp.Status != http.StatusBadRequest {
			t.Errorf("contacts%s: status %d, want 400", query, resp.Status)
		}
	}
}

func TestContactListFiltersAsLists(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab, rh := e.Sector("Contabilidade"), e.Sector("RH")
	e.User("agent@exemplo.com", db.UserRoleAgent, &contab.ID)
	agent := e.Login("agent@exemplo.com", testPassword)
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	admin := e.Login("admin@exemplo.com", testPassword)
	itu, peruibe := e.Municipality("Itu"), e.Municipality("Peruíbe")
	organization := func(name string, municipality int64) int64 {
		t.Helper()
		resp := e.Do(http.MethodPost, "/api/organizations", admin, map[string]any{"name": name, "municipalityId": municipality})
		if resp.Status != http.StatusCreated {
			t.Fatalf("organization %s: status %d, body %v", name, resp.Status, resp.Body)
		}
		return id(resp.Body)
	}
	camaraItu := organization("Câmara Itu", itu)
	prefeituraItu := organization("Prefeitura Itu", itu)
	camaraPeruibe := organization("Câmara Peruíbe", peruibe)
	module := func(sectorID int64, name string) int64 {
		t.Helper()
		resp := e.Do(http.MethodPost, fmt.Sprintf("/api/sectors/%d/modules", sectorID), admin, map[string]string{"name": name})
		if resp.Status != http.StatusCreated {
			t.Fatalf("module %s: status %d, body %v", name, resp.Status, resp.Body)
		}
		return id(resp.Body)
	}
	folha, ponto := module(contab.ID, "Folha"), module(rh.ID, "Ponto")

	e.Contact(admin, "Ana", "5511988880001", camaraItu, contab.ID)
	e.Contact(admin, "Bia", "5511988880002", prefeituraItu, rh.ID)
	e.Contact(admin, "Cris", "5511988880003", camaraPeruibe, contab.ID)
	resp := e.Do(http.MethodPost, "/api/contacts", admin, map[string]any{"name": "Dora", "phone": "5511988880004", "organizationId": camaraItu,
		"sectorIds": []int64{contab.ID, rh.ID}, "moduleIds": []int64{folha}})
	if resp.Status != http.StatusCreated {
		t.Fatalf("create: status %d, body %v", resp.Status, resp.Body)
	}
	resp = e.Do(http.MethodPost, "/api/contacts", admin, map[string]any{"name": "Elis", "phone": "5511988880005", "organizationId": prefeituraItu,
		"sectorIds": []int64{rh.ID}, "moduleIds": []int64{ponto}})
	if resp.Status != http.StatusCreated {
		t.Fatalf("create: status %d, body %v", resp.Status, resp.Body)
	}

	for _, tc := range []struct {
		query string
		want  []string
	}{
		{fmt.Sprintf("?sectorId=%d,%d", contab.ID, rh.ID), []string{"Ana", "Bia", "Cris", "Dora", "Elis"}},
		{fmt.Sprintf("?sectorId=%d&sectorId=%d", contab.ID, rh.ID), []string{"Ana", "Bia", "Cris", "Dora", "Elis"}},
		{fmt.Sprintf("?sectorId=%d,%d", contab.ID, contab.ID), []string{"Ana", "Cris", "Dora"}},
		{fmt.Sprintf("?sectorId=%d,%d", contab.ID, 999999), []string{"Ana", "Cris", "Dora"}},
		{fmt.Sprintf("?moduleId=%d,%d", folha, ponto), []string{"Dora", "Elis"}},
		{fmt.Sprintf("?municipalityId=%d,%d", itu, peruibe), []string{"Ana", "Bia", "Cris", "Dora", "Elis"}},
		{fmt.Sprintf("?municipalityId=%d", peruibe), []string{"Cris"}},
		{fmt.Sprintf("?organizationId=%d,%d", camaraItu, camaraPeruibe), []string{"Ana", "Cris", "Dora"}},
		{fmt.Sprintf("?sectorId=%d,%d&organizationId=%d,%d", contab.ID, rh.ID, camaraItu, prefeituraItu), []string{"Ana", "Bia", "Dora", "Elis"}},
		{fmt.Sprintf("?sectorId=%d&moduleId=%d&q=elis", rh.ID, folha), nil},
		{fmt.Sprintf("?sectorId=%d&moduleId=%d", rh.ID, folha), []string{"Dora"}},
		{fmt.Sprintf("?sectorId=%d,%d&q=prefeitura", rh.ID, contab.ID), []string{"Bia", "Elis"}},
	} {
		if got := names(e.DoPageItems("/api/contacts"+tc.query, agent)); fmt.Sprint(got) != fmt.Sprint(tc.want) {
			t.Errorf("contacts%s: got %v, want %v", tc.query, got, tc.want)
		}
	}

	items, resp := e.DoPage(fmt.Sprintf("/api/contacts?sectorId=%d,%d&pageSize=20&page=2", contab.ID, rh.ID), admin)
	if len(items) != 5 || resp.Body["total"] != float64(5) || resp.Body["page"] != float64(1) || resp.Body["pageSize"] != float64(20) {
		t.Errorf("filtered page beyond last: %v", resp.Body)
	}
	items, resp = e.DoPage(fmt.Sprintf("/api/contacts?sectorId=%d,%d&pageSize=20&page=1", contab.ID, rh.ID), admin)
	if len(items) != 5 || resp.Body["total"] != float64(5) {
		t.Errorf("filtered first page: %v", resp.Body)
	}
	for _, query := range []string{"?sectorId=abc", "?sectorId=1,abc", "?moduleId=0", "?municipalityId=1,x", "?organizationId=-1"} {
		if resp := e.Do(http.MethodGet, "/api/contacts"+query, admin, nil); resp.Status != http.StatusUnprocessableEntity {
			t.Errorf("contacts%s: status %d, want 422", query, resp.Status)
		}
	}
}

func TestContactListReachableOnly(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	admin := e.Login("admin@exemplo.com", testPassword)
	org := e.Organization(admin, "Prefeitura de Itu", "")
	if _, err := e.Pool.Exec(t.Context(), `
		insert into contacts (name, phone, organization_id, registered) values
		('Cadastrado', '5511900000001', $1, true),
		('Nao cadastrado', '5511900000003', null, false),
		('Nao cadastrado sem telefone', null, null, false)`, org); err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		query string
		want  []string
		total float64
	}{
		{"", []string{"Cadastrado", "Nao cadastrado", "Nao cadastrado sem telefone"}, 3},
		{"?reachable=true", []string{"Cadastrado"}, 1},
		{"?reachable=false", []string{"Cadastrado", "Nao cadastrado", "Nao cadastrado sem telefone"}, 3},
	} {
		items, resp := e.DoPage("/api/contacts"+tc.query, admin)
		if got := names(items); fmt.Sprint(got) != fmt.Sprint(tc.want) {
			t.Errorf("contacts%s: got %v, want %v", tc.query, got, tc.want)
		}
		if resp.Body["total"] != tc.total {
			t.Errorf("contacts%s: total %v, want %v", tc.query, resp.Body["total"], tc.total)
		}
	}
	if resp := e.Do(http.MethodGet, "/api/contacts?reachable=talvez", admin, nil); resp.Status != http.StatusUnprocessableEntity {
		t.Errorf("contacts?reachable=talvez: status %d, want 422", resp.Status)
	}
}
