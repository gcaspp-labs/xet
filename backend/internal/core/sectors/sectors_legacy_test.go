package sectors_test

import (
	"fmt"
	"net/http"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

func legacySectorOf(t *testing.T, e *testEnv, sectorID int64) *string {
	t.Helper()
	var value *string
	if err := e.Pool.QueryRow(t.Context(), "select legacy_sector from sectors where id = $1", sectorID).Scan(&value); err != nil {
		t.Fatal(err)
	}
	return value
}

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

	resp = e.Do(http.MethodPost, "/api/sectors", token, map[string]string{"name": "RH"})
	if resp.Status != http.StatusCreated {
		t.Fatalf("create without legacy sector: status %d, body %v", resp.Status, resp.Body)
	}
	if value, ok := resp.Body["legacySector"]; !ok || value != nil {
		t.Fatalf("legacy sector without the field = %v (present %v), want null", value, ok)
	}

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

	resp = e.Do(http.MethodPut, path, token, body("   "))
	if resp.Status != http.StatusUnprocessableEntity || resp.Body["error"] != "O Setor no legado não pode ficar em branco." {
		t.Fatalf("blank legacy sector: status %d, body %v", resp.Status, resp.Body)
	}
	if stored := legacySectorOf(t, e, sectorID); stored == nil || *stored != "Receita" {
		t.Fatalf("legacy sector after the refused blank = %v, want Receita", stored)
	}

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

func TestModuleLegacyRoutes(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab := e.Sector("Contabilidade")
	rh := e.Sector("RH")
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	e.User("sup@exemplo.com", db.UserRoleSupervisor, &contab.ID)
	e.User("suprh@exemplo.com", db.UserRoleSupervisor, &rh.ID)
	e.User("agente@exemplo.com", db.UserRoleAgent, &contab.ID)
	tokens := map[string]string{
		"admin":       e.Login("admin@exemplo.com", testPassword),
		"supervisor":  e.Login("sup@exemplo.com", testPassword),
		"otherSector": e.Login("suprh@exemplo.com", testPassword),
		"agent":       e.Login("agente@exemplo.com", testPassword),
	}

	base := fmt.Sprintf("/api/sectors/%d/modules", contab.ID)
	resp := e.Do(http.MethodPost, base, tokens["admin"], map[string]string{"name": "Folha"})
	if resp.Status != http.StatusCreated {
		t.Fatalf("create module: status %d, body %v", resp.Status, resp.Body)
	}
	moduleID := id(resp.Body)
	systemPath := fmt.Sprintf("%s/%d/legacy-system", base, moduleID)
	sectorPath := fmt.Sprintf("%s/%d/legacy-sector", base, moduleID)

	for who, token := range map[string]string{
		"agent":       tokens["agent"],
		"otherSector": tokens["otherSector"],
	} {
		if resp := e.Do(http.MethodPut, systemPath, token, map[string]string{"legacySystem": "SISTEMA"}); resp.Status != http.StatusForbidden {
			t.Errorf("%s legacy-system: status %d, want 403", who, resp.Status)
		}
		if resp := e.Do(http.MethodPut, sectorPath, token, map[string]string{"legacySector": "SETOR"}); resp.Status != http.StatusForbidden {
			t.Errorf("%s legacy-sector: status %d, want 403", who, resp.Status)
		}
	}

	resp = e.Do(http.MethodPut, systemPath, tokens["supervisor"], map[string]string{"legacySystem": "  SISTEMA  "})
	if resp.Status != http.StatusOK || resp.Body["legacySystem"] != "SISTEMA" {
		t.Fatalf("supervisor set legacy system: status %d, body %v", resp.Status, resp.Body)
	}
	resp = e.Do(http.MethodPut, sectorPath, tokens["supervisor"], map[string]string{"legacySector": " SOCIAL "})
	if resp.Status != http.StatusOK || resp.Body["legacySector"] != "SOCIAL" {
		t.Fatalf("supervisor set legacy sector: status %d, body %v", resp.Status, resp.Body)
	}

	list := e.DoList(http.MethodGet, base, tokens["supervisor"])
	if len(list) != 1 || list[0]["legacySystem"] != "SISTEMA" || list[0]["legacySector"] != "SOCIAL" {
		t.Fatalf("list modules: %v", list)
	}

	resp = e.Do(http.MethodPut, systemPath, tokens["supervisor"], map[string]string{"legacySystem": "   "})
	if resp.Status != http.StatusUnprocessableEntity || resp.Body["error"] != "O Sistema no legado não pode ficar em branco." {
		t.Fatalf("blank legacy system: status %d, body %v", resp.Status, resp.Body)
	}
	resp = e.Do(http.MethodPut, sectorPath, tokens["supervisor"], map[string]string{"legacySector": "   "})
	if resp.Status != http.StatusUnprocessableEntity || resp.Body["error"] != "O Setor no legado do módulo não pode ficar em branco." {
		t.Fatalf("blank module legacy sector: status %d, body %v", resp.Status, resp.Body)
	}

	other := fmt.Sprintf("/api/sectors/%d/modules/%d/legacy-system", rh.ID, moduleID)
	if resp := e.Do(http.MethodPut, other, tokens["admin"], map[string]string{"legacySystem": "X"}); resp.Status != http.StatusNotFound {
		t.Fatalf("module of another sector: status %d, want 404", resp.Status)
	}
	unknown := fmt.Sprintf("%s/999999/legacy-system", base)
	if resp := e.Do(http.MethodPut, unknown, tokens["admin"], map[string]string{"legacySystem": "X"}); resp.Status != http.StatusNotFound {
		t.Fatalf("unknown module: status %d, want 404", resp.Status)
	}

	resp = e.Do(http.MethodPut, systemPath, tokens["supervisor"], map[string]string{"legacySystem": ""})
	if resp.Status != http.StatusOK || resp.Body["legacySystem"] != nil || resp.Body["legacySector"] != "SOCIAL" {
		t.Fatalf("supervisor clear legacy system: status %d, body %v", resp.Status, resp.Body)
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

	actions, _ := e.AuditChanges("module", moduleID)
	if len(actions) != 5 {
		t.Fatalf("audit actions = %v, want 5 (create, set, set, clear, clear)", actions)
	}
}

func TestSectorLegacyRoute(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab := e.Sector("Contabilidade")
	rh := e.Sector("RH")
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	e.User("sup@exemplo.com", db.UserRoleSupervisor, &contab.ID)
	e.User("suprh@exemplo.com", db.UserRoleSupervisor, &rh.ID)
	e.User("agente@exemplo.com", db.UserRoleAgent, &contab.ID)
	tokens := map[string]string{
		"admin":       e.Login("admin@exemplo.com", testPassword),
		"supervisor":  e.Login("sup@exemplo.com", testPassword),
		"otherSector": e.Login("suprh@exemplo.com", testPassword),
		"agent":       e.Login("agente@exemplo.com", testPassword),
	}

	path := fmt.Sprintf("/api/sectors/%d/legacy-sector", contab.ID)
	resp := e.Do(http.MethodPut, path, tokens["supervisor"], map[string]string{"legacySector": "  CONTABILIDADE  "})
	if resp.Status != http.StatusOK || resp.Body["legacySector"] != "CONTABILIDADE" {
		t.Fatalf("supervisor set legacy sector: status %d, body %v", resp.Status, resp.Body)
	}
	if resp.Body["name"] != "Contabilidade" {
		t.Fatalf("supervisor changed the name: %v", resp.Body["name"])
	}

	other := fmt.Sprintf("/api/sectors/%d/legacy-sector", rh.ID)
	for who, tc := range map[string]struct{ path, token string }{
		"otherSector": {other, tokens["supervisor"]},
		"agent":       {path, tokens["agent"]},
		"otherAgent":  {other, tokens["agent"]},
	} {
		if resp := e.Do(http.MethodPut, tc.path, tc.token, map[string]string{"legacySector": "X"}); resp.Status != http.StatusForbidden {
			t.Errorf("%s legacy-sector: status %d, want 403", who, resp.Status)
		}
	}

	if resp := e.Do(http.MethodPut, path, tokens["supervisor"], map[string]string{"legacySector": "   "}); resp.Status != http.StatusUnprocessableEntity || resp.Body["error"] != "O Setor no legado não pode ficar em branco." {
		t.Fatalf("blank legacy sector: status %d, body %v", resp.Status, resp.Body)
	}
	if stored := legacySectorOf(t, e, contab.ID); stored == nil || *stored != "CONTABILIDADE" {
		t.Fatalf("legacy sector after the refused blank = %v, want CONTABILIDADE", stored)
	}

	resp = e.Do(http.MethodPut, fmt.Sprintf("/api/sectors/%d/legacy-sector", 999999), tokens["admin"], map[string]string{"legacySector": "X"})
	if resp.Status != http.StatusNotFound {
		t.Fatalf("unknown sector: status %d, want 404", resp.Status)
	}

	resp = e.Do(http.MethodPut, path, tokens["admin"], map[string]string{"legacySector": ""})
	if resp.Status != http.StatusOK || resp.Body["legacySector"] != nil {
		t.Fatalf("admin clear legacy sector: status %d, body %v", resp.Status, resp.Body)
	}
	if stored := legacySectorOf(t, e, contab.ID); stored != nil {
		t.Fatalf("stored legacy sector after clearing = %v, want null", stored)
	}

	actions, changes := e.AuditChanges("sector", contab.ID)
	if len(actions) != 2 || actions[0] != "sector_updated" || actions[1] != "sector_updated" {
		t.Fatalf("audit actions: %v", actions)
	}
	if set := changes[0]["legacy_sector"]; set["from"] != nil || set["to"] != "CONTABILIDADE" {
		t.Fatalf("set audit legacy_sector: %v", set)
	}
	if clear := changes[1]["legacy_sector"]; clear["from"] != "CONTABILIDADE" || clear["to"] != nil {
		t.Fatalf("clear audit legacy_sector: %v", clear)
	}

	list := e.DoList(http.MethodGet, "/api/sectors", tokens["supervisor"])
	if len(list) != 1 || list[0]["id"] != float64(contab.ID) {
		t.Fatalf("supervisor list: %v", list)
	}
}
