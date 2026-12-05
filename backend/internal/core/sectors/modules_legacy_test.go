package sectors_test

import (
	"errors"
	"fmt"
	"net/http"
	"testing"

	"github.com/jackc/pgx/v5/pgconn"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

func wantPgCode(t *testing.T, err error, code string) {
	t.Helper()
	var pgErr *pgconn.PgError
	if !errors.As(err, &pgErr) || pgErr.Code != code {
		t.Fatalf("err = %v, want SQLSTATE %s", err, code)
	}
}

// O de-para do módulo com o legado grava, limpa (nulo) e lê o sistema e o
// setor; recusa texto em branco e não é único entre módulos.
func TestModuleLegacyFields(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab := e.Sector("Contabilidade")
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	token := e.Login("admin@exemplo.com", testPassword)
	base := fmt.Sprintf("/api/sectors/%d/modules", contab.ID)
	ctx := t.Context()

	moduleIDs := []int64{
		id(e.Do(http.MethodPost, base, token, map[string]string{"name": "Folha"}).Body),
		id(e.Do(http.MethodPost, base, token, map[string]string{"name": "Ponto"}).Body),
	}

	// Dois módulos podem apontar para o mesmo sistema e o mesmo setor.
	system, sector := "SISTEMA", "SETOR"
	for _, moduleID := range moduleIDs {
		if _, err := e.Q.SetModuleLegacySystem(ctx, db.SetModuleLegacySystemParams{
			LegacySystem: &system, ID: moduleID, SectorID: contab.ID,
		}); err != nil {
			t.Fatalf("set system of module %d: %v", moduleID, err)
		}
		if _, err := e.Q.SetModuleLegacySector(ctx, db.SetModuleLegacySectorParams{
			LegacySector: &sector, ID: moduleID, SectorID: contab.ID,
		}); err != nil {
			t.Fatalf("set sector of module %d: %v", moduleID, err)
		}
	}

	modules, err := e.Q.ListModules(ctx, contab.ID)
	if err != nil {
		t.Fatal(err)
	}
	if len(modules) != len(moduleIDs) {
		t.Fatalf("modules = %d, want %d", len(modules), len(moduleIDs))
	}
	for _, module := range modules {
		if module.LegacySystem == nil || *module.LegacySystem != system ||
			module.LegacySector == nil || *module.LegacySector != sector {
			t.Fatalf("module %d legacy fields = %v/%v, want %q/%q",
				module.ID, module.LegacySystem, module.LegacySector, system, sector)
		}
	}

	// Limpar grava nulo, sem tocar no outro campo.
	cleared, err := e.Q.SetModuleLegacySystem(ctx, db.SetModuleLegacySystemParams{
		LegacySystem: nil, ID: moduleIDs[0], SectorID: contab.ID,
	})
	if err != nil {
		t.Fatalf("clear system: %v", err)
	}
	if cleared.LegacySystem != nil || cleared.LegacySector == nil || *cleared.LegacySector != sector {
		t.Fatalf("cleared module = %v/%v", cleared.LegacySystem, cleared.LegacySector)
	}

	// Texto em branco é recusado, pelo de-para e por um update direto.
	blank := "  "
	if _, err := e.Q.SetModuleLegacySystem(ctx, db.SetModuleLegacySystemParams{
		LegacySystem: &blank, ID: moduleIDs[0], SectorID: contab.ID,
	}); err == nil {
		t.Fatal("blank system through the mapping: accepted")
	} else {
		wantPgCode(t, err, "23514")
	}
	if _, err := e.Pool.Exec(ctx, `update modules set legacy_sector = '  ' where id = $1`, moduleIDs[0]); err == nil {
		t.Fatal("blank sector through a direct update: accepted")
	} else {
		wantPgCode(t, err, "23514")
	}
}

// Salvar o módulo pelo supervisor (nome e situação) preserva o sistema e o
// setor do legado, mesmo desativando o módulo.
func TestSupervisorSaveKeepsModuleLegacyFields(t *testing.T) {
	t.Parallel()
	e := newTestEnv(t, nil)
	contab := e.Sector("Contabilidade")
	e.User("admin@exemplo.com", db.UserRoleAdmin, nil)
	e.User("sup@exemplo.com", db.UserRoleSupervisor, &contab.ID)
	token := e.Login("sup@exemplo.com", testPassword)
	base := fmt.Sprintf("/api/sectors/%d/modules", contab.ID)
	ctx := t.Context()

	resp := e.Do(http.MethodPost, base, token, map[string]string{"name": "Folha"})
	if resp.Status != http.StatusCreated {
		t.Fatalf("create module: status %d, body %v", resp.Status, resp.Body)
	}
	moduleID := id(resp.Body)
	system, sector := "SISTEMA", "SETOR"
	if _, err := e.Q.SetModuleLegacySystem(ctx, db.SetModuleLegacySystemParams{
		LegacySystem: &system, ID: moduleID, SectorID: contab.ID,
	}); err != nil {
		t.Fatal(err)
	}
	if _, err := e.Q.SetModuleLegacySector(ctx, db.SetModuleLegacySectorParams{
		LegacySector: &sector, ID: moduleID, SectorID: contab.ID,
	}); err != nil {
		t.Fatal(err)
	}

	path := fmt.Sprintf("%s/%d", base, moduleID)
	resp = e.Do(http.MethodPut, path, token, map[string]any{"name": "Folha de pagamento", "active": false})
	if resp.Status != http.StatusOK || resp.Body["name"] != "Folha de pagamento" || resp.Body["active"] != false {
		t.Fatalf("supervisor save: status %d, body %v", resp.Status, resp.Body)
	}

	var gotName string
	var gotActive bool
	var gotSystem, gotSector *string
	if err := e.Pool.QueryRow(ctx,
		`select name, active, legacy_system, legacy_sector from modules where id = $1`, moduleID,
	).Scan(&gotName, &gotActive, &gotSystem, &gotSector); err != nil {
		t.Fatal(err)
	}
	if gotName != "Folha de pagamento" || gotActive {
		t.Fatalf("module after the save = %q active %v", gotName, gotActive)
	}
	if gotSystem == nil || *gotSystem != system || gotSector == nil || *gotSector != sector {
		t.Fatalf("legacy fields after the save = %v/%v, want %q/%q", gotSystem, gotSector, system, sector)
	}
}
