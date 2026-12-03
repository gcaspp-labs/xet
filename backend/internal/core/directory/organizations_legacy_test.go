package directory_test

import (
	"fmt"
	"net/http"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

// legacyCodeOf reads the column straight from the database, to prove what was stored.
func legacyCodeOf(t *testing.T, e *testEnv, organizationID int64) *string {
	t.Helper()
	var value *string
	if err := e.Pool.QueryRow(t.Context(), "select legacy_code from organizations where id = $1", organizationID).Scan(&value); err != nil {
		t.Fatal(err)
	}
	return value
}

// O Código no legado do órgão grava sem espaços nas pontas, limpa com vazio,
// volta na leitura e recusa só espaço. Supervisor e administrador editam.
func TestOrganizationLegacyCode(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab := e.Sector("Contabilidade")
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	e.User("sup@exemplo.com", db.UserRoleSupervisor, &contab.ID)
	adminToken := e.Login("admin@exemplo.com", testPassword)
	supToken := e.Login("sup@exemplo.com", testPassword)
	itu := e.Municipality("Itu")

	// O supervisor, que já edita órgãos, cria com o código e ele volta sem espaços.
	resp := e.Do(http.MethodPost, "/api/organizations", supToken, map[string]any{
		"name": "Prefeitura de Itu", "municipalityId": itu, "legacyCode": "  1024  ",
	})
	if resp.Status != http.StatusCreated || resp.Body["legacyCode"] != "1024" {
		t.Fatalf("create with legacy code: status %d, body %v", resp.Status, resp.Body)
	}
	orgID := id(resp.Body)
	if stored := legacyCodeOf(t, e, orgID); stored == nil || *stored != "1024" {
		t.Fatalf("stored legacy code = %v, want 1024", stored)
	}

	// Sem o campo, o órgão é criado como antes: o código fica nulo.
	resp = e.Do(http.MethodPost, "/api/organizations", adminToken, map[string]any{
		"name": "Câmara de Itu", "municipalityId": itu,
	})
	if resp.Status != http.StatusCreated {
		t.Fatalf("create without legacy code: status %d, body %v", resp.Status, resp.Body)
	}
	if value, ok := resp.Body["legacyCode"]; !ok || value != nil {
		t.Fatalf("legacy code without the field = %v (present %v), want null", value, ok)
	}
	if stored := legacyCodeOf(t, e, id(resp.Body)); stored != nil {
		t.Fatalf("stored legacy code without the field = %v, want null", stored)
	}

	// A lista e a leitura de um órgão devolvem o código.
	list := e.DoPageItems("/api/organizations", adminToken)
	var found bool
	for _, org := range list {
		if org["id"] == float64(orgID) {
			found = true
			if org["legacyCode"] != "1024" {
				t.Fatalf("list legacy code = %v, want 1024", org["legacyCode"])
			}
		}
	}
	if !found {
		t.Fatalf("organization %d not in the list: %v", orgID, list)
	}
	got := e.Do(http.MethodGet, fmt.Sprintf("/api/organizations/%d", orgID), adminToken, nil)
	if got.Status != http.StatusOK || got.Body["legacyCode"] != "1024" {
		t.Fatalf("get legacy code: status %d, body %v", got.Status, got.Body)
	}

	path := fmt.Sprintf("/api/organizations/%d", orgID)
	body := func(legacy string) map[string]any {
		return map[string]any{"name": "Prefeitura de Itu", "municipalityId": itu, "legacyCode": legacy}
	}
	resp = e.Do(http.MethodPut, path, adminToken, body(" 2048 "))
	if resp.Status != http.StatusOK || resp.Body["legacyCode"] != "2048" {
		t.Fatalf("update legacy code: status %d, body %v", resp.Status, resp.Body)
	}

	// Só espaço é recusado, e o valor gravado continua o anterior.
	resp = e.Do(http.MethodPut, path, adminToken, body("   "))
	if resp.Status != http.StatusUnprocessableEntity || resp.Body["error"] != "O Código no legado não pode ficar em branco." {
		t.Fatalf("blank legacy code: status %d, body %v", resp.Status, resp.Body)
	}
	if stored := legacyCodeOf(t, e, orgID); stored == nil || *stored != "2048" {
		t.Fatalf("legacy code after the refused blank = %v, want 2048", stored)
	}

	// Vazio limpa: grava nulo e some da leitura.
	resp = e.Do(http.MethodPut, path, adminToken, body(""))
	if resp.Status != http.StatusOK || resp.Body["legacyCode"] != nil {
		t.Fatalf("clear legacy code: status %d, body %v", resp.Status, resp.Body)
	}
	if stored := legacyCodeOf(t, e, orgID); stored != nil {
		t.Fatalf("stored legacy code after clearing = %v, want null", stored)
	}

	// Toda mudança fica na auditoria.
	actions, changes := e.AuditChanges("organization", orgID)
	if len(actions) != 3 || actions[0] != "organization_created" || actions[1] != "organization_updated" || actions[2] != "organization_updated" {
		t.Fatalf("audit actions: %v", actions)
	}
	if create := changes[0]["legacy_code"]; create["from"] != nil || create["to"] != "1024" {
		t.Fatalf("create audit legacy_code: %v", create)
	}
	if update := changes[1]["legacy_code"]; update["from"] != "1024" || update["to"] != "2048" {
		t.Fatalf("update audit legacy_code: %v", update)
	}
	if clear := changes[2]["legacy_code"]; clear["from"] != "2048" || clear["to"] != nil {
		t.Fatalf("clear audit legacy_code: %v", clear)
	}
}

// O banco é a última barreira: texto em branco não entra nem por escrita direta.
func TestOrganizationLegacyCodeDatabaseRefusesBlank(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	adminToken := e.Login(e.User("admin@exemplo.com", db.UserRoleAdmin, nil).Email, testPassword)
	orgID := e.Organization(adminToken, "Prefeitura de Itu", "")

	if _, err := e.Pool.Exec(t.Context(), `update organizations set legacy_code = '  ' where id = $1`, orgID); err == nil {
		t.Fatal("database accepted a blank legacy code")
	}
	if stored := legacyCodeOf(t, e, orgID); stored != nil {
		t.Fatalf("legacy code after the refused write = %v, want null", stored)
	}
}
