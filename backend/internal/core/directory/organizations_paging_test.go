package directory_test

import (
	"fmt"
	"net/http"
	"net/url"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

func TestOrganizationListPages(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	admin := e.Login("admin@exemplo.com", testPassword)
	itu, salto := e.Municipality("Itu"), e.Municipality("Salto")
	if _, err := e.Pool.Exec(t.Context(), `
		insert into organizations (name, municipality_id)
		select 'Órgão ' || lpad(n::text, 2, '0'), case when n <= 40 then $1::bigint else $2::bigint end
		from generate_series(1, 45) n`, itu, salto); err != nil {
		t.Fatal(err)
	}

	numbered := func(from, to int) []string {
		step := 1
		if to < from {
			step = -1
		}
		var out []string
		for n := from; n != to+step; n += step {
			out = append(out, fmt.Sprintf("Órgão %02d", n))
		}
		return out
	}
	withThree := append([]string{"Órgão 03", "Órgão 13", "Órgão 23"}, numbered(30, 39)...)
	withThree = append(withThree, "Órgão 43")
	for _, tc := range []struct {
		query       string
		want        []string
		total, page float64
	}{
		{"", numbered(1, 20), 45, 1},
		{"?page=2", numbered(21, 40), 45, 2},
		{"?page=3", numbered(41, 45), 45, 3},
		{"?page=9", numbered(41, 45), 45, 3},
		{"?page=abc", numbered(1, 20), 45, 1},
		{"?page=0", numbered(1, 20), 45, 1},
		{"?direction=desc", numbered(45, 26), 45, 1},
		{"?sort=name&direction=desc&page=3", numbered(5, 1), 45, 3},
		{"?sort=municipality&direction=desc", append(numbered(45, 41), numbered(40, 26)...), 45, 1},
		{"?sort=phone&direction=desc", numbered(1, 20), 45, 1},
		{"?sort=name&direction=sideways", numbered(1, 20), 45, 1},
		{fmt.Sprintf("?municipalityId=%d", salto), numbered(41, 45), 5, 1},
		{"?q=salto", numbered(41, 45), 5, 1},
		{"?q=" + url.QueryEscape("orgao 3"), withThree, 14, 1},
		{fmt.Sprintf("?q=ORGAO&municipalityId=%d&direction=desc&page=2", itu), numbered(20, 1), 40, 2},
		{fmt.Sprintf("?q=itu&municipalityId=%d&page=5", salto), nil, 0, 1},
		{"?q=inexistente&page=3", nil, 0, 1},
	} {
		items, resp := e.DoPage("/api/organizations"+tc.query, admin)
		if got := names(items); fmt.Sprint(got) != fmt.Sprint(tc.want) {
			t.Errorf("organizations%s: got %v, want %v", tc.query, got, tc.want)
		}
		if resp.Body["total"] != tc.total || resp.Body["page"] != tc.page || resp.Body["pageSize"] != float64(20) {
			t.Errorf("organizations%s: total %v, page %v, page size %v; want %v, %v, 20",
				tc.query, resp.Body["total"], resp.Body["page"], resp.Body["pageSize"], tc.total, tc.page)
		}
	}
}

func TestOrganizationListSorts(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	admin := e.Login("admin@exemplo.com", testPassword)
	post := func(name, municipality, cnpj string) {
		t.Helper()
		resp := e.Do(http.MethodPost, "/api/organizations", admin,
			map[string]any{"name": name, "cnpj": cnpj, "municipalityId": e.Municipality(municipality)})
		if resp.Status != http.StatusCreated {
			t.Fatalf("create %s: status %d, body %v", name, resp.Status, resp.Body)
		}
	}
	post("Prefeitura de Itu", "Itu", numericCNPJ)
	post("câmara de Salto", "Salto", alphanumericCNPJ)
	post("Órgão Central", "Águas de Lindóia", "")
	post("Banco do Povo", "Bauru", "05000000000105")
	post("Escola", "Itu", "")

	for _, tc := range []struct {
		query string
		want  []string
	}{
		{"", []string{"Banco do Povo", "câmara de Salto", "Escola", "Órgão Central", "Prefeitura de Itu"}},
		{"?sort=name&direction=asc", []string{"Banco do Povo", "câmara de Salto", "Escola", "Órgão Central", "Prefeitura de Itu"}},
		{"?sort=name&direction=desc", []string{"Prefeitura de Itu", "Órgão Central", "Escola", "câmara de Salto", "Banco do Povo"}},
		{"?sort=municipality", []string{"Órgão Central", "Banco do Povo", "Escola", "Prefeitura de Itu", "câmara de Salto"}},
		{"?sort=municipality&direction=desc", []string{"câmara de Salto", "Prefeitura de Itu", "Escola", "Banco do Povo", "Órgão Central"}},
		{"?sort=cnpj", []string{"Banco do Povo", "Prefeitura de Itu", "câmara de Salto", "Escola", "Órgão Central"}},
		{"?sort=cnpj&direction=desc", []string{"câmara de Salto", "Prefeitura de Itu", "Banco do Povo", "Órgão Central", "Escola"}},
		{"?sort=organization&direction=desc", []string{"Banco do Povo", "câmara de Salto", "Escola", "Órgão Central", "Prefeitura de Itu"}},
	} {
		if got := names(e.DoPageItems("/api/organizations"+tc.query, admin)); fmt.Sprint(got) != fmt.Sprint(tc.want) {
			t.Errorf("organizations%s: got %v, want %v", tc.query, got, tc.want)
		}
	}
}

func TestOrganizationListTieBreakIsStable(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	admin := e.Login("admin@exemplo.com", testPassword)
	if _, err := e.Pool.Exec(t.Context(), `
		insert into organizations (name, municipality_id)
		select case when n % 2 = 0 then 'CÂMARA ' else 'camara ' end || n, (select id from municipalities where name = 'Itu')
		from generate_series(1, 30) n`); err != nil {
		t.Fatal(err)
	}
	for _, sort := range []string{"name", "municipality", "cnpj"} {
		for _, direction := range []string{"asc", "desc"} {
			seen := map[float64]bool{}
			for page := 1; page <= 2; page++ {
				for _, item := range e.DoPageItems(fmt.Sprintf("/api/organizations?sort=%s&direction=%s&page=%d", sort, direction, page), admin) {
					seen[item["id"].(float64)] = true
				}
			}
			if len(seen) != 30 {
				t.Errorf("%s %s: got %d distinct organizations in two pages, want 30", sort, direction, len(seen))
			}
		}
	}
}

func TestOrganizationListEmpty(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	items, resp := e.DoPage("/api/organizations?page=4", e.Login("admin@exemplo.com", testPassword))
	if len(items) != 0 || resp.Body["total"] != float64(0) || resp.Body["page"] != float64(1) {
		t.Errorf("empty list: %v", resp.Body)
	}
}

func TestOrganizationListPageSizes(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	admin := e.Login("admin@exemplo.com", testPassword)
	itu, salto := e.Municipality("Itu"), e.Municipality("Salto")
	if _, err := e.Pool.Exec(t.Context(), `
		insert into organizations (name, municipality_id)
		select 'Órgão ' || lpad(n::text, 2, '0'), case when n <= 15 then $1::bigint else $2::bigint end
		from generate_series(1, 25) n`, itu, salto); err != nil {
		t.Fatal(err)
	}

	for _, tc := range []struct {
		query string
		size  float64
		page  float64
		count int
		total float64
	}{
		{"?pageSize=10", 10, 1, 10, 25},
		{"?pageSize=10&page=3", 10, 3, 5, 25},
		{"?pageSize=20", 20, 1, 20, 25},
		{"?pageSize=50", 50, 1, 25, 25},
		{"?pageSize=100", 100, 1, 25, 25},
		{fmt.Sprintf("?municipalityId=%d&pageSize=10&page=2", itu), 10, 2, 5, 15},
		{fmt.Sprintf("?name=orgao&municipalityId=%d&pageSize=10&page=2", itu), 10, 2, 5, 15},
		{fmt.Sprintf("?municipalityId=%d&municipalityId=%d&pageSize=10&page=2", itu, salto), 10, 2, 10, 25},
	} {
		items, resp := e.DoPage("/api/organizations"+tc.query, admin)
		if len(items) != tc.count || resp.Body["pageSize"] != tc.size || resp.Body["page"] != tc.page || resp.Body["total"] != tc.total {
			t.Errorf("organizations%s: %d items, page %v, size %v, total %v; want %d, %v, %v, %v",
				tc.query, len(items), resp.Body["page"], resp.Body["pageSize"], resp.Body["total"],
				tc.count, tc.page, tc.size, tc.total)
		}
	}
	for _, query := range []string{"?pageSize=15", "?pageSize=0", "?pageSize=abc", "?pageSize=-10"} {
		resp := e.Do(http.MethodGet, "/api/organizations"+query, admin, nil)
		if resp.Status != http.StatusBadRequest || resp.Body["error"] != "Tamanho de página inválido." {
			t.Errorf("organizations%s: status %d, error %v; want 400 and page size message", query, resp.Status, resp.Body["error"])
		}
	}
}
