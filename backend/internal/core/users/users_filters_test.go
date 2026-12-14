package users_test

import (
	"fmt"
	"net/http"
	"slices"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

func TestUserListColumnFilters(t *testing.T) {
	t.Parallel()
	e, _, token := pagingEnv(t)
	contab := e.Sector("Contabilidade")
	aguas := e.Sector("Águas")
	e.seedUser("Ana Agente", "", "", db.UserRoleAgent, &contab.ID, true)
	e.seedUser("Bia Supervisora", "", "", db.UserRoleSupervisor, &aguas.ID, true)
	e.seedUser("Caio Inativo", "", "", db.UserRoleAgent, &contab.ID, false)
	e.seedUser("Dora Ávila", "", "", db.UserRoleAgent, &aguas.ID, true)

	contabParam := fmt.Sprintf("%d", contab.ID)
	aguasParam := fmt.Sprintf("%d", aguas.ID)
	for _, tc := range []struct {
		query string
		want  []string
		total float64
	}{
		{"?role=agent", []string{"Ana Agente", "Caio Inativo", "Dora Ávila"}, 3},
		{"?role=agent,admin", []string{"Ana Agente", "Caio Inativo", "Dora Ávila", "Zuleica Admin"}, 4},
		{"?role=agent&role=supervisor", []string{"Ana Agente", "Bia Supervisora", "Caio Inativo", "Dora Ávila"}, 4},
		{"?sectorId=" + contabParam, []string{"Ana Agente", "Caio Inativo"}, 2},
		{"?sectorId=" + contabParam + "," + aguasParam, []string{"Ana Agente", "Bia Supervisora", "Caio Inativo", "Dora Ávila"}, 4},
		{"?sectorId=none", []string{"Zuleica Admin"}, 1},
		{"?sectorId=none," + contabParam, []string{"Ana Agente", "Caio Inativo", "Zuleica Admin"}, 3},
		{"?status=active", []string{"Ana Agente", "Bia Supervisora", "Dora Ávila", "Zuleica Admin"}, 4},
		{"?status=inactive", []string{"Caio Inativo"}, 1},
		{"?status=active,inactive", []string{"Ana Agente", "Bia Supervisora", "Caio Inativo", "Dora Ávila", "Zuleica Admin"}, 5},
		{"?role=agent&sectorId=" + contabParam + "&status=active", []string{"Ana Agente"}, 1},
		{"?q=avila&sectorId=" + aguasParam, []string{"Dora Ávila"}, 1},
		{"?name=AVILA", []string{"Dora Ávila"}, 1},
		{"?name=bia&status=active", []string{"Bia Supervisora"}, 1},
		{"?name=dora&q=agente", nil, 0},
		{"?name=dora&q=avila", []string{"Dora Ávila"}, 1},
	} {
		items, resp := userPage(e, token, tc.query)
		if got := field(items, "name"); !slices.Equal(got, tc.want) {
			t.Errorf("users%s: got %v, want %v", tc.query, got, tc.want)
		}
		if resp.Body["total"] != tc.total {
			t.Errorf("users%s: total %v, want %v", tc.query, resp.Body["total"], tc.total)
		}
	}

	for _, query := range []string{"?role=dono", "?status=ativo", "?sectorId=abc", "?sectorId=999999", "?sectorId=-2"} {
		if resp := e.Do(http.MethodGet, "/api/users"+query, token, nil); resp.Status != http.StatusBadRequest {
			t.Errorf("users%s: status %d, want 400", query, resp.Status)
		}
	}
}

func TestUserListPageSizes(t *testing.T) {
	t.Parallel()
	e, _, token := pagingEnv(t)
	sector := e.Sector("Contabilidade")
	e.seedNumberedUsers("Pessoa", sector.ID, 30)

	for _, tc := range []struct {
		query          string
		rows, total    int
		page, pageSize float64
	}{
		{"", 10, 31, 1, 10},
		{"?pageSize=10", 10, 31, 1, 10},
		{"?pageSize=20", 20, 31, 1, 20},
		{"?pageSize=50", 31, 31, 1, 50},
		{"?pageSize=100", 31, 31, 1, 100},
		{"?role=agent&pageSize=10&page=2", 10, 30, 2, 10},
		{"?role=agent&pageSize=10&page=9", 10, 30, 3, 10},
	} {
		items, resp := userPage(e, token, tc.query)
		if len(items) != tc.rows {
			t.Errorf("users%s: %d items, want %d", tc.query, len(items), tc.rows)
		}
		if resp.Body["total"] != float64(tc.total) || resp.Body["page"] != tc.page || resp.Body["pageSize"] != tc.pageSize {
			t.Errorf("users%s: total %v page %v pageSize %v, want %d %v %v",
				tc.query, resp.Body["total"], resp.Body["page"], resp.Body["pageSize"], tc.total, tc.page, tc.pageSize)
		}
	}

	for _, query := range []string{"?pageSize=15", "?pageSize=0", "?pageSize=abc", "?pageSize=-10"} {
		if resp := e.Do(http.MethodGet, "/api/users"+query, token, nil); resp.Status != http.StatusBadRequest {
			t.Errorf("users%s: status %d, want 400", query, resp.Status)
		}
	}
}
