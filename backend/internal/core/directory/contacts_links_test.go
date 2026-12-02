package directory_test

import (
	"fmt"
	"net/http"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

// Setores e módulos do contato (spec.md): o filtro da busca e os vínculos do cadastro.
func TestContactSectorsAndModules(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab, rh := e.Sector("Contabilidade"), e.Sector("RH")
	ged := e.Sector("GED")
	e.User("ana@exemplo.com", db.UserRoleAgent, &contab.ID)
	e.User("sup@exemplo.com", db.UserRoleSupervisor, &contab.ID)
	e.User("suprh@exemplo.com", db.UserRoleSupervisor, &rh.ID)
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	ana := e.Login("ana@exemplo.com", testPassword)
	sup := e.Login("sup@exemplo.com", testPassword)
	supRH := e.Login("suprh@exemplo.com", testPassword)
	admin := e.Login("admin@exemplo.com", testPassword)
	org := e.Organization(admin, "Prefeitura", "")

	module := func(token string, sectorID int64, name string) int64 {
		t.Helper()
		resp := e.Do(http.MethodPost, fmt.Sprintf("/api/sectors/%d/modules", sectorID), token, map[string]string{"name": name})
		if resp.Status != http.StatusCreated {
			t.Fatalf("create module: status %d, body %v", resp.Status, resp.Body)
		}
		return id(resp.Body)
	}
	folha := module(sup, contab.ID, "Folha")
	patrimonio := module(sup, contab.ID, "Patrimônio")
	inativo := module(sup, contab.ID, "Inativo")
	if resp := e.Do(http.MethodPut, fmt.Sprintf("/api/sectors/%d/modules/%d", contab.ID, inativo), sup, map[string]any{"name": "Inativo", "active": false}); resp.Status != http.StatusOK {
		t.Fatalf("deactivate module: status %d", resp.Status)
	}
	ponto := module(supRH, rh.ID, "Ponto")

	// Módulos ativos: todos os papéis do setor; a rota de gestão continua restrita.
	if list := e.DoList(http.MethodGet, fmt.Sprintf("/api/sectors/%d/active-modules", contab.ID), ana); fmt.Sprint(names(list)) != "[Folha Patrimônio]" {
		t.Errorf("active modules: %v", list)
	}
	if resp := e.Do(http.MethodGet, fmt.Sprintf("/api/sectors/%d/active-modules", rh.ID), ana, nil); resp.Status != http.StatusForbidden {
		t.Errorf("active modules of another sector: status %d, want 403", resp.Status)
	}
	if resp := e.Do(http.MethodGet, fmt.Sprintf("/api/sectors/%d/modules", contab.ID), ana, nil); resp.Status != http.StatusForbidden {
		t.Errorf("modules management by agent: status %d, want 403", resp.Status)
	}

	form := func(sectors, modules []int64) map[string]any {
		return map[string]any{"name": "Maria", "phone": "5511988880001", "organizationId": org, "sectorIds": sectors, "moduleIds": modules}
	}
	post := func(token string, sectors, modules []int64) int {
		t.Helper()
		return e.Do(http.MethodPost, "/api/contacts", token, form(sectors, modules)).Status
	}
	// Recusas não deixam contato nem vínculo gravado.
	for _, tc := range []struct {
		name             string
		token            string
		sectors, modules []int64
		want             int
	}{
		{"without sector", ana, nil, nil, http.StatusUnprocessableEntity},
		{"agent in another sector", ana, []int64{rh.ID}, nil, http.StatusForbidden},
		{"agent in own and another sector", ana, []int64{contab.ID, rh.ID}, nil, http.StatusForbidden},
		{"admin in unknown sector", admin, []int64{999999}, nil, http.StatusUnprocessableEntity},
		{"module outside the sectors", ana, []int64{contab.ID}, []int64{ponto}, http.StatusUnprocessableEntity},
		{"inactive module", ana, []int64{contab.ID}, []int64{inativo}, http.StatusUnprocessableEntity},
		{"unknown module", ana, []int64{contab.ID}, []int64{999999}, http.StatusUnprocessableEntity},
		{"two modules in one sector", ana, []int64{contab.ID}, []int64{folha, patrimonio}, http.StatusUnprocessableEntity},
	} {
		if got := post(tc.token, tc.sectors, tc.modules); got != tc.want {
			t.Errorf("%s: status %d, want %d", tc.name, got, tc.want)
		}
	}
	if got := e.Count("contacts"); got != 0 {
		t.Fatalf("contacts = %d, want 0: refused requests must not write", got)
	}

	// O administrador escolhe vários setores e módulos de qualquer um deles.
	resp := e.Do(http.MethodPost, "/api/contacts", admin, form([]int64{contab.ID, rh.ID}, []int64{folha, ponto}))
	if resp.Status != http.StatusCreated {
		t.Fatalf("create: status %d, body %v", resp.Status, resp.Body)
	}
	maria := id(resp.Body)
	links := func() string {
		t.Helper()
		got := e.Do(http.MethodGet, fmt.Sprintf("/api/contacts/%d", maria), ana, nil)
		if got.Status != http.StatusOK {
			t.Fatalf("get contact: status %d", got.Status)
		}
		var sectors, modules []string
		for _, s := range got.Body["sectors"].([]any) {
			sectors = append(sectors, s.(map[string]any)["name"].(string))
		}
		for _, m := range got.Body["modules"].([]any) {
			modules = append(modules, m.(map[string]any)["name"].(string))
		}
		return fmt.Sprint(sectors, modules)
	}
	if got := links(); got != "[Contabilidade RH] [Folha Ponto]" {
		t.Fatalf("after create: %s", got)
	}
	if resp := e.Do(http.MethodGet, "/api/contacts/999999", ana, nil); resp.Status != http.StatusNotFound {
		t.Errorf("get unknown contact: status %d, want 404", resp.Status)
	}

	put := func(token string, sectors, modules []int64) int {
		t.Helper()
		return e.Do(http.MethodPut, fmt.Sprintf("/api/contacts/%d", maria), token, form(sectors, modules)).Status
	}
	// A atendente troca os módulos do próprio setor; os do RH são preservados,
	// mesmo que o formulário não os traga.
	if got := put(ana, []int64{contab.ID}, []int64{patrimonio}); got != http.StatusOK {
		t.Fatalf("agent update: status %d", got)
	}
	if got := links(); got != "[Contabilidade RH] [Patrimônio Ponto]" {
		t.Fatalf("after agent update: %s", got)
	}
	// Não entra em outro setor nem marca módulo de setor alheio.
	if got := put(ana, []int64{contab.ID, ged.ID}, nil); got != http.StatusForbidden {
		t.Errorf("agent adds another sector: status %d, want 403", got)
	}
	// Tirar o RH é do RH: a atendente tira só o próprio setor, com os módulos dele.
	if got := put(ana, []int64{rh.ID}, []int64{patrimonio}); got != http.StatusUnprocessableEntity {
		t.Errorf("module of the sector removed: status %d, want 422", got)
	}
	if got := put(ana, []int64{rh.ID}, []int64{ponto}); got != http.StatusOK {
		t.Fatalf("agent leaves own sector: status %d", got)
	}
	if got := links(); got != "[RH] [Ponto]" {
		t.Fatalf("after agent leaves: %s", got)
	}
	// Sem setor algum, é recusado.
	if got := put(supRH, nil, nil); got != http.StatusUnprocessableEntity {
		t.Errorf("no sector left: status %d, want 422", got)
	}
	if got := links(); got != "[RH] [Ponto]" {
		t.Fatalf("refused update wrote: %s", got)
	}
	// A atendente volta o contato ao próprio setor e não pode marcar módulo do RH que ele não tem.
	second := module(supRH, rh.ID, "Férias")
	if got := put(ana, []int64{contab.ID}, []int64{folha, second}); got != http.StatusForbidden {
		t.Errorf("agent marks module of another sector: status %d, want 403", got)
	}
	// O administrador tira um setor, e os módulos dele saem junto.
	if got := put(admin, []int64{contab.ID}, []int64{folha}); got != http.StatusOK {
		t.Fatalf("admin update: status %d", got)
	}
	if got := links(); got != "[Contabilidade] [Folha]" {
		t.Fatalf("after admin update: %s", got)
	}
	// Trocar o módulo substitui o do setor; dois no mesmo setor são recusados.
	if got := put(ana, []int64{contab.ID}, []int64{folha, patrimonio}); got != http.StatusUnprocessableEntity {
		t.Errorf("two modules in one sector: status %d, want 422", got)
	}
	if got := links(); got != "[Contabilidade] [Folha]" {
		t.Fatalf("after refused update: %s", got)
	}
	// O banco é a última barreira: um módulo por setor e só de setor do contato.
	for _, tc := range []struct {
		name string
		sql  string
		args []any
	}{
		{"second module in the sector", `insert into contact_modules (contact_id, module_id, sector_id) values ($1, $2, $3)`, []any{maria, patrimonio, contab.ID}},
		{"module of a sector outside the contact", `insert into contact_modules (contact_id, module_id, sector_id) values ($1, $2, $3)`, []any{maria, ponto, rh.ID}},
		{"module with the wrong sector", `insert into contact_modules (contact_id, module_id, sector_id) values ($1, $2, $3)`, []any{maria, ponto, contab.ID}},
	} {
		if _, err := e.Pool.Exec(t.Context(), tc.sql, tc.args...); err == nil {
			t.Errorf("%s: accepted by the database", tc.name)
		}
	}
	// Módulo já vinculado continua depois de desativado; a atendente pode mantê-lo ao salvar.
	if resp := e.Do(http.MethodPut, fmt.Sprintf("/api/sectors/%d/modules/%d", contab.ID, folha), sup, map[string]any{"name": "Folha", "active": false}); resp.Status != http.StatusOK {
		t.Fatalf("deactivate module: status %d", resp.Status)
	}
	if got := put(ana, []int64{contab.ID}, []int64{folha}); got != http.StatusOK {
		t.Errorf("keep deactivated module: status %d", got)
	}
	if got := links(); got != "[Contabilidade] [Folha]" {
		t.Fatalf("after keeping deactivated module: %s", got)
	}
}

// Alterações de setores e módulos ficam na auditoria, só com o que mudou, e
// uma recusa não deixa registro.
func TestContactLinksAreAudited(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab, rh := e.Sector("Contabilidade"), e.Sector("RH")
	ana := e.User("ana@exemplo.com", db.UserRoleAgent, &contab.ID)
	admin := e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	anaToken := e.Login("ana@exemplo.com", testPassword)
	adminToken := e.Login("admin@exemplo.com", testPassword)
	org := e.Organization(adminToken, "Prefeitura", "")
	folha, err := e.Q.CreateModule(t.Context(), db.CreateModuleParams{SectorID: contab.ID, Name: "Folha"})
	if err != nil {
		t.Fatal(err)
	}
	form := func(sectors, modules []int64) map[string]any {
		return map[string]any{"name": "Maria", "phone": "5511988880001", "organizationId": org, "sectorIds": sectors, "moduleIds": modules}
	}

	resp := e.Do(http.MethodPost, "/api/contacts", anaToken, form([]int64{contab.ID}, []int64{folha.ID}))
	if resp.Status != http.StatusCreated {
		t.Fatalf("create: status %d, body %v", resp.Status, resp.Body)
	}
	maria := id(resp.Body)
	path := fmt.Sprintf("/api/contacts/%d", maria)
	// Sem mudança nos vínculos e com recusa, nada é registrado.
	if resp := e.Do(http.MethodPut, path, anaToken, form([]int64{contab.ID}, []int64{folha.ID})); resp.Status != http.StatusOK {
		t.Fatalf("update without changes: status %d", resp.Status)
	}
	if resp := e.Do(http.MethodPut, path, anaToken, form([]int64{contab.ID, rh.ID}, nil)); resp.Status != http.StatusForbidden {
		t.Fatalf("refused update: status %d", resp.Status)
	}
	if resp := e.Do(http.MethodPut, path, adminToken, form([]int64{rh.ID}, nil)); resp.Status != http.StatusOK {
		t.Fatalf("admin update: status %d, body %v", resp.Status, resp.Body)
	}

	actions, changes := e.AuditChanges("contact", maria)
	if fmt.Sprint(actions) != "[contact_links_updated contact_links_updated]" {
		t.Fatalf("audit actions: %v", actions)
	}
	if fmt.Sprint(changes[0]["sector_ids"]["to"]) != fmt.Sprint([]any{float64(contab.ID)}) ||
		fmt.Sprint(changes[0]["module_ids"]["to"]) != fmt.Sprint([]any{float64(folha.ID)}) {
		t.Fatalf("audit create: %v", changes[0])
	}
	if fmt.Sprint(changes[1]["sector_ids"]["from"]) != fmt.Sprint([]any{float64(contab.ID)}) ||
		fmt.Sprint(changes[1]["sector_ids"]["to"]) != fmt.Sprint([]any{float64(rh.ID)}) ||
		fmt.Sprint(changes[1]["module_ids"]["to"]) != "[]" {
		t.Fatalf("audit update: %v", changes[1])
	}
	logs, err := e.Q.ListAuditLogsByEntity(t.Context(), db.ListAuditLogsByEntityParams{EntityType: "contact", EntityID: maria})
	if err != nil {
		t.Fatal(err)
	}
	if *logs[0].ActorID != ana.ID || *logs[1].ActorID != admin.ID {
		t.Fatalf("audit actors: %d, %d", *logs[0].ActorID, *logs[1].ActorID)
	}
}
