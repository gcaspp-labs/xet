package users_test

import (
	"fmt"
	"net/http"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

// legacyUserOf reads the column straight from the database, to prove what was stored.
func legacyUserOf(t *testing.T, e *testEnv, userID int64) *string {
	t.Helper()
	var value *string
	if err := e.Pool.QueryRow(t.Context(), "select legacy_user from users where id = $1", userID).Scan(&value); err != nil {
		t.Fatal(err)
	}
	return value
}

func TestAdminSetsTheLegacyUser(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab := e.Sector("Contabilidade")
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	token := e.Login("admin@exemplo.com", testPassword)

	// Creating with surrounding spaces stores the trimmed value and returns it.
	resp := e.Do(http.MethodPost, "/api/users", token, map[string]any{
		"name": "Maria Souza", "email": "maria@exemplo.com", "role": "agent", "sectorId": contab.ID,
		"password": testPassword, "legacyUser": "  maria.souza  ",
	})
	if resp.Status != http.StatusCreated {
		t.Fatalf("create with legacy user: status %d, body %v", resp.Status, resp.Body)
	}
	if resp.Body["legacyUser"] != "maria.souza" {
		t.Fatalf("create response legacy user = %v, want maria.souza", resp.Body["legacyUser"])
	}
	mariaID := id(resp.Body)
	if stored := legacyUserOf(t, e, mariaID); stored == nil || *stored != "maria.souza" {
		t.Fatalf("stored legacy user = %v, want maria.souza", stored)
	}

	// Creating without the field keeps the old behavior: the value is null.
	resp = e.Do(http.MethodPost, "/api/users", token, map[string]any{
		"name": "João Pereira", "email": "joao@exemplo.com", "role": "agent", "sectorId": contab.ID,
		"password": testPassword,
	})
	if resp.Status != http.StatusCreated {
		t.Fatalf("create without legacy user: status %d, body %v", resp.Status, resp.Body)
	}
	if value, ok := resp.Body["legacyUser"]; !ok || value != nil {
		t.Fatalf("legacy user without the field = %v (present %v), want null", value, ok)
	}
	if stored := legacyUserOf(t, e, id(resp.Body)); stored != nil {
		t.Fatalf("stored legacy user without the field = %v, want null", stored)
	}

	// The list reads the value back.
	list := e.DoPageItems("/api/users", token)
	var found bool
	for _, u := range list {
		if u["id"] == float64(mariaID) {
			found = true
			if u["legacyUser"] != "maria.souza" {
				t.Fatalf("list legacy user = %v, want maria.souza", u["legacyUser"])
			}
		}
	}
	if !found {
		t.Fatalf("user %d not in the list: %v", mariaID, list)
	}

	// Editing changes the value; clearing with an empty string stores null.
	path := fmt.Sprintf("/api/users/%d", mariaID)
	body := func(legacy string) map[string]any {
		return map[string]any{
			"name": "Maria Souza", "email": "maria@exemplo.com", "role": "agent", "sectorId": contab.ID,
			"active": true, "legacyUser": legacy,
		}
	}
	resp = e.Do(http.MethodPut, path, token, body(" maria-souza "))
	if resp.Status != http.StatusOK || resp.Body["legacyUser"] != "maria-souza" {
		t.Fatalf("update legacy user: status %d, body %v", resp.Status, resp.Body)
	}

	// Only whitespace is refused, and the stored value stays as it was.
	resp = e.Do(http.MethodPut, path, token, body("   "))
	if resp.Status != http.StatusUnprocessableEntity || resp.Body["error"] != "O Usuário no legado não pode ficar em branco." {
		t.Fatalf("blank legacy user: status %d, body %v", resp.Status, resp.Body)
	}
	if stored := legacyUserOf(t, e, mariaID); stored == nil || *stored != "maria-souza" {
		t.Fatalf("legacy user after the refused blank = %v, want maria-souza", stored)
	}

	resp = e.Do(http.MethodPut, path, token, body(""))
	if resp.Status != http.StatusOK || resp.Body["legacyUser"] != nil {
		t.Fatalf("clear legacy user: status %d, body %v", resp.Status, resp.Body)
	}
	if stored := legacyUserOf(t, e, mariaID); stored != nil {
		t.Fatalf("stored legacy user after clearing = %v, want null", stored)
	}

	// Every change is in the audit log.
	actions, changes := e.AuditChanges("user", mariaID)
	if len(actions) != 3 || actions[0] != "user_created" || actions[1] != "user_updated" || actions[2] != "user_updated" {
		t.Fatalf("audit actions: %v", actions)
	}
	if create := changes[0]["legacy_user"]; create["from"] != nil || create["to"] != "maria.souza" {
		t.Fatalf("create audit legacy_user: %v", create)
	}
	if update := changes[1]["legacy_user"]; update["from"] != "maria.souza" || update["to"] != "maria-souza" {
		t.Fatalf("update audit legacy_user: %v", update)
	}
	if clear := changes[2]["legacy_user"]; clear["from"] != "maria-souza" || clear["to"] != nil {
		t.Fatalf("clear audit legacy_user: %v", clear)
	}
}

// The blank check lives in the database too, as the last barrier: the API never
// sends a blank value through, but a direct write still has to be refused.
func TestLegacyUserDatabaseRefusesBlank(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab := e.Sector("Contabilidade")
	ana := e.User("ana@exemplo.com", db.UserRoleAgent, &contab.ID)

	if _, err := e.Pool.Exec(t.Context(), `update users set legacy_user = '  ' where id = $1`, ana.ID); err == nil {
		t.Fatal("database accepted a blank legacy user")
	}
	if stored := legacyUserOf(t, e, ana.ID); stored != nil {
		t.Fatalf("legacy user after the refused write = %v, want null", stored)
	}
}
