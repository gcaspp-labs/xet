package directory_test

import (
	"fmt"
	"net/http"
	"net/url"
	"sync"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

func TestContactRegistration(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab := e.Sector("Contabilidade")
	e.User("sup@exemplo.com", db.UserRoleSupervisor, &contab.ID)
	e.User("agente@exemplo.com", db.UserRoleAgent, &contab.ID)
	sup := e.Login("sup@exemplo.com", testPassword)
	agent := e.Login("agente@exemplo.com", testPassword)
	orgID := e.Organization(sup, "Prefeitura de Itu", numericCNPJ)
	otherOrgID := e.Organization(sup, "Câmara de Itu", "")

	// Atendentes cadastram contatos e os vinculam a um órgão pré-cadastrado.
	resp := e.Do(http.MethodPost, "/api/contacts", agent, map[string]any{"name": " Maria Souza ", "phone": "+55 (11) 98888-0001", "organizationId": orgID, "sectorIds": []int64{contab.ID}})
	if resp.Status != http.StatusCreated {
		t.Fatalf("create: status %d, body %v", resp.Status, resp.Body)
	}
	org, _ := resp.Body["organization"].(map[string]any)
	if resp.Body["name"] != "Maria Souza" || resp.Body["phone"] != "5511988880001" || resp.Body["registered"] != true ||
		org["name"] != "Prefeitura de Itu" || org["cnpj"] != numericCNPJ {
		t.Fatalf("create body: %v", resp.Body)
	}
	contactID := id(resp.Body)
	otherID := e.Contact(agent, "João Lima", "5511988880002", otherOrgID, contab.ID)

	cases := []struct {
		name string
		body map[string]any
		want int
	}{
		{"duplicate phone", map[string]any{"name": "Outra", "phone": "5511988880001", "organizationId": orgID}, http.StatusConflict},
		{"duplicate phone formatted", map[string]any{"name": "Outra", "phone": "55 11 98888-0001", "organizationId": orgID}, http.StatusConflict},
		{"missing organization", map[string]any{"name": "Outra", "phone": "5511988880003"}, http.StatusUnprocessableEntity},
		{"unknown organization", map[string]any{"name": "Outra", "phone": "5511988880003", "organizationId": 999999}, http.StatusNotFound},
		{"short phone", map[string]any{"name": "Outra", "phone": "119888", "organizationId": orgID}, http.StatusUnprocessableEntity},
		{"phone with letters", map[string]any{"name": "Outra", "phone": "55119888A0003", "organizationId": orgID}, http.StatusUnprocessableEntity},
		{"blank name", map[string]any{"name": "  ", "phone": "5511988880003", "organizationId": orgID}, http.StatusUnprocessableEntity},
	}
	for _, tc := range cases {
		resp := e.Do(http.MethodPost, "/api/contacts", agent, tc.body)
		if resp.Status != tc.want || resp.Body["error"] == "" {
			t.Errorf("%s: status %d, want %d (body %v)", tc.name, resp.Status, tc.want, resp.Body)
		}
	}

	path := fmt.Sprintf("/api/contacts/%d", contactID)
	resp = e.Do(http.MethodPut, path, agent, map[string]any{"name": "Maria Souza Lima", "phone": "5511988880009", "organizationId": otherOrgID, "sectorIds": []int64{contab.ID}})
	org, _ = resp.Body["organization"].(map[string]any)
	if resp.Status != http.StatusOK || resp.Body["name"] != "Maria Souza Lima" || resp.Body["phone"] != "5511988880009" || org["name"] != "Câmara de Itu" {
		t.Fatalf("update: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.Do(http.MethodPut, path, agent, map[string]any{"name": "Maria", "phone": "5511988880002", "organizationId": orgID}); resp.Status != http.StatusConflict {
		t.Errorf("update to phone of %d: status %d, want 409", otherID, resp.Status)
	}
	if resp := e.Do(http.MethodPut, "/api/contacts/999999", agent, map[string]any{"name": "X", "phone": "5511988880010", "organizationId": orgID}); resp.Status != http.StatusNotFound {
		t.Errorf("update unknown: status %d, want 404", resp.Status)
	}

	var contacts int
	if err := e.Pool.QueryRow(t.Context(), "select count(*) from contacts").Scan(&contacts); err != nil {
		t.Fatal(err)
	}
	if contacts != 2 {
		t.Fatalf("contacts = %d, want 2", contacts)
	}
}

// Requisições simultâneas com o mesmo telefone: o índice único decide e a
// perdedora recebe 409, nunca 500.
func TestContactPhoneUniqueUnderConcurrency(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	token := e.Login("admin@exemplo.com", testPassword)
	orgID := e.Organization(token, "Prefeitura de Itu", "")
	contab := e.Sector("Contabilidade")

	const attempts = 8
	statuses := make([]int, attempts)
	var wg sync.WaitGroup
	for i := range attempts {
		wg.Go(func() {
			resp := e.Do(http.MethodPost, "/api/contacts", token, map[string]any{"name": fmt.Sprintf("Pessoa %d", i), "phone": "5511977770000", "organizationId": orgID, "sectorIds": []int64{contab.ID}})
			statuses[i] = resp.Status
		})
	}
	wg.Wait()

	created, conflicts := 0, 0
	for _, s := range statuses {
		switch s {
		case http.StatusCreated:
			created++
		case http.StatusConflict:
			conflicts++
		}
	}
	if created != 1 || conflicts != attempts-1 {
		t.Fatalf("statuses %v: want one 201 and the rest 409", statuses)
	}
}

func TestContactSearchFilters(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab, rh := e.Sector("Contabilidade"), e.Sector("RH")
	e.User("sup@exemplo.com", db.UserRoleSupervisor, &contab.ID)
	sup := e.Login("sup@exemplo.com", testPassword)
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	admin := e.Login("admin@exemplo.com", testPassword)
	org := e.Organization(admin, "Prefeitura", "")
	resp := e.Do(http.MethodPost, fmt.Sprintf("/api/sectors/%d/modules", contab.ID), sup, map[string]string{"name": "Folha"})
	folha := id(resp.Body)

	e.Contact(sup, "Ana", "5511988880001", org, contab.ID)
	e.Contact(admin, "Bia", "5511988880002", org, rh.ID)
	resp = e.Do(http.MethodPost, "/api/contacts", admin, map[string]any{"name": "Cris", "phone": "5511988880003", "organizationId": org,
		"sectorIds": []int64{contab.ID, rh.ID}, "moduleIds": []int64{folha}})
	if resp.Status != http.StatusCreated {
		t.Fatalf("create: status %d, body %v", resp.Status, resp.Body)
	}

	for _, tc := range []struct {
		query string
		want  []string
	}{
		{"", []string{"Ana", "Bia", "Cris"}},
		{fmt.Sprintf("?sectorId=%d", contab.ID), []string{"Ana", "Cris"}},
		{fmt.Sprintf("?sectorId=%d", rh.ID), []string{"Bia", "Cris"}},
		{fmt.Sprintf("?moduleId=%d", folha), []string{"Cris"}},
		{fmt.Sprintf("?sectorId=%d&moduleId=%d", rh.ID, folha), []string{"Cris"}},
		{fmt.Sprintf("?q=ana&sectorId=%d", contab.ID), []string{"Ana"}},
		{fmt.Sprintf("?q=ana&sectorId=%d", rh.ID), nil},
		// O filtro vale junto com todas as chaves da busca, não só com a última.
		{fmt.Sprintf("?q=prefeitura&sectorId=%d", rh.ID), []string{"Bia", "Cris"}},
	} {
		if got := names(e.DoPageItems("/api/contacts"+tc.query, sup)); fmt.Sprint(got) != fmt.Sprint(tc.want) {
			t.Errorf("contacts%s: got %v, want %v", tc.query, got, tc.want)
		}
	}
	for _, query := range []string{"?sectorId=abc", "?moduleId=0"} {
		if resp := e.Do(http.MethodGet, "/api/contacts"+query, sup, nil); resp.Status != http.StatusUnprocessableEntity {
			t.Errorf("contacts%s: status %d, want 422", query, resp.Status)
		}
	}
}

// Município e órgão filtram os contatos junto com setor, módulo e texto, e o
// filtro de município lista só os que têm órgão, para todos os papéis.
func TestContactSearchByMunicipalityAndOrganization(t *testing.T) {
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
	camaraItu := organization("Câmara Municipal", itu)
	prefeituraItu := organization("Prefeitura", itu)
	camaraPeruibe := organization("Câmara Municipal", peruibe)
	salto := e.Municipality("Salto")
	organization("Fundo Municipal", salto)
	resp := e.Do(http.MethodPost, fmt.Sprintf("/api/sectors/%d/modules", contab.ID), admin, map[string]string{"name": "Folha"})
	folha := id(resp.Body)

	e.Contact(admin, "Ana", "5511988880001", camaraItu, contab.ID)
	e.Contact(admin, "Bia", "5511988880002", prefeituraItu, rh.ID)
	e.Contact(admin, "Dora", "5511988880004", camaraPeruibe, contab.ID)
	resp = e.Do(http.MethodPost, "/api/contacts", admin, map[string]any{"name": "Cris", "phone": "5511988880003", "organizationId": prefeituraItu,
		"sectorIds": []int64{contab.ID}, "moduleIds": []int64{folha}})
	if resp.Status != http.StatusCreated {
		t.Fatalf("create: status %d, body %v", resp.Status, resp.Body)
	}
	// Contato sem órgão não entra nos filtros nem na busca pelo município.
	if _, err := e.Pool.Exec(t.Context(), "insert into contacts (name, phone) values ('Elis', '5511988880005')"); err != nil {
		t.Fatal(err)
	}

	for _, tc := range []struct {
		query string
		want  []string
	}{
		{fmt.Sprintf("?municipalityId=%d", itu), []string{"Ana", "Bia", "Cris"}},
		{fmt.Sprintf("?municipalityId=%d", peruibe), []string{"Dora"}},
		{fmt.Sprintf("?municipalityId=%d", salto), nil},
		{fmt.Sprintf("?organizationId=%d", prefeituraItu), []string{"Bia", "Cris"}},
		{fmt.Sprintf("?municipalityId=%d&organizationId=%d", itu, camaraItu), []string{"Ana"}},
		{fmt.Sprintf("?municipalityId=%d&organizationId=%d", peruibe, camaraItu), nil},
		{fmt.Sprintf("?municipalityId=%d&sectorId=%d", itu, contab.ID), []string{"Ana", "Cris"}},
		{fmt.Sprintf("?organizationId=%d&moduleId=%d", prefeituraItu, folha), []string{"Cris"}},
		{fmt.Sprintf("?q=ana&municipalityId=%d", itu), []string{"Ana"}},
		{fmt.Sprintf("?q=ana&municipalityId=%d", peruibe), nil},
		// O filtro vale junto com todas as chaves da busca, não só com a última.
		{fmt.Sprintf("?q=camara&municipalityId=%d", peruibe), []string{"Dora"}},
		{fmt.Sprintf("?q=988880002&organizationId=%d", camaraItu), nil},
		// O nome do município encontra os contatos dos órgãos dele, com ou sem acento.
		{"?q=peruibe", []string{"Dora"}},
		{"?q=" + url.QueryEscape("PERUÍBE"), []string{"Dora"}},
		{"?q=itu", []string{"Ana", "Bia", "Cris"}},
		{fmt.Sprintf("?q=itu&sectorId=%d", rh.ID), []string{"Bia"}},
	} {
		if got := names(e.DoPageItems("/api/contacts"+tc.query, agent)); fmt.Sprint(got) != fmt.Sprint(tc.want) {
			t.Errorf("contacts%s: got %v, want %v", tc.query, got, tc.want)
		}
	}

	// O filtro de município mostra só os que têm órgão, e o de órgão acompanha o município.
	if got := names(e.DoList(http.MethodGet, "/api/organizations/municipalities", agent)); fmt.Sprint(got) != fmt.Sprint([]string{"Itu", "Peruíbe", "Salto"}) {
		t.Errorf("municipalities with organizations: got %v", got)
	}
	for _, tc := range []struct {
		query string
		want  []string
	}{
		{fmt.Sprintf("?municipalityId=%d", itu), []string{"Câmara Municipal", "Prefeitura"}},
		{fmt.Sprintf("?municipalityId=%d", peruibe), []string{"Câmara Municipal"}},
		{fmt.Sprintf("?q=prefeitura&municipalityId=%d", peruibe), nil},
		{fmt.Sprintf("?q=peruibe&municipalityId=%d", itu), nil},
		{fmt.Sprintf("?q=prefeitura&municipalityId=%d", itu), []string{"Prefeitura"}},
	} {
		if got := names(e.DoPageItems("/api/organizations"+tc.query, agent)); fmt.Sprint(got) != fmt.Sprint(tc.want) {
			t.Errorf("organizations%s: got %v, want %v", tc.query, got, tc.want)
		}
	}

	for _, path := range []string{"/api/contacts?municipalityId=abc", "/api/contacts?organizationId=0", "/api/contacts?organizationId=-1", "/api/organizations?municipalityId=abc"} {
		if resp := e.Do(http.MethodGet, path, agent, nil); resp.Status != http.StatusUnprocessableEntity {
			t.Errorf("%s: status %d, want 422", path, resp.Status)
		}
	}
}

// Alterações de setores e módulos ficam na auditoria, só com o que mudou, e
// uma recusa não deixa registro.
