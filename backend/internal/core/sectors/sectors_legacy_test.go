package sectors_test

import (
	"fmt"
	"net/http"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

// legacySectorOf reads the column straight from the database, to prove what was stored.
func legacySectorOf(t *testing.T, e *testEnv, sectorID int64) *string {
	t.Helper()
	var value *string
	if err := e.Pool.QueryRow(t.Context(), "select legacy_sector from sectors where id = $1", sectorID).Scan(&value); err != nil {
		t.Fatal(err)
	}
	return value
}

// O Setor no legado do setor grava sem espaços nas pontas, limpa com vazio,
// volta na leitura e recusa só espaço. Continua exclusivo do administrador.
func TestSectorLegacySector(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	token := e.Login("admin@exemplo.com", testPassword)

	resp := e.Do(http.MethodPost, "/api/sectors", token, map[string]string{
		"name": "Contabilidade", "legacySector": "  CONTABILIDADE  ",
	})
	if resp.Status != http.StatusCreated || resp.Body["legacySector"] != "CONTABILIDADE" {
		t.Fatalf("create with legacy sector: status %d, body %v", resp.Status, resp.Body)
	}
	sectorID := id(resp.Body)
	if stored := legacySectorOf(t, e, sectorID); stored == nil || *stored != "CONTABILIDADE" {
		t.Fatalf("stored legacy sector = %v, want CONTABILIDADE", stored)
	}

	// Sem o campo, o setor é criado como antes: o valor fica nulo.
	resp = e.Do(http.MethodPost, "/api/sectors", token, map[string]string{"name": "RH"})
	if resp.Status != http.StatusCreated {
		t.Fatalf("create without legacy sector: status %d, body %v", resp.Status, resp.Body)
	}
	if value, ok := resp.Body["legacySector"]; !ok || value != nil {
		t.Fatalf("legacy sector without the field = %v (present %v), want null", value, ok)
	}

	// A lista devolve o valor.
	list := e.DoList(http.MethodGet, "/api/sectors", token)
	var found bool
	for _, sector := range list {
		if sector["id"] == float64(sectorID) {
			found = true
			if sector["legacySector"] != "CONTABILIDADE" {
				t.Fatalf("list legacy sector = %v, want CONTABILIDADE", sector["legacySector"])
			}
		}
	}
	if !found {
		t.Fatalf("sector %d not in the list: %v", sectorID, list)
	}

	path := fmt.Sprintf("/api/sectors/%d", sectorID)
	body := func(legacy string) map[string]string {
		return map[string]string{"name": "Contabilidade", "legacySector": legacy}
	}
	resp = e.Do(http.MethodPut, path, token, body(" Receita "))
	if resp.Status != http.StatusOK || resp.Body["legacySector"] != "Receita" {
		t.Fatalf("update legacy sector: status %d, body %v", resp.Status, resp.Body)
	}

	// Só espaço é recusado, e o valor gravado continua o anterior.
	resp = e.Do(http.MethodPut, path, token, body("   "))
	if resp.Status != http.StatusUnprocessableEntity || resp.Body["error"] != "O Setor no legado não pode ficar em branco." {
		t.Fatalf("blank legacy sector: status %d, body %v", resp.Status, resp.Body)
	}
	if stored := legacySectorOf(t, e, sectorID); stored == nil || *stored != "Receita" {
		t.Fatalf("legacy sector after the refused blank = %v, want Receita", stored)
	}

	// Vazio limpa: grava nulo.
	resp = e.Do(http.MethodPut, path, token, body(""))
	if resp.Status != http.StatusOK || resp.Body["legacySector"] != nil {
		t.Fatalf("clear legacy sector: status %d, body %v", resp.Status, resp.Body)
	}
	if stored := legacySectorOf(t, e, sectorID); stored != nil {
		t.Fatalf("stored legacy sector after clearing = %v, want null", stored)
	}

	actions, changes := e.AuditChanges("sector", sectorID)
	if len(actions) != 3 || actions[0] != "sector_created" || actions[1] != "sector_updated" || actions[2] != "sector_updated" {
		t.Fatalf("audit actions: %v", actions)
	}
	if create := changes[0]["legacy_sector"]; create["from"] != nil || create["to"] != "CONTABILIDADE" {
		t.Fatalf("create audit legacy_sector: %v", create)
	}
	if update := changes[1]["legacy_sector"]; update["from"] != "CONTABILIDADE" || update["to"] != "Receita" {
		t.Fatalf("update audit legacy_sector: %v", update)
	}
	if clear := changes[2]["legacy_sector"]; clear["from"] != "Receita" || clear["to"] != nil {
		t.Fatalf("clear audit legacy_sector: %v", clear)
	}
}

// O banco também recusa texto em branco no setor.
func TestSectorLegacySectorDatabaseRefusesBlank(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab := e.Sector("Contabilidade")
	if _, err := e.Pool.Exec(t.Context(), `update sectors set legacy_sector = '  ' where id = $1`, contab.ID); err == nil {
		t.Fatal("database accepted a blank legacy sector")
	}
	if stored := legacySectorOf(t, e, contab.ID); stored != nil {
		t.Fatalf("legacy sector after the refused write = %v, want null", stored)
	}
}

// O administrador grava, lê e limpa o Sistema e o Setor no legado do módulo por
// rotas próprias; supervisor e atendente recebem 403.
func TestModuleLegacyRoutes(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab := e.Sector("Contabilidade")
	rh := e.Sector("RH")
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	e.User("sup@exemplo.com", db.UserRoleSupervisor, &contab.ID)
	e.User("agente@exemplo.com", db.UserRoleAgent, &contab.ID)
	tokens := map[string]string{
		"admin":      e.Login("admin@exemplo.com", testPassword),
		"supervisor": e.Login("sup@exemplo.com", testPassword),
		"agent":      e.Login("agente@exemplo.com", testPassword),
	}

	base := fmt.Sprintf("/api/sectors/%d/modules", contab.ID)
	resp := e.Do(http.MethodPost, base, tokens["admin"], map[string]string{"name": "Folha"})
	if resp.Status != http.StatusCreated {
		t.Fatalf("create module: status %d, body %v", resp.Status, resp.Body)
	}
	moduleID := id(resp.Body)
	systemPath := fmt.Sprintf("%s/%d/legacy-system", base, moduleID)
	sectorPath := fmt.Sprintf("%s/%d/legacy-sector", base, moduleID)

	// Supervisor e atendente são recusados nas duas rotas.
	for who, token := range map[string]string{"supervisor": tokens["supervisor"], "agent": tokens["agent"]} {
		if resp := e.Do(http.MethodPut, systemPath, token, map[string]string{"legacySystem": "SISTEMA"}); resp.Status != http.StatusForbidden {
			t.Errorf("%s legacy-system: status %d, want 403", who, resp.Status)
		}
		if resp := e.Do(http.MethodPut, sectorPath, token, map[string]string{"legacySector": "SETOR"}); resp.Status != http.StatusForbidden {
			t.Errorf("%s legacy-sector: status %d, want 403", who, resp.Status)
		}
	}

	// O administrador grava os dois campos, sem espaços nas pontas.
	resp = e.Do(http.MethodPut, systemPath, tokens["admin"], map[string]string{"legacySystem": "  SISTEMA  "})
	if resp.Status != http.StatusOK || resp.Body["legacySystem"] != "SISTEMA" {
		t.Fatalf("set legacy system: status %d, body %v", resp.Status, resp.Body)
	}
	resp = e.Do(http.MethodPut, sectorPath, tokens["admin"], map[string]string{"legacySector": " SOCIAL "})
	if resp.Status != http.StatusOK || resp.Body["legacySector"] != "SOCIAL" {
		t.Fatalf("set legacy sector: status %d, body %v", resp.Status, resp.Body)
	}

	// A lista de módulos devolve os dois valores.
	list := e.DoList(http.MethodGet, base, tokens["supervisor"])
	if len(list) != 1 || list[0]["legacySystem"] != "SISTEMA" || list[0]["legacySector"] != "SOCIAL" {
		t.Fatalf("list modules: %v", list)
	}

	// Só espaço é recusado nas duas rotas, com a mensagem do campo.
	resp = e.Do(http.MethodPut, systemPath, tokens["admin"], map[string]string{"legacySystem": "   "})
	if resp.Status != http.StatusUnprocessableEntity || resp.Body["error"] != "O Sistema no legado não pode ficar em branco." {
		t.Fatalf("blank legacy system: status %d, body %v", resp.Status, resp.Body)
	}
	resp = e.Do(http.MethodPut, sectorPath, tokens["admin"], map[string]string{"legacySector": "   "})
	if resp.Status != http.StatusUnprocessableEntity || resp.Body["error"] != "O Setor no legado do módulo não pode ficar em branco." {
		t.Fatalf("blank module legacy sector: status %d, body %v", resp.Status, resp.Body)
	}

	// Módulo de outro setor e módulo inexistente não são alcançáveis.
	other := fmt.Sprintf("/api/sectors/%d/modules/%d/legacy-system", rh.ID, moduleID)
	if resp := e.Do(http.MethodPut, other, tokens["admin"], map[string]string{"legacySystem": "X"}); resp.Status != http.StatusNotFound {
		t.Fatalf("module of another sector: status %d, want 404", resp.Status)
	}
	unknown := fmt.Sprintf("%s/999999/legacy-system", base)
	if resp := e.Do(http.MethodPut, unknown, tokens["admin"], map[string]string{"legacySystem": "X"}); resp.Status != http.StatusNotFound {
		t.Fatalf("unknown module: status %d, want 404", resp.Status)
	}

	// Vazio limpa cada campo sem tocar no outro.
	resp = e.Do(http.MethodPut, systemPath, tokens["admin"], map[string]string{"legacySystem": ""})
	if resp.Status != http.StatusOK || resp.Body["legacySystem"] != nil || resp.Body["legacySector"] != "SOCIAL" {
		t.Fatalf("clear legacy system: status %d, body %v", resp.Status, resp.Body)
	}
	resp = e.Do(http.MethodPut, sectorPath, tokens["admin"], map[string]string{"legacySector": ""})
	if resp.Status != http.StatusOK || resp.Body["legacySector"] != nil {
		t.Fatalf("clear legacy sector: status %d, body %v", resp.Status, resp.Body)
	}

	var gotSystem, gotSector *string
	if err := e.Pool.QueryRow(t.Context(),
		`select legacy_system, legacy_sector from modules where id = $1`, moduleID,
	).Scan(&gotSystem, &gotSector); err != nil {
		t.Fatal(err)
	}
	if gotSystem != nil || gotSector != nil {
		t.Fatalf("stored legacy fields after clearing = %v/%v, want null/null", gotSystem, gotSector)
	}

	// Cada gravação fica na auditoria.
	actions, _ := e.AuditChanges("module", moduleID)
	if len(actions) != 5 {
		t.Fatalf("audit actions = %v, want 5 (create, set, set, clear, clear)", actions)
	}
}
