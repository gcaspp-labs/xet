package users_test

import (
	"fmt"
	"net/http"
	"net/url"
	"slices"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

func TestUserListPages(t *testing.T) {
	t.Parallel()
	e, _, token := pagingEnv(t)
	sector := e.Sector("Contabilidade")
	e.seedNumberedUsers("Pessoa", sector.ID, 44)

	all := append(numbered("Pessoa", 1, 44), "Zuleica Admin")
	reversed := slices.Clone(all)
	slices.Reverse(reversed)
	for _, tc := range []struct {
		query       string
		want        []string
		total, page float64
	}{
		{"", all[:10], 45, 1},
		{"?page=2", all[10:20], 45, 2},
		{"?page=3", all[20:30], 45, 3},
		{"?page=9", all[40:], 45, 5},
		{"?page=abc", all[:10], 45, 1},
		{"?page=0", all[:10], 45, 1},
		{"?direction=desc", reversed[:10], 45, 1},
		{"?sort=name&direction=desc&page=3", reversed[20:30], 45, 3},
		{"?sort=email&direction=desc", all[:10], 45, 1},
		{"?sort=name&direction=sideways", all[:10], 45, 1},
	} {
		items, resp := userPage(e, token, tc.query)
		if got := field(items, "name"); !slices.Equal(got, tc.want) {
			t.Errorf("users%s: got %v, want %v", tc.query, got, tc.want)
		}
		if resp.Body["total"] != tc.total || resp.Body["page"] != tc.page || resp.Body["pageSize"] != float64(10) {
			t.Errorf("users%s: total %v page %v pageSize %v, want %v %v 10",
				tc.query, resp.Body["total"], resp.Body["page"], resp.Body["pageSize"], tc.total, tc.page)
		}
	}
}

func TestUserListSortColumns(t *testing.T) {
	t.Parallel()
	e, admin, token := pagingEnv(t)
	e.rename(admin.ID, "Diego Admin")
	aguas := e.Sector("Águas")
	contab := e.Sector("Contabilidade")
	e.seedUser("Ana", "", "", db.UserRoleAgent, &aguas.ID, true)
	e.seedUser("bia", "", "", db.UserRoleAgent, &aguas.ID, true)
	e.seedUser("Bruno", "", "", db.UserRoleSupervisor, &contab.ID, true)
	e.seedUser("Carla", "", "", db.UserRoleAgent, &contab.ID, false)
	e.seedUser("Élio", "", "", db.UserRoleAgent, &aguas.ID, false)

	for _, tc := range []struct {
		query string
		want  []string
	}{
		{"", []string{"Ana", "bia", "Bruno", "Carla", "Diego Admin", "Élio"}},
		{"?sort=name&direction=desc", []string{"Élio", "Diego Admin", "Carla", "Bruno", "bia", "Ana"}},
		{"?sort=role", []string{"Diego Admin", "Ana", "bia", "Carla", "Élio", "Bruno"}},
		{"?sort=role&direction=desc", []string{"Bruno", "Élio", "Carla", "bia", "Ana", "Diego Admin"}},
		{"?sort=sector", []string{"Ana", "bia", "Élio", "Bruno", "Carla", "Diego Admin"}},
		{"?sort=sector&direction=desc", []string{"Carla", "Bruno", "Élio", "bia", "Ana", "Diego Admin"}},
		{"?sort=status", []string{"Diego Admin", "Ana", "bia", "Bruno", "Carla", "Élio"}},
		{"?sort=status&direction=desc", []string{"Élio", "Carla", "Bruno", "bia", "Ana", "Diego Admin"}},
	} {
		if got := userNames(e, token, tc.query); !slices.Equal(got, tc.want) {
			t.Errorf("users%s: got %v, want %v", tc.query, got, tc.want)
		}
	}
}

func TestUserListTieBreaksByID(t *testing.T) {
	t.Parallel()
	e, _, token := pagingEnv(t)
	sector := e.Sector("Contabilidade")
	var ids []string
	for i := 1; i <= 25; i++ {
		email := fmt.Sprintf("igual%02d@exemplo.com", i)
		e.seedUser("Igual", fmt.Sprintf("Igual %02d", i), email, db.UserRoleAgent, &sector.ID, true)
		ids = append(ids, email)
	}
	emails := func(query string) []string {
		var out []string
		for _, page := range []string{"", "&page=2", "&page=3"} {
			items, _ := userPage(e, token, query+page)
			for _, email := range field(items, "email") {
				if email != "admin@exemplo.com" {
					out = append(out, email)
				}
			}
		}
		return out
	}
	reversed := slices.Clone(ids)
	slices.Reverse(reversed)
	for _, sort := range []string{"name", "role", "sector", "status"} {
		if got := emails("?sort=" + sort); !slices.Equal(got, ids) {
			t.Errorf("%s asc: got %v, want %v", sort, got, ids)
		}
		if got := emails("?sort=" + sort + "&direction=desc"); !slices.Equal(got, reversed) {
			t.Errorf("%s desc: got %v, want %v", sort, got, reversed)
		}
	}
}

func TestUserListSearch(t *testing.T) {
	t.Parallel()
	e, _, token := pagingEnv(t)
	sector := e.Sector("Contabilidade")
	e.seedUser("João Prado", "João Prado", "joao@exemplo.com", db.UserRoleAgent, &sector.ID, true)
	e.seedUser("Lia Souza", "Liazinha", "lia.prado@exemplo.com", db.UserRoleAgent, &sector.ID, false)
	e.seedUser("Rui Costa", "Rui do Prádo", "rui@exemplo.com", db.UserRoleSupervisor, &sector.ID, true)
	e.seedUser("Teo 100%", "Teo", "teo@exemplo.com", db.UserRoleAgent, &sector.ID, true)

	for _, tc := range []struct {
		q    string
		want []string
	}{
		{"PRADO", []string{"João Prado", "Lia Souza", "Rui Costa"}},
		{"joao", []string{"João Prado"}},
		{"liazinha", []string{"Lia Souza"}},
		{"RUI@exemplo", []string{"Rui Costa"}},
		{"  prádo  ", []string{"João Prado", "Lia Souza", "Rui Costa"}},
		{"%", []string{"Teo 100%"}},
		{"_", nil},
		{"ninguém", nil},
	} {
		items, resp := userPage(e, token, "?q="+url.QueryEscape(tc.q))
		if got := field(items, "name"); !slices.Equal(got, tc.want) {
			t.Errorf("q=%q: got %v, want %v", tc.q, got, tc.want)
		}
		if resp.Body["total"] != float64(len(tc.want)) {
			t.Errorf("q=%q: total %v, want %d", tc.q, resp.Body["total"], len(tc.want))
		}
	}

	if got := userNames(e, token, "?q=prado&sort=status&direction=desc"); !slices.Equal(got, []string{"Lia Souza", "Rui Costa", "João Prado"}) {
		t.Errorf("search + status desc: %v", got)
	}
}

func TestUserListSearchSortAndPage(t *testing.T) {
	t.Parallel()
	e, _, token := pagingEnv(t)
	sector := e.Sector("Contabilidade")
	e.seedNumberedUsers("Busca", sector.ID, 30)
	e.seedNumberedUsers("Outro", sector.ID, 10)

	for _, tc := range []struct {
		query       string
		want        []string
		total, page float64
	}{
		{"?q=busca", numbered("Busca", 1, 10), 30, 1},
		{"?q=BUSCA&page=2", numbered("Busca", 11, 20), 30, 2},
		{"?q=busca&direction=desc&page=2", numbered("Busca", 20, 11), 30, 2},
		{"?q=busca&sort=sector&direction=desc&page=5", numbered("Busca", 10, 1), 30, 3},
		{"?q=outro&page=2", numbered("Outro", 1, 10), 10, 1},
		{"?q=nada&page=3", nil, 0, 1},
	} {
		items, resp := userPage(e, token, tc.query)
		if got := field(items, "name"); !slices.Equal(got, tc.want) {
			t.Errorf("users%s: got %v, want %v", tc.query, got, tc.want)
		}
		if resp.Body["total"] != tc.total || resp.Body["page"] != tc.page {
			t.Errorf("users%s: total %v page %v, want %v %v", tc.query, resp.Body["total"], resp.Body["page"], tc.total, tc.page)
		}
		if raw, ok := resp.Body["items"].([]any); !ok || raw == nil {
			t.Errorf("users%s: items must be a list, got %v", tc.query, resp.Body["items"])
		}
	}
}

func TestUserListIsAdminOnly(t *testing.T) {
	t.Parallel()
	e, _, token := pagingEnv(t)
	sector := e.Sector("Contabilidade")
	e.User("agente@exemplo.com", db.UserRoleAgent, &sector.ID)
	e.User("super@exemplo.com", db.UserRoleSupervisor, &sector.ID)
	for _, who := range []string{"agente@exemplo.com", "super@exemplo.com"} {
		resp := e.Do(http.MethodGet, "/api/users?q=a&sort=role", e.Login(who, testPassword), nil)
		if resp.Status != http.StatusForbidden {
			t.Errorf("%s: status %d, want 403", who, resp.Status)
		}
		if _, ok := resp.Body["items"]; ok {
			t.Errorf("%s: got items %v", who, resp.Body)
		}
		if _, ok := resp.Body["total"]; ok {
			t.Errorf("%s: got total %v", who, resp.Body)
		}
	}
	items, _ := userPage(e, token, "")
	if len(items) != 3 {
		t.Fatalf("items: %v", items)
	}
	for _, item := range items {
		for key := range item {
			if slices.Contains([]string{"passwordHash", "password_hash", "password", "PasswordHash"}, key) {
				t.Fatalf("list must not contain the password hash: %v", item)
			}
		}
	}
}

func TestUserListStatusOrdersByID(t *testing.T) {
	t.Parallel()
	e, _, token := pagingEnv(t)
	sector := e.Sector("Contabilidade")
	email := func(prefix string, n int) string { return fmt.Sprintf("%s%02d@exemplo.com", prefix, n) }
	for i := 25; i >= 1; i-- {
		e.seedUser(fmt.Sprintf("Ativo %02d", i), "", email("ativo", i), db.UserRoleAgent, &sector.ID, true)
	}
	for i := 25; i >= 1; i-- {
		e.seedUser(fmt.Sprintf("Inativo %02d", i), "", email("inativo", i), db.UserRoleAgent, &sector.ID, false)
	}
	var active, inactive []string
	for i := 25; i >= 1; i-- {
		active = append(active, email("ativo", i))
		inactive = append(inactive, email("inativo", i))
	}
	seeded := func(query string) []string {
		var out []string
		for page := 1; page <= 6; page++ {
			items, resp := userPage(e, token, fmt.Sprintf("%s&page=%d", query, page))
			if resp.Body["page"] != float64(page) {
				t.Fatalf("users%s&page=%d: page %v, want %d", query, page, resp.Body["page"], page)
			}
			for _, got := range field(items, "email") {
				if got != "admin@exemplo.com" {
					out = append(out, got)
				}
			}
		}
		return out
	}
	want := func(groups ...[]string) []string {
		var out []string
		for _, group := range groups {
			out = append(out, group...)
		}
		return out
	}
	reverse := func(in []string) []string {
		out := slices.Clone(in)
		slices.Reverse(out)
		return out
	}
	if got := seeded("?sort=status"); !slices.Equal(got, want(active, inactive)) {
		t.Errorf("status asc: got %v, want %v", got, want(active, inactive))
	}
	if got := seeded("?sort=status&direction=desc"); !slices.Equal(got, want(reverse(inactive), reverse(active))) {
		t.Errorf("status desc: got %v, want %v", got, want(reverse(inactive), reverse(active)))
	}
}
