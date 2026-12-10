package helpdesk_test

import (
	"fmt"
	"net/http"
	"testing"
	"time"

	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
)

func (e *testEnv) legacyLaunchBatchPreview(token, since string) response {
	e.T.Helper()
	return e.Do(http.MethodGet, "/api/legacy-launch/batch?since="+since, token, nil)
}

func (e *testEnv) legacyLaunchBatch(token, since string) response {
	e.T.Helper()
	return e.Do(http.MethodPost, "/api/legacy-launch/batch", token, map[string]any{"since": since})
}

func (e *testEnv) legacyLaunchStatus(token string) response {
	e.T.Helper()
	return e.Do(http.MethodGet, "/api/legacy-launch/status", token, nil)
}

func (e *testEnv) retryLegacyLaunch(ticketID int64, token string) response {
	e.T.Helper()
	return e.Do(http.MethodPost, fmt.Sprintf("/api/legacy-launch/%d/retry", ticketID), token, nil)
}

func batchSince(daysAgo int) string {
	loc, err := time.LoadLocation("America/Sao_Paulo")
	if err != nil {
		panic(err)
	}
	return time.Now().In(loc).AddDate(0, 0, -daysAgo).Format(time.DateOnly)
}

func countOf(t *testing.T, body map[string]any, key string) int64 {
	t.Helper()
	value, ok := body[key].(float64)
	if !ok {
		t.Fatalf("%s = %v, want a number", key, body[key])
	}
	return int64(value)
}

func TestLegacyLaunchBatchAndStatus(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	e.TicketService.SetLegacyRobot("http://127.0.0.1:1", "token")

	a, b, module, org := c.pendingAndClosed()
	if resp := e.mergeIntoPending(b.ID, c.anaToken, a.ID); resp.Status != http.StatusOK {
		t.Fatalf("merge: status %d, body %v", resp.Status, resp.Body)
	}

	edited := e.queuedTicket(c.sector.ID, "MSG-100", "5511977776666")
	e.assign(edited.ID, c.anaToken)
	if resp := e.Do(http.MethodPut, fmt.Sprintf("/api/contacts/%d", edited.ContactID), c.anaToken, map[string]any{
		"name": "João", "phone": "5511977776666", "organizationId": org, "sectorIds": []int64{c.sector.ID},
	}); resp.Status != http.StatusOK {
		t.Fatalf("register contact: status %d, body %v", resp.Status, resp.Body)
	}
	editedForm := map[string]any{
		"subject": "Contracheque", "resolution": "Enviada a segunda via.",
		"moduleIds": []int64{module}, "organizationId": org,
		"startedAt": time.Now().AddDate(0, 0, -61), "endedAt": time.Now().AddDate(0, 0, -60),
	}
	if resp := e.closeForm(edited.ID, c.anaToken, editedForm); resp.Status != http.StatusOK {
		t.Fatalf("close with edited end: status %d, body %v", resp.Status, resp.Body)
	}

	cancelled := e.queuedTicket(c.sector.ID, "MSG-101", "5511977775555")
	e.assign(cancelled.ID, c.anaToken)
	if resp := e.cancel(cancelled.ID, c.anaToken, "Golpe."); resp.Status != http.StatusOK {
		t.Fatalf("cancel: status %d, body %v", resp.Status, resp.Body)
	}
	rh := *e.userSector("rh@exemplo.com")
	e.connectSector(rh)
	transferred := e.queuedTicket(c.sector.ID, "MSG-102", "5511977774444")
	e.assign(transferred.ID, c.anaToken)
	if resp := e.sectorTransfer(transferred.ID, c.anaToken, map[string]any{"sectorId": rh}); resp.Status != http.StatusOK {
		t.Fatalf("sector transfer: status %d, body %v", resp.Status, resp.Body)
	}

	carla := e.Contact(c.anaToken, "Carla Souza", "5513977773333", org, c.sector.ID)
	phone := e.registerPhone(c.sector.ID, c.anaToken, map[string]any{
		"contactId": carla, "organizationId": org, "moduleIds": []int64{module},
		"subject": "Contracheque", "resolution": "Orientado por telefone.",
		"startedAt": time.Now().Add(-40 * time.Minute), "endedAt": time.Now().Add(-25 * time.Minute),
		"clientRequestId": requestA,
	})
	if phone.Status != http.StatusCreated {
		t.Fatalf("phone registration: status %d, body %v", phone.Status, phone.Body)
	}
	phoneTicketID := id(phone.Body)

	deise := e.Contact(c.anaToken, "Deise Lima", "5513977772222", org, c.sector.ID)
	oldPhone := e.registerPhone(c.sector.ID, c.anaToken, map[string]any{
		"contactId": deise, "organizationId": org, "moduleIds": []int64{module},
		"subject": "Contracheque", "resolution": "Orientado por telefone.",
		"startedAt": time.Now().Add(-40 * time.Minute), "endedAt": time.Now().Add(-25 * time.Minute),
		"clientRequestId": requestB,
	})
	if oldPhone.Status != http.StatusCreated {
		t.Fatalf("old phone registration: status %d, body %v", oldPhone.Status, oldPhone.Body)
	}
	oldPhoneTicketID := id(oldPhone.Body)
	if _, err := e.Pool.Exec(t.Context(), "update tickets set closed_at = now() - interval '10 days' where id = $1", oldPhoneTicketID); err != nil {
		t.Fatal(err)
	}

	got := e.legacyLaunchBatchPreview(c.adminToken, batchSince(1))
	if got.Status != http.StatusOK {
		t.Fatalf("preview: status %d, body %v", got.Status, got.Body)
	}
	if got.Body["since"] != batchSince(1) {
		t.Fatalf("preview since = %v, want %s", got.Body["since"], batchSince(1))
	}
	if n := countOf(t, got.Body, "count"); n != 3 {
		t.Fatalf("preview count = %d, want 3", n)
	}
	if n := countOf(t, e.legacyLaunchBatchPreview(c.adminToken, batchSince(20)).Body, "count"); n != 4 {
		t.Fatalf("preview count of the older batch = %d, want 4", n)
	}
	if n := countOf(t, e.legacyLaunchBatchPreview(c.adminToken, batchSince(-1)).Body, "count"); n != 0 {
		t.Fatalf("preview count of tomorrow = %d, want 0", n)
	}

	for name, token := range map[string]string{"attendant": c.anaToken, "supervisor": c.supToken} {
		for route, resp := range map[string]response{
			"preview": e.legacyLaunchBatchPreview(token, batchSince(1)),
			"status":  e.legacyLaunchStatus(token),
		} {
			if resp.Status != http.StatusOK {
				t.Fatalf("%s %s: status %d, want 200, body %v", name, route, resp.Status, resp.Body)
			}
		}
		if resp := e.legacyLaunchSettings(token); resp.Status != http.StatusForbidden {
			t.Fatalf("%s settings: status %d, want 403", name, resp.Status)
		}
	}

	created := e.legacyLaunchBatch(c.adminToken, batchSince(1))
	if created.Status != http.StatusOK || countOf(t, created.Body, "created") != 3 {
		t.Fatalf("batch: status %d, body %v", created.Status, created.Body)
	}
	for _, ticketID := range []int64{a.ID, edited.ID, phoneTicketID} {
		launch, ok := e.legacyLaunch(ticketID)
		if !ok || launch.Status != db.LegacyLaunchStatusPending || launch.NextAttemptAt == nil {
			t.Fatalf("launch of %d = %+v, want pending", ticketID, launch)
		}
	}
	for _, ticketID := range []int64{b.ID, cancelled.ID, transferred.ID, oldPhoneTicketID} {
		if n := e.legacyLaunchCount(ticketID); n != 0 {
			t.Fatalf("launch of %d = %d, want none", ticketID, n)
		}
	}
	if again := e.legacyLaunchBatch(c.adminToken, batchSince(1)); again.Status != http.StatusOK || countOf(t, again.Body, "created") != 0 {
		t.Fatalf("repeated batch: status %d, body %v", again.Status, again.Body)
	}
	if n := countOf(t, e.legacyLaunchBatchPreview(c.adminToken, batchSince(1)).Body, "count"); n != 0 {
		t.Fatalf("preview after the batch = %d, want 0", n)
	}

	status := e.legacyLaunchStatus(c.adminToken)
	if status.Status != http.StatusOK {
		t.Fatalf("status: status %d, body %v", status.Status, status.Body)
	}
	if n := countOf(t, status.Body, "pending"); n != 3 {
		t.Fatalf("pending = %d, want 3", n)
	}
	if n := countOf(t, status.Body, "launched"); n != 0 {
		t.Fatalf("launched = %d, want 0", n)
	}
	if n := countOf(t, status.Body, "failed"); n != 0 {
		t.Fatalf("failed = %d, want 0", n)
	}
	if n := countOf(t, status.Body, "waitingRetry"); n != 0 {
		t.Fatalf("waitingRetry = %d, want 0", n)
	}
	if errors, ok := status.Body["errors"].([]any); !ok || len(errors) != 0 {
		t.Fatalf("errors = %v, want empty", status.Body["errors"])
	}
	if status.Body["paused"] != nil {
		t.Fatalf("paused = %v, want null", status.Body["paused"])
	}

	e.setLegacyOrganization(org, "CLI-1")
	e.setLegacySector(c.sector.ID, "SOCIAL")
	e.setLegacyUser(c.ana.ID, "ANA")
	system := "SIS-FOLHA"
	e.setModuleLegacy(module, c.sector.ID, &system, nil)

	_, reservation := e.robotNext(t)
	if e.robotResult(t, map[string]any{
		"claimId": reservation["claimId"], "outcome": "launched", "legacyNumber": "9001",
	}) != http.StatusNoContent {
		t.Fatal("the robot could not report the launch")
	}
	_, reservation = e.robotNext(t)
	if e.robotResult(t, map[string]any{
		"claimId": reservation["claimId"], "outcome": "failed", "errorKind": "unavailable", "errorReason": "Legado fora do ar.",
	}) != http.StatusNoContent {
		t.Fatal("the robot could not report the passing error")
	}
	_, reservation = e.robotNext(t)
	if e.robotResult(t, map[string]any{
		"claimId": reservation["claimId"], "outcome": "failed", "errorKind": "login_refused", "errorReason": "Senha expirada.",
	}) != http.StatusNoContent {
		t.Fatal("the robot could not report the fixed error")
	}

	status = e.legacyLaunchStatus(c.adminToken)
	if n := countOf(t, status.Body, "launched"); n != 1 {
		t.Fatalf("launched = %d, want 1", n)
	}
	if n := countOf(t, status.Body, "pending"); n != 0 {
		t.Fatalf("pending = %d, want 0", n)
	}
	if n := countOf(t, status.Body, "failed"); n != 1 {
		t.Fatalf("failed = %d, want 1", n)
	}
	if n := countOf(t, status.Body, "waitingRetry"); n != 1 {
		t.Fatalf("waitingRetry = %d, want 1", n)
	}
	if n := countOf(t, status.Body, "waitingRetryAttempt"); n != 1 {
		t.Fatalf("waitingRetryAttempt = %d, want 1", n)
	}
	errors, ok := status.Body["errors"].([]any)
	if !ok || len(errors) != 2 {
		t.Fatalf("errors = %v, want the two failed launches", status.Body["errors"])
	}
	byKind := map[string]map[string]any{}
	for _, item := range errors {
		row := item.(map[string]any)
		if row["protocol"] == "" || row["contact"] == "" || row["reason"] == "" || row["ticketId"] == nil {
			t.Fatalf("error item without the screen data: %v", row)
		}
		var closedBy string
		if err := e.Pool.QueryRow(t.Context(), `
			select u.name from tickets t join users u on u.id = t.closed_by_id where t.id = $1`,
			int64(row["ticketId"].(float64))).Scan(&closedBy); err != nil {
			t.Fatal(err)
		}
		if row["closedBy"] != closedBy {
			t.Fatalf("closedBy = %v, want the name of who closed the ticket (%s)", row["closedBy"], closedBy)
		}
		if row["organization"] != "Prefeitura de Campinas" {
			t.Fatalf("organization = %v, want the contact's organization", row["organization"])
		}
		if row["maxAttempts"] != float64(5) {
			t.Fatalf("maxAttempts = %v, want 5", row["maxAttempts"])
		}
		if row["attempts"] != float64(1) {
			t.Fatalf("attempts = %v, want 1", row["attempts"])
		}
		kind, ok := row["kind"].(string)
		if !ok || kind == "" {
			t.Fatalf("error item without the kind: %v", row)
		}
		byKind[kind] = row
	}
	if byKind["login_refused"]["reason"] != "Senha expirada." || byKind["unavailable"]["reason"] != "Legado fora do ar." {
		t.Fatalf("errors by kind = %v", byKind)
	}
	total := countOf(t, status.Body, "launched") + countOf(t, status.Body, "failed") +
		countOf(t, status.Body, "pending") + countOf(t, status.Body, "waitingRetry")
	if total != 3 {
		t.Fatalf("the groups add up to %d launches, want 3", total)
	}
}

func TestLegacyLaunchWaitingRetryAttempt(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	second := c.anotherClosedTicket(t, "MSG-620", "5511912340620")
	if err := helpdesk.EnqueueLegacyLaunch(t.Context(), c.e.Q, c.ticket.ID); err != nil {
		t.Fatal(err)
	}

	failPassing := func(ticketID int64, attempts int32) {
		t.Helper()
		if _, err := c.e.Pool.Exec(t.Context(), `
			update legacy_launches
			set status = 'failed', error_kind = 'unavailable',
				error_reason = 'Legado fora do ar.', attempts = $2,
				next_attempt_at = case when $2 >= 5 then null else now() + interval '1 minute' end
			where ticket_id = $1`, ticketID, attempts); err != nil {
			t.Fatal(err)
		}
	}
	failPassing(c.ticket.ID, 5)
	failPassing(second.ID, 2)

	status := c.e.legacyLaunchStatus(c.adminToken)
	if n := countOf(t, status.Body, "waitingRetry"); n != 1 {
		t.Fatalf("waitingRetry = %d, want 1", n)
	}
	if n := countOf(t, status.Body, "failed"); n != 1 {
		t.Fatalf("failed = %d, want 1", n)
	}
	if n := countOf(t, status.Body, "waitingRetryAttempt"); n != 2 {
		t.Fatalf("waitingRetryAttempt = %d, want 2 (the 5th waits for Tentar de novo)", n)
	}
}

func TestLegacyLaunchRetry(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	e := c.e
	c.configureLegacyMappings()
	if err := helpdesk.EnqueueLegacyLaunch(t.Context(), e.Q, c.ticket.ID); err != nil {
		t.Fatal(err)
	}

	_, reservation := e.robotNext(t)
	if e.robotResult(t, map[string]any{
		"claimId": reservation["claimId"], "outcome": "failed", "errorKind": "field_refused", "errorReason": "Campo recusado.",
	}) != http.StatusNoContent {
		t.Fatal("the robot could not report the error")
	}
	if status := e.legacyLaunchStatus(c.adminToken); countOf(t, status.Body, "failed") != 1 {
		t.Fatalf("failed = %v, want 1", status.Body)
	}

	if resp := e.retryLegacyLaunch(c.ticket.ID, c.adminToken); resp.Status != http.StatusNoContent {
		t.Fatalf("retry: status %d, body %v", resp.Status, resp.Body)
	}
	launch, ok := e.legacyLaunch(c.ticket.ID)
	if !ok || launch.Status != db.LegacyLaunchStatusPending || launch.Attempts != 0 ||
		launch.ErrorKind.Valid || launch.ErrorReason != nil || launch.NextAttemptAt == nil {
		t.Fatalf("retried launch = %+v, want pending without error", launch)
	}
	if resp := e.retryLegacyLaunch(c.ticket.ID, c.adminToken); resp.Status != http.StatusConflict {
		t.Fatalf("retry of a pending launch: status %d, want 409", resp.Status)
	}

	withoutLaunch := e.queuedTicket(c.sector.ID, "MSG-404", "5511900000404")
	for _, ticketID := range []int64{withoutLaunch.ID, 999999999} {
		resp := e.retryLegacyLaunch(ticketID, c.adminToken)
		if resp.Status != http.StatusNotFound || resp.Body["error"] != "Lançamento não encontrado." {
			t.Fatalf("retry of %d: status %d, body %v", ticketID, resp.Status, resp.Body)
		}
	}

	if _, err := e.Pool.Exec(t.Context(), `
		update legacy_launch_settings
		set paused_at = now(), paused_reason = 'Legado fora do ar.'
		where id = 1`); err != nil {
		t.Fatal(err)
	}
	if status, _ := e.robotNext(t); status != http.StatusNoContent {
		t.Fatalf("next while paused: status %d, want 204", status)
	}
	resp := e.retryLegacyLaunch(c.ticket.ID, c.adminToken)
	if resp.Status != http.StatusConflict {
		t.Fatalf("retry of a paused queue: status %d, want 409", resp.Status)
	}
	if resp.Body["error"] != "O lançamento está pausado por falhas seguidas. Retome em Configurações › Sistema legado." {
		t.Fatalf("paused message = %v", resp.Body["error"])
	}

	status := e.legacyLaunchStatus(c.adminToken)
	paused, ok := status.Body["paused"].(map[string]any)
	if !ok || paused["reason"] != "Legado fora do ar." || paused["at"] == nil {
		t.Fatalf("paused = %v", status.Body["paused"])
	}
}

func TestLegacyLaunchBatchSinceValidation(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	e := c.e
	for name, tt := range map[string]struct{ since, message string }{
		"sem data":         {"", "Informe a data inicial."},
		"formato inválido": {"03/12/2026", "Data inicial inválida."},
	} {
		if resp := e.legacyLaunchBatchPreview(c.adminToken, tt.since); resp.Status != http.StatusBadRequest || resp.Body["error"] != tt.message {
			t.Fatalf("preview %s: status %d, body %v", name, resp.Status, resp.Body)
		}
		if resp := e.legacyLaunchBatch(c.adminToken, tt.since); resp.Status != http.StatusBadRequest || resp.Body["error"] != tt.message {
			t.Fatalf("envio %s: status %d, body %v", name, resp.Status, resp.Body)
		}
	}
}

func TestLegacyLaunchStatusMappingErrorShowsKind(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	if err := helpdesk.EnqueueLegacyLaunch(t.Context(), c.e.Q, c.ticket.ID); err != nil {
		t.Fatal(err)
	}
	if status, body := c.e.robotNext(t); status != http.StatusNoContent {
		t.Fatalf("next with a missing mapping: status %d, body %v", status, body)
	}

	status := c.e.legacyLaunchStatus(c.adminToken)
	if n := countOf(t, status.Body, "failed"); n != 1 {
		t.Fatalf("failed = %d, want 1", n)
	}
	if n := countOf(t, status.Body, "waitingRetry"); n != 0 {
		t.Fatalf("waitingRetry = %d, want 0", n)
	}
	errors, ok := status.Body["errors"].([]any)
	if !ok || len(errors) != 1 {
		t.Fatalf("errors = %v, want one failed launch", status.Body["errors"])
	}
	row := errors[0].(map[string]any)
	if row["kind"] != "mapping_missing" {
		t.Fatalf("kind = %v, want mapping_missing", row["kind"])
	}
	if row["attempts"] != float64(1) || row["maxAttempts"] != float64(5) {
		t.Fatalf("attempts = %v of %v, want 1 of 5", row["attempts"], row["maxAttempts"])
	}
	if row["organization"] != "Prefeitura de Campinas" || row["contact"] == "" || row["protocol"] == "" {
		t.Fatalf("error row without the screen data: %v", row)
	}
	if row["reason"] != "Usuário não encontrado no legado: atendente ana@exemplo.com" {
		t.Fatalf("reason = %v", row["reason"])
	}
}
