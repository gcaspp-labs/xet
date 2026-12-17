package helpdesk_test

import (
	"fmt"
	"net/http"
	"net/url"
	"slices"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

const classificationsPath = "/api/classifications"

func classificationPath(id int64) string {
	return fmt.Sprintf("/api/classifications/%d", id)
}

func classificationActivePath(id int64) string {
	return fmt.Sprintf("/api/classifications/%d/active", id)
}

func activeClassificationsPath(sectorID int64) string {
	return fmt.Sprintf("/api/sectors/%d/active-classifications", sectorID)
}

func (e *testEnv) createClassification(sectorID int64, token, name, legacy string) map[string]any {
	e.T.Helper()
	body := map[string]any{"name": name, "legacyClassification": legacy}
	if sectorID != 0 {
		body["sectorId"] = sectorID
	}
	resp := e.Do(http.MethodPost, classificationsPath, token, body)
	if resp.Status != http.StatusCreated {
		e.T.Fatalf("create classification %q: status %d, body %v", name, resp.Status, resp.Body)
	}
	return resp.Body
}

func (e *testEnv) classificationNames(token, query string) []string {
	e.T.Helper()
	items, _ := e.DoPage(classificationsPath+query, token)
	return names(items)
}

func (e *testEnv) activeClassificationNames(sectorID int64, token string) []string {
	e.T.Helper()
	return names(e.DoList(http.MethodGet, activeClassificationsPath(sectorID), token))
}

func TestSupervisorManagesClassifications(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e, sector := c.e, c.sector.ID

	if got := e.classificationNames(c.supToken, ""); len(got) != 0 {
		t.Fatalf("the list starts empty: %v", got)
	}

	created := e.createClassification(0, c.supToken, "  Abertura do Exercício ", "  Abertura  ")
	abertura := int64(created["id"].(float64))
	if created["name"] != "Abertura do Exercício" || created["legacyClassification"] != "Abertura" ||
		created["active"] != true || created["sectorId"] != float64(sector) || created["sectorName"] != "Contabilidade" {
		t.Fatalf("created = %v", created)
	}

	for _, tc := range []struct {
		name, legacy string
		want         int
	}{
		{"  abertura do exercício ", "Outra", http.StatusConflict},
		{"   ", "Outra", http.StatusUnprocessableEntity},
		{"Nova", "   ", http.StatusUnprocessableEntity},
	} {
		resp := e.Do(http.MethodPost, classificationsPath, c.supToken,
			map[string]string{"name": tc.name, "legacyClassification": tc.legacy})
		if resp.Status != tc.want {
			t.Errorf("create %q/%q: status %d, want %d (%v)", tc.name, tc.legacy, resp.Status, tc.want, resp.Body)
		}
	}
	if resp := e.Do(http.MethodPost, classificationsPath, c.supToken, map[string]any{
		"name": "ABERTURA DO EXERCÍCIO", "legacyClassification": "Outra",
	}); resp.Status != http.StatusConflict {
		t.Errorf("duplicate with different case: status %d", resp.Status)
	}

	semDePara := e.createClassification(0, c.supToken, "Sem de-para", "")
	if semDePara["legacyClassification"] != nil || semDePara["active"] != true {
		t.Fatalf("empty legacy classification = %v", semDePara)
	}
	outraLetra := e.createClassification(0, c.supToken, "Abertura do Exercicio", "Exercicio")
	if outraLetra["name"] != "Abertura do Exercicio" {
		t.Fatalf("accent is not folded in uniqueness: %v", outraLetra)
	}

	resp := e.Do(http.MethodPut, classificationPath(abertura), c.supToken,
		map[string]string{"name": "  Abertura  ", "legacyClassification": "  ABERTURA  "})
	if resp.Status != http.StatusOK || resp.Body["name"] != "Abertura" || resp.Body["legacyClassification"] != "ABERTURA" {
		t.Fatalf("update: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.Do(http.MethodPut, classificationPath(abertura), c.supToken,
		map[string]string{"name": "Abertura", "legacyClassification": ""}); resp.Status != http.StatusOK {
		t.Fatalf("update clearing legacy: status %d, body %v", resp.Status, resp.Body)
	}

	if resp := e.Do(http.MethodPut, classificationPath(abertura), c.supToken,
		map[string]string{"name": "Abertura", "legacyClassification": "   "}); resp.Status != http.StatusUnprocessableEntity {
		t.Fatalf("blank legacy update: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.Do(http.MethodPut, classificationPath(abertura), c.supToken,
		map[string]string{"name": "ABERTURA DO EXERCICIO", "legacyClassification": ""}); resp.Status != http.StatusConflict {
		t.Fatalf("rename to taken name: status %d, body %v", resp.Status, resp.Body)
	}

	if resp := e.Do(http.MethodPut, classificationActivePath(abertura), c.supToken, map[string]any{"active": false}); resp.Status != http.StatusOK || resp.Body["active"] != false {
		t.Fatalf("deactivate: status %d, body %v", resp.Status, resp.Body)
	}
	if got := e.activeClassificationNames(sector, c.anaToken); slices.Contains(got, "Abertura") {
		t.Fatalf("deactivated classification is still on the active list: %v", got)
	}
	if resp := e.Do(http.MethodPut, classificationActivePath(abertura), c.supToken, map[string]any{"active": true}); resp.Status != http.StatusOK || resp.Body["active"] != true {
		t.Fatalf("reactivate: status %d, body %v", resp.Status, resp.Body)
	}
	if got := e.activeClassificationNames(sector, c.anaToken); !slices.Contains(got, "Abertura") {
		t.Fatalf("reactivated classification is not on the active list: %v", got)
	}

	if resp := e.Do(http.MethodDelete, classificationPath(abertura), c.supToken, nil); resp.Status != http.StatusNoContent {
		t.Fatalf("delete: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.Do(http.MethodDelete, classificationPath(abertura), c.supToken, nil); resp.Status != http.StatusNotFound {
		t.Fatalf("delete again: status %d, body %v", resp.Status, resp.Body)
	}

	actions, changes := e.AuditChanges("classification", abertura)
	want := []string{"classification_created", "classification_updated", "classification_updated",
		"classification_updated", "classification_updated", "classification_deleted"}
	if !slices.Equal(actions, want) {
		t.Fatalf("actions = %v, want %v", actions, want)
	}
	if changes[0]["name"]["to"] != "Abertura do Exercício" || changes[0]["legacy_classification"]["to"] != "Abertura" ||
		changes[0]["active"]["to"] != true {
		t.Fatalf("created changes = %v", changes[0])
	}
	if changes[1]["name"]["from"] != "Abertura do Exercício" || changes[1]["name"]["to"] != "Abertura" ||
		changes[1]["legacy_classification"]["to"] != "ABERTURA" {
		t.Fatalf("renamed changes = %v", changes[1])
	}
	if changes[2]["legacy_classification"]["from"] != "ABERTURA" || changes[2]["legacy_classification"]["to"] != nil {
		t.Fatalf("cleared legacy changes = %v", changes[2])
	}
	if changes[3]["active"]["from"] != true || changes[3]["active"]["to"] != false {
		t.Fatalf("deactivated changes = %v", changes[3])
	}
	if changes[5]["name"]["from"] != "Abertura" || changes[5]["name"]["to"] != nil || changes[5]["active"]["from"] != true {
		t.Fatalf("deleted changes = %v", changes[5])
	}
}

func TestClassificationScopeByProfile(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	rh := e.Sector("Compras")
	e.User("sup.rh@exemplo.com", db.UserRoleSupervisor, &rh.ID)
	supRH := e.Login("sup.rh@exemplo.com", testPassword)

	contabilidade := e.createClassification(0, c.supToken, "Abertura", "Abertura")
	cID := int64(contabilidade["id"].(float64))
	rhClass := e.createClassification(rh.ID, c.adminToken, "Férias", "Férias")
	rhID := int64(rhClass["id"].(float64))

	if got := e.classificationNames(c.supToken, ""); !slices.Equal(got, []string{"Abertura"}) {
		t.Fatalf("supervisor list = %v", got)
	}
	if resp := e.Do(http.MethodGet, classificationsPath+"?sectorId="+fmt.Sprint(rh.ID), c.supToken, nil); resp.Status != http.StatusForbidden {
		t.Fatalf("supervisor listing another sector: status %d", resp.Status)
	}
	if resp := e.Do(http.MethodPost, classificationsPath, c.supToken,
		map[string]any{"sectorId": rh.ID, "name": "Outra"}); resp.Status != http.StatusForbidden {
		t.Fatalf("supervisor creating in another sector: status %d", resp.Status)
	}
	for _, req := range []struct {
		method, path string
		body         any
	}{
		{http.MethodPut, classificationPath(rhID), map[string]string{"name": "Outra"}},
		{http.MethodPut, classificationActivePath(rhID), map[string]any{"active": false}},
		{http.MethodDelete, classificationPath(rhID), nil},
	} {
		if resp := e.Do(req.method, req.path, c.supToken, req.body); resp.Status != http.StatusForbidden {
			t.Errorf("supervisor %s %s: status %d, want 403", req.method, req.path, resp.Status)
		}
	}
	if got := e.classificationNames(supRH, ""); !slices.Equal(got, []string{"Férias"}) {
		t.Fatalf("RH supervisor list = %v", got)
	}
	if resp := e.Do(http.MethodPost, classificationsPath, c.supToken, map[string]string{"name": "Nova"}); resp.Status != http.StatusCreated ||
		resp.Body["sectorId"] != float64(c.sector.ID) {
		t.Fatalf("supervisor creates without sectorId in own sector: status %d, body %v", resp.Status, resp.Body)
	}

	if got := e.classificationNames(c.adminToken, ""); len(got) != 3 {
		t.Fatalf("admin list = %v", got)
	}
	if got := e.classificationNames(c.adminToken, "?sectorId="+fmt.Sprint(rh.ID)); !slices.Equal(got, []string{"Férias"}) {
		t.Fatalf("admin list filtered by sector = %v", got)
	}
	// O banco impede admin com setor (users_admin_without_sector, migração 00002):
	// todo admin tem sector_id nulo. Aqui se prova que o create sem sectorId é
	// recusado com 422 e que nenhuma classificação é gravada.
	before := e.Count("classifications")
	if resp := e.Do(http.MethodPost, classificationsPath, c.adminToken, map[string]any{"name": "Sem setor"}); resp.Status != http.StatusUnprocessableEntity {
		t.Fatalf("admin create without sectorId: status %d, body %v", resp.Status, resp.Body)
	}
	if got := e.Count("classifications"); got != before {
		t.Fatalf("admin create without sectorId saved a classification: %d, want %d", got, before)
	}
	if resp := e.Do(http.MethodPut, classificationPath(cID), c.adminToken, map[string]string{"name": "Abertura editada"}); resp.Status != http.StatusOK {
		t.Fatalf("admin edits any sector: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.Do(http.MethodPut, classificationActivePath(rhID), c.adminToken, map[string]any{"active": false}); resp.Status != http.StatusOK {
		t.Fatalf("admin deactivates any sector: status %d", resp.Status)
	}
	if got := e.activeClassificationNames(rh.ID, c.adminToken); len(got) != 0 {
		t.Fatalf("admin active list of RH = %v", got)
	}

	for _, req := range []struct {
		method, path string
		body         any
	}{
		{http.MethodGet, classificationsPath, nil},
		{http.MethodPost, classificationsPath, map[string]any{"sectorId": c.sector.ID, "name": "Pelo atendente"}},
		{http.MethodPut, classificationPath(cID), map[string]string{"name": "Pelo atendente"}},
		{http.MethodPut, classificationActivePath(cID), map[string]any{"active": false}},
		{http.MethodDelete, classificationPath(cID), nil},
	} {
		if resp := e.Do(req.method, req.path, c.anaToken, req.body); resp.Status != http.StatusForbidden {
			t.Errorf("agent %s %s: status %d, want 403", req.method, req.path, resp.Status)
		}
	}
	if got := e.activeClassificationNames(c.sector.ID, c.anaToken); !slices.Equal(got, []string{"Abertura editada", "Nova"}) {
		t.Fatalf("agent active list = %v", got)
	}
	if resp := e.Do(http.MethodGet, activeClassificationsPath(rh.ID), c.anaToken, nil); resp.Status != http.StatusForbidden {
		t.Fatalf("agent active list of another sector: status %d", resp.Status)
	}
	if resp := e.Do(http.MethodGet, activeClassificationsPath(rh.ID), supRH, nil); resp.Status != http.StatusOK {
		t.Fatalf("RH supervisor active list: status %d", resp.Status)
	}
	if resp := e.Do(http.MethodGet, classificationsPath, "", nil); resp.Status != http.StatusUnauthorized {
		t.Fatalf("no session: status %d", resp.Status)
	}
}

func TestClassificationInUseCannotBeDeleted(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e, sector := c.e, c.sector.ID
	class := e.createClassification(0, c.supToken, "Erros", "Erros")
	classID := int64(class["id"].(float64))

	rh := e.Sector("Compras")
	rhClass := e.createClassification(rh.ID, c.adminToken, "Férias", "Férias")
	rhID := int64(rhClass["id"].(float64))

	if _, err := e.Pool.Exec(t.Context(), "update tickets set classification_id = $1 where id = $2", rhID, c.ticket.ID); err == nil {
		t.Fatal("ticket of another sector accepted a classification from RH")
	}
	if _, err := e.Pool.Exec(t.Context(), "update tickets set classification_id = $1 where id = $2", classID, c.ticket.ID); err != nil {
		t.Fatalf("ticket of the sector accepting its classification: %v", err)
	}

	if resp := e.Do(http.MethodDelete, classificationPath(classID), c.supToken, nil); resp.Status != http.StatusConflict {
		t.Fatalf("delete used classification: status %d, body %v", resp.Status, resp.Body)
	}
	if got := e.Count("classifications"); got != 2 {
		t.Fatalf("classifications after refused delete = %d, want 2", got)
	}

	if resp := e.Do(http.MethodPut, classificationActivePath(classID), c.supToken, map[string]any{"active": false}); resp.Status != http.StatusOK {
		t.Fatalf("deactivate used classification: status %d, body %v", resp.Status, resp.Body)
	}
	if got := e.activeClassificationNames(sector, c.anaToken); len(got) != 0 {
		t.Fatalf("active list after deactivation = %v", got)
	}
	var linked *int64
	if err := e.Pool.QueryRow(t.Context(), "select classification_id from tickets where id = $1", c.ticket.ID).Scan(&linked); err != nil {
		t.Fatal(err)
	}
	if linked == nil || *linked != classID {
		t.Fatalf("deactivation changed the ticket link: %v", linked)
	}
	if resp := e.Do(http.MethodDelete, classificationPath(classID), c.supToken, nil); resp.Status != http.StatusConflict {
		t.Fatalf("delete deactivated but used classification: status %d", resp.Status)
	}

	actions, _ := e.AuditChanges("classification", classID)
	if slices.Contains(actions, "classification_deleted") {
		t.Fatalf("audit recorded deletion of a used classification: %v", actions)
	}

	if resp := e.Do(http.MethodDelete, classificationPath(rhID), c.adminToken, nil); resp.Status != http.StatusNoContent {
		t.Fatalf("delete unused classification: status %d, body %v", resp.Status, resp.Body)
	}
	actions, changes := e.AuditChanges("classification", rhID)
	if !slices.Equal(actions, []string{"classification_created", "classification_deleted"}) {
		t.Fatalf("unused classification actions = %v", actions)
	}
	if changes[1]["name"]["from"] != "Férias" || changes[1]["name"]["to"] != nil || changes[1]["sector_id"]["from"] != float64(rh.ID) {
		t.Fatalf("deleted audit changes = %v", changes[1])
	}
}

func TestClassificationInCorrectionHistoryCannotBeDeleted(t *testing.T) {
	t.Parallel()
	c := newCorrection(t)
	e := c.e
	class := e.createClassification(0, c.supToken, "Abertura", "Abertura")
	classID := int64(class["id"].(float64))

	body := c.data("Classificação registrada.")
	body["classificationId"] = classID
	if resp := e.correct(c.ticket.ID, c.anaToken, body); resp.Status != http.StatusOK {
		t.Fatalf("put classification: status %d, body %v", resp.Status, resp.Body)
	}
	body = c.data("Classificação removida.")
	body["classificationId"] = nil
	if resp := e.correct(c.ticket.ID, c.anaToken, body); resp.Status != http.StatusOK {
		t.Fatalf("clear classification: status %d, body %v", resp.Status, resp.Body)
	}
	var linked *int64
	if err := e.Pool.QueryRow(t.Context(), "select classification_id from tickets where id = $1", c.ticket.ID).Scan(&linked); err != nil {
		t.Fatal(err)
	}
	if linked != nil {
		t.Fatalf("ticket classification = %v, want nil", linked)
	}

	resp := e.Do(http.MethodDelete, classificationPath(classID), c.supToken, nil)
	if resp.Status != http.StatusConflict ||
		resp.Body["error"] != "Esta classificação aparece no histórico de correções de chamados. Desative-a em vez de apagar." {
		t.Fatalf("delete classification in correction history: status %d, body %v", resp.Status, resp.Body)
	}
	if got := e.classificationNames(c.supToken, ""); !slices.Contains(got, "Abertura") {
		t.Fatalf("classifications after refused delete = %v", got)
	}
	actions, _ := e.AuditChanges("classification", classID)
	if slices.Contains(actions, "classification_deleted") {
		t.Fatalf("audit recorded deletion of a classification in correction history: %v", actions)
	}

	if resp := e.Do(http.MethodPut, classificationActivePath(classID), c.supToken, map[string]any{"active": false}); resp.Status != http.StatusOK {
		t.Fatalf("deactivate classification in correction history: status %d, body %v", resp.Status, resp.Body)
	}
}

func TestClassificationListFiltersAndSort(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	rh := e.Sector("Compras")

	id := func(body map[string]any) int64 { return int64(body["id"].(float64)) }
	e.createClassification(0, c.supToken, "Abertura do Exercício", "Abertura")
	id(e.createClassification(0, c.supToken, "Dúvidas na execução", "Dúvidas"))
	id(e.createClassification(0, c.supToken, "Erros", ""))
	desativada := id(e.createClassification(0, c.supToken, "Solicitação de usuário", "Solicitação"))
	e.createClassification(rh.ID, c.adminToken, "Férias", "Férias")
	if resp := e.Do(http.MethodPut, classificationActivePath(desativada), c.supToken, map[string]any{"active": false}); resp.Status != http.StatusOK {
		t.Fatalf("deactivate: status %d", resp.Status)
	}

	for _, tc := range []struct {
		name, query string
		want        []string
	}{
		{"admin sees all sectors", "", []string{"Abertura do Exercício", "Dúvidas na execução", "Erros", "Férias", "Solicitação de usuário"}},
		{"supervisor sees own sector", "?x=1", []string{"Abertura do Exercício", "Dúvidas na execução", "Erros", "Solicitação de usuário"}},
		{"sector filter", "?sectorId=" + fmt.Sprint(rh.ID), []string{"Férias"}},
		{"general search on the name", "?q=" + url.QueryEscape("abertura"), []string{"Abertura do Exercício"}},
		{"general search on the legacy", "?q=" + url.QueryEscape("ferias"), []string{"Férias"}},
		{"name filter", "?name=" + url.QueryEscape("DUVIDAS"), []string{"Dúvidas na execução"}},
		{"legacy filter", "?legacyClassification=" + url.QueryEscape("solicit"), []string{"Solicitação de usuário"}},
		{"inactive filter", "?status=inactive", []string{"Solicitação de usuário"}},
		{"active filter", "?status=active", []string{"Abertura do Exercício", "Dúvidas na execução", "Erros", "Férias"}},
		{"status list", "?status=active,inactive", []string{"Abertura do Exercício", "Dúvidas na execução", "Erros", "Férias", "Solicitação de usuário"}},
		{"search combines with filter", "?q=a&status=active", []string{"Abertura do Exercício", "Dúvidas na execução", "Férias"}},
		{"sort name desc", "?sort=name&direction=desc", []string{"Solicitação de usuário", "Férias", "Erros", "Dúvidas na execução", "Abertura do Exercício"}},
		{"sort legacy asc", "?sort=legacy", []string{"Abertura do Exercício", "Dúvidas na execução", "Férias", "Solicitação de usuário", "Erros"}},
		{"sort legacy desc", "?sort=legacy&direction=desc", []string{"Solicitação de usuário", "Férias", "Dúvidas na execução", "Abertura do Exercício", "Erros"}},
		{"sort sector asc", "?sort=sector", []string{"Férias", "Abertura do Exercício", "Dúvidas na execução", "Erros", "Solicitação de usuário"}},
		{"sort sector desc", "?sort=sector&direction=desc", []string{"Solicitação de usuário", "Erros", "Dúvidas na execução", "Abertura do Exercício", "Férias"}},
	} {
		token := c.adminToken
		if tc.name == "supervisor sees own sector" {
			token = c.supToken
		}
		if got := e.classificationNames(token, tc.query); !slices.Equal(got, tc.want) {
			t.Errorf("%s: got %v, want %v", tc.name, got, tc.want)
		}
	}

	activeAsc := e.classificationNames(c.adminToken, "?sort=active")
	if !slices.Equal(activeAsc, []string{"Abertura do Exercício", "Dúvidas na execução", "Erros", "Férias", "Solicitação de usuário"}) {
		t.Errorf("sort active asc = %v", activeAsc)
	}
	activeDesc := e.classificationNames(c.adminToken, "?sort=active&direction=desc")
	if !slices.Equal(activeDesc, []string{"Solicitação de usuário", "Férias", "Erros", "Dúvidas na execução", "Abertura do Exercício"}) {
		t.Errorf("sort active desc = %v", activeDesc)
	}

	for _, query := range []string{"?status=desativada", "?sectorId=abc", "?sectorId=0", "?pageSize=15"} {
		resp := e.Do(http.MethodGet, classificationsPath+query, c.adminToken, nil)
		if resp.Status != http.StatusBadRequest {
			t.Errorf("query %s: status %d, want 400", query, resp.Status)
		}
	}
	if resp := e.Do(http.MethodGet, classificationsPath+"?sort=created", c.adminToken, nil); resp.Status != http.StatusOK {
		t.Errorf("unknown sort falls back to default: status %d", resp.Status)
	}
}

func TestClassificationListPages(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e, sector := c.e, c.sector.ID
	if _, err := e.Pool.Exec(t.Context(), `
		insert into classifications (sector_id, name)
		select $1, 'Classificação ' || lpad(n::text, 2, '0')
		from generate_series(1, 45) n`, sector); err != nil {
		e.T.Fatal(err)
	}

	want := func(from, to int) []string {
		return numberedNames("Classificação", from, to)
	}
	for _, tc := range []struct {
		query                 string
		want                  []string
		total, page, pageSize float64
	}{
		{"", want(1, 10), 45, 1, 10},
		{"?page=2", want(11, 20), 45, 2, 10},
		{"?page=9", want(41, 45), 45, 5, 10},
		{"?pageSize=20", want(1, 20), 45, 1, 20},
		{"?pageSize=50&page=1", want(1, 45), 45, 1, 50},
		{"?sort=name&direction=desc&page=5", want(5, 1), 45, 5, 10},
	} {
		items, resp := e.DoPage(classificationsPath+tc.query, c.supToken)
		if got := names(items); !slices.Equal(got, tc.want) {
			t.Errorf("classifications%s: got %v, want %v", tc.query, got, tc.want)
		}
		if resp.Body["total"] != tc.total || resp.Body["page"] != tc.page || resp.Body["pageSize"] != tc.pageSize {
			t.Errorf("classifications%s: total %v, page %v, page size %v; want %v, %v, %v",
				tc.query, resp.Body["total"], resp.Body["page"], resp.Body["pageSize"], tc.total, tc.page, tc.pageSize)
		}
	}
}
