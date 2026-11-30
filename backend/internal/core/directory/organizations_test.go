package directory_test

import (
	"fmt"
	"net/http"
	"sync"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/testapi"
)

func TestOrganizationsRequireSupervisorOrAdmin(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab := e.Sector("Contabilidade")
	e.User("sup@exemplo.com", db.UserRoleSupervisor, &contab.ID)
	e.User("agente@exemplo.com", db.UserRoleAgent, &contab.ID)
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	sup := e.Login("sup@exemplo.com", testPassword)
	agent := e.Login("agente@exemplo.com", testPassword)
	admin := e.Login("admin@exemplo.com", testPassword)

	orgID := e.Organization(sup, "Prefeitura de Itu", "")
	e.Organization(admin, "Câmara de Itu", "")

	body := map[string]any{"name": "Outro órgão", "municipalityId": e.Municipality("Itu")}
	if resp := e.Do(http.MethodPost, "/api/organizations", agent, body); resp.Status != http.StatusForbidden {
		t.Errorf("agent create: status %d, want 403", resp.Status)
	}
	if resp := e.Do(http.MethodPut, fmt.Sprintf("/api/organizations/%d", orgID), agent, body); resp.Status != http.StatusForbidden {
		t.Errorf("agent update: status %d, want 403", resp.Status)
	}
	// Atendentes consultam os órgãos para vincular contatos.
	if list := e.DoPageItems("/api/organizations", agent); len(list) != 2 {
		t.Errorf("agent list: %v", list)
	}
	// Também abrem um órgão pelo id, como o filtro de contatos guardado no endereço.
	got := e.Do(http.MethodGet, fmt.Sprintf("/api/organizations/%d", orgID), agent, nil)
	municipality, _ := got.Body["municipality"].(map[string]any)
	if got.Status != http.StatusOK || got.Body["name"] != "Prefeitura de Itu" || municipality["name"] != "Itu" {
		t.Errorf("agent get: status %d, body %v", got.Status, got.Body)
	}
	if resp := e.Do(http.MethodGet, fmt.Sprintf("/api/organizations/%d", orgID+1000), agent, nil); resp.Status != http.StatusNotFound {
		t.Errorf("unknown organization: status %d, want 404", resp.Status)
	}
	for _, req := range []struct{ method, path string }{
		{http.MethodGet, "/api/organizations"},
		{http.MethodGet, fmt.Sprintf("/api/organizations/%d", orgID)},
		{http.MethodPost, "/api/organizations"},
		{http.MethodPut, fmt.Sprintf("/api/organizations/%d", orgID)},
		{http.MethodGet, "/api/contacts"},
		{http.MethodPost, "/api/contacts"},
		{http.MethodPut, "/api/contacts/1"},
	} {
		if resp := e.Do(req.method, req.path, "", body); resp.Status != http.StatusUnauthorized {
			t.Errorf("no session %s %s: status %d, want 401", req.method, req.path, resp.Status)
		}
	}

	var orgs int
	if err := e.Pool.QueryRow(t.Context(), "select count(*) from organizations").Scan(&orgs); err != nil {
		t.Fatal(err)
	}
	if orgs != 2 {
		t.Fatalf("organizations = %d, want 2: refused requests must not write", orgs)
	}
}

func TestOrganizationCNPJValidation(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	admin := e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	token := e.Login("admin@exemplo.com", testPassword)
	itu := e.Municipality("Itu")

	valid := []struct{ input, stored string }{
		{"11.222.333/0001-81", numericCNPJ},
		{"12.ABC.345/01DE-35", alphanumericCNPJ},
		{"abcdefgh000195", "ABCDEFGH000195"},
	}
	for i, tc := range valid {
		resp := e.Do(http.MethodPost, "/api/organizations", token, map[string]any{"municipalityId": itu, "name": fmt.Sprintf("Órgão %d", i), "cnpj": tc.input})
		if resp.Status != http.StatusCreated || resp.Body["cnpj"] != tc.stored {
			t.Errorf("valid %q: status %d, body %v", tc.input, resp.Status, resp.Body)
		}
	}

	invalid := []string{
		"11.222.333/0001-82", // segundo dígito verificador errado
		"11.222.333/0001-91", // primeiro dígito verificador errado
		"12.ABC.345/01DE-3A", // dígito verificador com letra
		"00000000000000",
		"11111111111111",
		"1122233300018",   // 13 caracteres
		"112223330001810", // 15 caracteres
		"11.222.333/0001-8!",
	}
	for _, cnpj := range invalid {
		resp := e.Do(http.MethodPost, "/api/organizations", token, map[string]any{"municipalityId": itu, "name": "Inválido", "cnpj": cnpj})
		if resp.Status != http.StatusUnprocessableEntity || resp.Body["error"] == "" {
			t.Errorf("invalid %q: status %d, want 422 (body %v)", cnpj, resp.Status, resp.Body)
		}
	}

	// CNPJ é opcional e único quando informado, mesmo com outra formatação.
	noCNPJ := e.Do(http.MethodPost, "/api/organizations", token, map[string]any{"municipalityId": itu, "name": "Sem CNPJ", "cnpj": "  "})
	if noCNPJ.Status != http.StatusCreated || noCNPJ.Body["cnpj"] != nil {
		t.Fatalf("without cnpj: status %d, body %v", noCNPJ.Status, noCNPJ.Body)
	}
	e.Organization(token, "Outro sem CNPJ", "")
	if resp := e.Do(http.MethodPost, "/api/organizations", token, map[string]any{"municipalityId": itu, "name": "Duplicado", "cnpj": numericCNPJ}); resp.Status != http.StatusConflict {
		t.Errorf("duplicate cnpj: status %d, want 409", resp.Status)
	}
	if resp := e.Do(http.MethodPost, "/api/organizations", token, map[string]any{"municipalityId": itu, "name": "Duplicado", "cnpj": "12abc34501de35"}); resp.Status != http.StatusConflict {
		t.Errorf("duplicate alphanumeric cnpj in lowercase: status %d, want 409", resp.Status)
	}
	if resp := e.Do(http.MethodPost, "/api/organizations", token, map[string]any{"municipalityId": itu, "name": "  "}); resp.Status != http.StatusUnprocessableEntity {
		t.Errorf("blank name: status %d, want 422", resp.Status)
	}

	orgID := id(noCNPJ.Body)
	path := fmt.Sprintf("/api/organizations/%d", orgID)
	if resp := e.Do(http.MethodPut, path, token, map[string]any{"municipalityId": itu, "name": "Sem CNPJ", "cnpj": numericCNPJ}); resp.Status != http.StatusConflict {
		t.Errorf("update to existing cnpj: status %d, want 409", resp.Status)
	}
	if resp := e.Do(http.MethodPut, path, token, map[string]any{"municipalityId": itu, "name": "Sem CNPJ", "cnpj": "12345678000100"}); resp.Status != http.StatusUnprocessableEntity {
		t.Errorf("update to invalid cnpj: status %d, want 422", resp.Status)
	}
	resp := e.Do(http.MethodPut, path, token, map[string]any{"municipalityId": itu, "name": "Prefeitura de Salto", "cnpj": "45.997.418/0001-53"})
	if resp.Status != http.StatusOK || resp.Body["name"] != "Prefeitura de Salto" || resp.Body["cnpj"] != "45997418000153" {
		t.Fatalf("update: status %d, body %v", resp.Status, resp.Body)
	}
	resp = e.Do(http.MethodPut, path, token, map[string]any{"municipalityId": itu, "name": "Prefeitura de Salto", "cnpj": ""})
	if resp.Status != http.StatusOK || resp.Body["cnpj"] != nil {
		t.Fatalf("clear cnpj: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.Do(http.MethodPut, path, token, map[string]any{"municipalityId": itu, "name": "Prefeitura de Salto"}); resp.Status != http.StatusOK {
		t.Fatalf("update without changes: status %d", resp.Status)
	}
	if resp := e.Do(http.MethodPut, "/api/organizations/999999", token, map[string]any{"municipalityId": itu, "name": "X"}); resp.Status != http.StatusNotFound {
		t.Fatalf("update unknown: status %d, want 404", resp.Status)
	}

	actions, changes := e.AuditChanges("organization", orgID)
	if len(actions) != 3 || actions[0] != "organization_created" || actions[1] != "organization_updated" || actions[2] != "organization_updated" {
		t.Fatalf("audit actions: %v", actions)
	}
	if changes[1]["name"]["to"] != "Prefeitura de Salto" || changes[1]["cnpj"]["from"] != nil || changes[1]["cnpj"]["to"] != "45997418000153" {
		t.Fatalf("audit update changes: %v", changes[1])
	}
	if changes[2]["cnpj"]["to"] != nil || len(changes[2]) != 1 {
		t.Fatalf("audit clear changes: %v", changes[2])
	}
	logs, err := e.Q.ListAuditLogsByEntity(t.Context(), db.ListAuditLogsByEntityParams{EntityType: "organization", EntityID: orgID})
	if err != nil {
		t.Fatal(err)
	}
	if *logs[0].ActorID != admin.ID {
		t.Fatalf("audit actor = %d, want %d", *logs[0].ActorID, admin.ID)
	}
}

func TestOrganizationRequiresExistingMunicipality(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	token := e.Login("admin@exemplo.com", testPassword)
	itu, salto := e.Municipality("Itu"), e.Municipality("Salto")

	missing := e.Do(http.MethodPost, "/api/organizations", token, map[string]any{"name": "Sem município"})
	if missing.Status != http.StatusUnprocessableEntity || missing.Body["error"] != "Selecione o município do órgão." {
		t.Errorf("without municipality: status %d, body %v", missing.Status, missing.Body)
	}
	unknown := e.Do(http.MethodPost, "/api/organizations", token, map[string]any{"name": "Em lugar nenhum", "municipalityId": 999999})
	if unknown.Status != http.StatusUnprocessableEntity || unknown.Body["error"] != "Município não encontrado. Selecione um da lista." {
		t.Errorf("unknown municipality: status %d, body %v", unknown.Status, unknown.Body)
	}
	if n := e.Count("organizations"); n != 0 {
		t.Fatalf("organizations = %d, refused requests must not write", n)
	}

	created := e.Do(http.MethodPost, "/api/organizations", token, map[string]any{"name": "Prefeitura", "municipalityId": itu})
	municipality, _ := created.Body["municipality"].(map[string]any)
	if created.Status != http.StatusCreated || municipality["name"] != "Itu" || int64(municipality["id"].(float64)) != itu {
		t.Fatalf("create: status %d, body %v", created.Status, created.Body)
	}
	orgID := id(created.Body)
	path := fmt.Sprintf("/api/organizations/%d", orgID)

	if resp := e.Do(http.MethodPut, path, token, map[string]any{"name": "Prefeitura"}); resp.Status != http.StatusUnprocessableEntity {
		t.Errorf("update without municipality: status %d, want 422", resp.Status)
	}
	if resp := e.Do(http.MethodPut, path, token, map[string]any{"name": "Prefeitura", "municipalityId": 999999}); resp.Status != http.StatusUnprocessableEntity {
		t.Errorf("update to unknown municipality: status %d, want 422", resp.Status)
	}
	moved := e.Do(http.MethodPut, path, token, map[string]any{"name": "Prefeitura", "municipalityId": salto})
	municipality, _ = moved.Body["municipality"].(map[string]any)
	if moved.Status != http.StatusOK || municipality["name"] != "Salto" {
		t.Fatalf("change municipality: status %d, body %v", moved.Status, moved.Body)
	}

	// A auditoria guarda o município, no cadastro e na troca; salvar igual não grava.
	same := e.Do(http.MethodPut, path, token, map[string]any{"name": "Prefeitura", "municipalityId": salto})
	municipality, _ = same.Body["municipality"].(map[string]any)
	if same.Status != http.StatusOK || municipality["name"] != "Salto" {
		t.Fatalf("update without changes: status %d, body %v", same.Status, same.Body)
	}
	actions, changes := e.AuditChanges("organization", orgID)
	if len(actions) != 2 || actions[0] != "organization_created" || actions[1] != "organization_updated" {
		t.Fatalf("audit actions: %v", actions)
	}
	if changes[0]["municipality_id"]["from"] != nil || changes[0]["municipality_id"]["to"] != float64(itu) {
		t.Errorf("audit created: %v", changes[0])
	}
	if changes[1]["municipality_id"]["from"] != float64(itu) || changes[1]["municipality_id"]["to"] != float64(salto) || len(changes[1]) != 1 {
		t.Errorf("audit updated: %v", changes[1])
	}
}

// O nome não se repete no município, sem diferenciar maiúsculas e acentos, e o
// mesmo nome vale em outra cidade.
func TestOrganizationNameIsUniqueInMunicipality(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	token := e.Login("admin@exemplo.com", testPassword)
	itu, salto := e.Municipality("Itu"), e.Municipality("Salto")
	create := func(name string, municipalityID int64) testapi.Response {
		t.Helper()
		return e.Do(http.MethodPost, "/api/organizations", token, map[string]any{"name": name, "municipalityId": municipalityID})
	}

	first := create("Câmara Municipal", itu)
	if first.Status != http.StatusCreated {
		t.Fatalf("first: status %d, body %v", first.Status, first.Body)
	}
	for _, name := range []string{"Câmara Municipal", "CÂMARA MUNICIPAL", "camara municipal", "  Camara Municipal  "} {
		resp := create(name, itu)
		if resp.Status != http.StatusConflict || resp.Body["error"] != "Já existe um órgão com este nome neste município." {
			t.Errorf("repeated %q: status %d, body %v", name, resp.Status, resp.Body)
		}
	}
	other := create("Câmara Municipal", salto)
	if other.Status != http.StatusCreated {
		t.Fatalf("other city: status %d, body %v", other.Status, other.Body)
	}

	// Na edição, tanto pelo nome quanto pela troca de município.
	path := fmt.Sprintf("/api/organizations/%d", id(other.Body))
	if resp := e.Do(http.MethodPut, path, token, map[string]any{"name": "Câmara Municipal", "municipalityId": itu}); resp.Status != http.StatusConflict {
		t.Errorf("move to a city with the name: status %d, want 409", resp.Status)
	}
	if resp := e.Do(http.MethodPut, path, token, map[string]any{"name": "CÂMARA municipal", "municipalityId": salto}); resp.Status != http.StatusOK {
		t.Errorf("own name with other case: status %d, want 200", resp.Status)
	}
	third := create("Fundo", salto)
	path = fmt.Sprintf("/api/organizations/%d", id(third.Body))
	if resp := e.Do(http.MethodPut, path, token, map[string]any{"name": "camara municipal", "municipalityId": salto}); resp.Status != http.StatusConflict {
		t.Errorf("rename to a repeated name: status %d, want 409", resp.Status)
	}

	// Pedidos simultâneos: o banco decide, e os demais recebem a resposta clara.
	const attempts = 8
	statuses := make([]int, attempts)
	var wg sync.WaitGroup
	for i := range attempts {
		wg.Go(func() {
			statuses[i] = create("Fundo de Previdência", itu).Status
		})
	}
	wg.Wait()
	created := 0
	for _, status := range statuses {
		switch status {
		case http.StatusCreated:
			created++
		case http.StatusConflict:
		default:
			t.Errorf("concurrent create: status %d", status)
		}
	}
	if created != 1 {
		t.Errorf("concurrent create: %d created, want 1", created)
	}
}

// O município aparece ao lado do órgão na lista, na busca e no contato, e a busca
// de órgãos o encontra pelo nome, sem diferenciar maiúsculas e acentos.
