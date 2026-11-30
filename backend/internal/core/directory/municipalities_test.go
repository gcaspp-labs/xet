package directory_test

import (
	"fmt"
	"net/http"
	"net/url"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

// Os municípios vêm da migração: os 645 de São Paulo, com o código AUDESP de 4
// dígitos, e só supervisor e administrador os leem, para o formulário de órgão.
func TestMunicipalitiesAreLoaded(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab := e.Sector("Contabilidade")
	e.User("sup@exemplo.com", db.UserRoleSupervisor, &contab.ID)
	e.User("agente@exemplo.com", db.UserRoleAgent, &contab.ID)
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)

	list := e.DoList(http.MethodGet, "/api/municipalities", e.Login("admin@exemplo.com", testPassword))
	if len(list) != 645 {
		t.Fatalf("municipalities = %d, want 645", len(list))
	}
	if first := list[0]["name"]; first != "Adamantina" {
		t.Errorf("first municipality = %v, want the list by name", first)
	}
	byCode := map[string]string{}
	for _, m := range list {
		code, _ := m["audespCode"].(string)
		if len(code) != 4 {
			t.Errorf("code %q of %v must have 4 digits", code, m["name"])
		}
		name, _ := m["name"].(string)
		byCode[code] = name
	}
	if len(byCode) != 645 {
		t.Errorf("distinct codes = %d, want 645", len(byCode))
	}
	// Zero à esquerda preservado, grafia atual e códigos que não são municípios.
	for code, want := range map[string]string{
		"0790": "Arco-Íris", "0828": "Vitória Brasil", "6101": "Adamantina",
		"6401": "Embu das Artes", "6423": "Florínea", "7101": "São Luiz do Paraitinga", "7087": "São João do Pau d'Alho",
		"9996": "", "9999": "",
	} {
		if byCode[code] != want {
			t.Errorf("code %s = %q, want %q", code, byCode[code], want)
		}
	}

	if got := len(e.DoList(http.MethodGet, "/api/municipalities", e.Login("sup@exemplo.com", testPassword))); got != 645 {
		t.Errorf("supervisor: %d municipalities", got)
	}
	if resp := e.Do(http.MethodGet, "/api/municipalities", e.Login("agente@exemplo.com", testPassword), nil); resp.Status != http.StatusForbidden {
		t.Errorf("agent: status %d, want 403", resp.Status)
	}
	if resp := e.Do(http.MethodGet, "/api/municipalities", "", nil); resp.Status != http.StatusUnauthorized {
		t.Errorf("no session: status %d, want 401", resp.Status)
	}
	// Sem cadastro: só leitura.
	if resp := e.Do(http.MethodPost, "/api/municipalities", e.Login("admin@exemplo.com", testPassword), map[string]string{"name": "Nova"}); resp.Status != http.StatusMethodNotAllowed {
		t.Errorf("create municipality: status %d, want 405", resp.Status)
	}
}

// O município aparece ao lado do órgão na lista, na busca e no contato, e a busca
// de órgãos o encontra pelo nome, sem diferenciar maiúsculas e acentos.
func TestOrganizationShowsMunicipality(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab := e.Sector("Contabilidade")
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	e.User("ana@exemplo.com", db.UserRoleAgent, &contab.ID)
	admin := e.Login("admin@exemplo.com", testPassword)
	agent := e.Login("ana@exemplo.com", testPassword)

	post := func(name, municipality string) int64 {
		t.Helper()
		resp := e.Do(http.MethodPost, "/api/organizations", admin, map[string]any{"name": name, "municipalityId": e.Municipality(municipality)})
		if resp.Status != http.StatusCreated {
			t.Fatalf("create %s: status %d, body %v", name, resp.Status, resp.Body)
		}
		return id(resp.Body)
	}
	jaboticabal := post("Câmara Municipal", "Jaboticabal")
	post("Câmara Municipal", "São José do Rio Preto")
	post("Prefeitura", "Peruíbe")

	municipalityOf := func(item map[string]any) any {
		m, _ := item["municipality"].(map[string]any)
		return m["name"]
	}
	// Mesmo nome: a cidade desempata a ordem e aparece para o atendente, que não lê a lista de municípios.
	list := e.DoPageItems("/api/organizations?q="+url.QueryEscape("câmara"), agent)
	if len(list) != 2 || municipalityOf(list[0]) != "Jaboticabal" || municipalityOf(list[1]) != "São José do Rio Preto" {
		t.Fatalf("list: %v", list)
	}
	for q, want := range map[string]any{"sao jose do rio": "São José do Rio Preto", "PERUIBE": "Peruíbe", "Peruíbe": "Peruíbe"} {
		found := e.DoPageItems("/api/organizations?q="+url.QueryEscape(q), agent)
		if len(found) != 1 || municipalityOf(found[0]) != want {
			t.Errorf("search %q: %v", q, found)
		}
	}

	contactID := e.Contact(agent, "Maria", "5511999990000", jaboticabal, contab.ID)
	contact := e.Do(http.MethodGet, fmt.Sprintf("/api/contacts/%d", contactID), agent, nil)
	organization, _ := contact.Body["organization"].(map[string]any)
	if organization == nil || municipalityOf(organization) != "Jaboticabal" {
		t.Errorf("contact: %v", contact.Body)
	}
	contacts := e.DoPageItems("/api/contacts", agent)
	organization, _ = contacts[0]["organization"].(map[string]any)
	if organization == nil || municipalityOf(organization) != "Jaboticabal" {
		t.Errorf("contact list: %v", contacts)
	}
}
