package helpdesk_test

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
	"github.com/gcaspp-labs/xet/backend/internal/testapi"
)

func robotPost(t *testing.T, baseURL, path, token string, body any) (int, map[string]any) {
	t.Helper()
	var reader io.Reader
	if body != nil {
		raw, err := json.Marshal(body)
		if err != nil {
			t.Fatal(err)
		}
		reader = strings.NewReader(string(raw))
	}
	req, err := http.NewRequestWithContext(t.Context(), http.MethodPost, baseURL+path, reader)
	if err != nil {
		t.Fatal(err)
	}
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	out := map[string]any{}
	raw, _ := io.ReadAll(resp.Body)
	if len(raw) > 0 {
		_ = json.Unmarshal(raw, &out)
	}
	return resp.StatusCode, out
}

func (e *testEnv) robotNext(t *testing.T) (int, map[string]any) {
	t.Helper()
	return robotPost(t, e.URL, "/internal/legacy/next", testapi.LegacyRobotToken, nil)
}

func (e *testEnv) robotResult(t *testing.T, body any) int {
	t.Helper()
	status, _ := robotPost(t, e.URL, "/internal/legacy/results", testapi.LegacyRobotToken, body)
	return status
}

func queuedLegacyLaunch(t *testing.T) legacyLaunchSetup {
	t.Helper()
	c := newLegacyLaunchSetup(t)
	c.configureLegacyMappings()
	if err := helpdesk.EnqueueLegacyLaunch(t.Context(), c.e.Q, c.ticket.ID); err != nil {
		t.Fatal(err)
	}
	return c
}

func (c legacyLaunchSetup) anotherClosedTicket(t *testing.T, msgID, phone string, extra ...map[string]any) ticketRow {
	t.Helper()
	e := c.e
	org := e.Organization(c.supToken, "Prefeitura de Santos "+phone, "")
	e.setLegacyOrganization(org, "CLI-2")
	tk := e.queuedTicket(c.sector.ID, msgID, phone)
	if resp := e.assign(tk.ID, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("assign %s: status %d, body %v", msgID, resp.Status, resp.Body)
	}
	if resp := e.Do(http.MethodPut, fmt.Sprintf("/api/contacts/%d", tk.ContactID), c.anaToken, map[string]any{
		"name": "João", "phone": phone, "organizationId": org, "sectorIds": []int64{c.sector.ID},
	}); resp.Status != http.StatusOK {
		t.Fatalf("register contact %s: status %d, body %v", msgID, resp.Status, resp.Body)
	}
	form := c.form(org)
	for _, fields := range extra {
		for k, v := range fields {
			form[k] = v
		}
	}
	if resp := e.closeForm(tk.ID, c.anaToken, form); resp.Status != http.StatusOK {
		t.Fatalf("close %s: status %d, body %v", msgID, resp.Status, resp.Body)
	}
	if err := helpdesk.EnqueueLegacyLaunch(t.Context(), e.Q, tk.ID); err != nil {
		t.Fatal(err)
	}
	return tk
}

func (e *testEnv) makeLegacyLaunchDue(ticketID int64) {
	e.T.Helper()
	if _, err := e.Pool.Exec(e.T.Context(),
		"update legacy_launches set next_attempt_at = now() - interval '1 second' where ticket_id = $1", ticketID); err != nil {
		e.T.Fatal(err)
	}
}

func (e *testEnv) resumeLegacyLaunchQueue() {
	e.T.Helper()
	if _, err := e.Pool.Exec(e.T.Context(), `
		update legacy_launch_settings
		set consecutive_failures = 0, auto_resume_count = 0, paused_at = null, paused_reason = null, resume_at = null
		where id = 1`); err != nil {
		e.T.Fatal(err)
	}
}

func assertNextAttempt(t *testing.T, launch db.LegacyLaunch, want time.Duration) {
	t.Helper()
	if want == 0 {
		if launch.NextAttemptAt != nil {
			t.Fatalf("next attempt = %v, want none", launch.NextAttemptAt)
		}
		return
	}
	if launch.NextAttemptAt == nil {
		t.Fatalf("next attempt = none, want in %s", want)
	}
	got := time.Until(*launch.NextAttemptAt)
	if got < want-15*time.Second || got > want+15*time.Second {
		t.Fatalf("next attempt in %s, want in %s", got, want)
	}
}

func TestLegacyInternalAPIAuth(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)

	if status, _ := robotPost(t, c.e.URL, "/internal/legacy/next", "", nil); status != http.StatusUnauthorized {
		t.Fatalf("without header: status %d, want 401", status)
	}
	req, err := http.NewRequestWithContext(t.Context(), http.MethodPost, c.e.URL+"/internal/legacy/next", nil)
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Authorization", "Bearer errado")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	_ = resp.Body.Close()
	if resp.StatusCode != http.StatusUnauthorized {
		t.Fatalf("wrong token: status %d, want 401", resp.StatusCode)
	}

	srv := httptest.NewServer(c.e.RouterWithoutLegacyRobot())
	t.Cleanup(srv.Close)
	status, _ := robotPost(t, srv.URL, "/internal/legacy/next", testapi.LegacyRobotToken, nil)
	if status != http.StatusNotFound {
		t.Fatalf("without LEGACY_ROBOT_TOKEN: status %d, want 404", status)
	}
}

func TestLegacyInternalAPINext(t *testing.T) {
	t.Parallel()

	t.Run("nothing to do", func(t *testing.T) {
		t.Parallel()
		c := newLegacyLaunchSetup(t)
		if status, _ := c.e.robotNext(t); status != http.StatusNoContent {
			t.Fatalf("status %d, want 204", status)
		}
	})

	t.Run("returns the neutral launch with the claim", func(t *testing.T) {
		t.Parallel()
		c := queuedLegacyLaunch(t)
		status, body := c.e.robotNext(t)
		if status != http.StatusOK {
			t.Fatalf("status %d, want 200", status)
		}
		if claimID, _ := body["claimId"].(string); claimID == "" {
			t.Fatalf("claimId = %v", body["claimId"])
		}
		if body["protocol"] != c.ticket.Protocol {
			t.Fatalf("protocol = %v, want %s", body["protocol"], c.ticket.Protocol)
		}
		if body["clientCode"] != "CLI-1" || body["sector"] != "SOCIAL" || body["user"] != "ANA" {
			t.Fatalf("de-para = %v", body)
		}
		system := fmt.Sprintf("SIS-%d", c.modules[0])
		if body["system"] != system {
			t.Fatalf("system = %v, want %s", body["system"], system)
		}
		if body["contactName"] != "Maria" {
			t.Fatalf("contactName = %v", body["contactName"])
		}
		request, _ := body["request"].(string)
		for _, want := range []string{"Contracheque", "Protocolo: " + c.ticket.Protocol} {
			if !strings.Contains(request, want) {
				t.Fatalf("request %q does not contain %q", request, want)
			}
		}
		if strings.Contains(request, "Outros módulos") {
			t.Fatalf("request %q brought the other modules line", request)
		}
		if body["solution"] != "Enviada a segunda via." {
			t.Fatalf("solution = %v", body["solution"])
		}
		if got, ok := body["classification"]; !ok || got != "" {
			t.Fatalf("classification = %v (present %v), want empty", got, ok)
		}
		if status, _ := c.e.robotNext(t); status != http.StatusNoContent {
			t.Fatalf("second next: status %d, want 204", status)
		}
	})

	t.Run("two robots never get the same launch", func(t *testing.T) {
		t.Parallel()
		c := queuedLegacyLaunch(t)
		type answer struct {
			status int
			claim  string
			err    error
		}
		answers := make(chan answer, 2)
		var wg sync.WaitGroup
		for range 2 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				req, err := http.NewRequestWithContext(t.Context(), http.MethodPost, c.e.URL+"/internal/legacy/next", nil)
				if err != nil {
					answers <- answer{err: err}
					return
				}
				req.Header.Set("Authorization", "Bearer "+testapi.LegacyRobotToken)
				resp, err := http.DefaultClient.Do(req)
				if err != nil {
					answers <- answer{err: err}
					return
				}
				defer resp.Body.Close()
				out := map[string]any{}
				raw, _ := io.ReadAll(resp.Body)
				if len(raw) > 0 {
					_ = json.Unmarshal(raw, &out)
				}
				claim, _ := out["claimId"].(string)
				answers <- answer{status: resp.StatusCode, claim: claim}
			}()
		}
		wg.Wait()
		close(answers)
		var got int
		var claim string
		for a := range answers {
			if a.err != nil {
				t.Fatal(a.err)
			}
			if a.status == http.StatusOK {
				got++
				claim = a.claim
			} else if a.status != http.StatusNoContent {
				t.Fatalf("status %d, want 200 or 204", a.status)
			}
		}
		if got != 1 || claim == "" {
			t.Fatalf("reservations = %d, claim %q; want exactly one", got, claim)
		}
	})
}

func TestLegacyInternalAPIMissingMappingDoesNotReachTheRobot(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	c.e.setLegacySector(c.sector.ID, "SOCIAL")
	c.e.setLegacyUser(c.ana.ID, "ANA")
	for _, moduleID := range c.modules {
		system := fmt.Sprintf("SIS-%d", moduleID)
		c.e.setModuleLegacy(moduleID, c.sector.ID, &system, nil)
	}
	if err := helpdesk.EnqueueLegacyLaunch(t.Context(), c.e.Q, c.ticket.ID); err != nil {
		t.Fatal(err)
	}
	second := c.anotherClosedTicket(t, "MSG-2", "5511977776666")

	status, body := c.e.robotNext(t)
	if status != http.StatusOK {
		t.Fatalf("status %d, want 200 for the following launch", status)
	}
	if body["protocol"] != second.Protocol {
		t.Fatalf("delivered %v, want the second ticket %s", body["protocol"], second.Protocol)
	}

	first, ok := c.e.legacyLaunch(c.ticket.ID)
	if !ok {
		t.Fatal("first launch not found")
	}
	if first.Status != db.LegacyLaunchStatusFailed {
		t.Fatalf("first status = %s, want failed", first.Status)
	}
	if !first.ErrorKind.Valid || first.ErrorKind.LegacyLaunchError != db.LegacyLaunchErrorMappingMissing {
		t.Fatalf("first error kind = %v, want mapping_missing", first.ErrorKind)
	}
	wantReason := "Órgão sem Código no legado: Prefeitura de Campinas"
	if first.ErrorReason == nil || *first.ErrorReason != wantReason {
		t.Fatalf("first reason = %v, want %q", first.ErrorReason, wantReason)
	}
	if first.NextAttemptAt != nil {
		t.Fatalf("first next attempt = %v, want none", first.NextAttemptAt)
	}
	if first.ClaimID.Valid || first.ClaimedAt != nil {
		t.Fatalf("first claim was not released: %v/%v", first.ClaimID, first.ClaimedAt)
	}
}

func TestLegacyInternalAPIClassification(t *testing.T) {
	t.Parallel()

	t.Run("delivers the current mapping and uses an edited mapping", func(t *testing.T) {
		t.Parallel()
		c, classID := newLegacyLaunchSetupWithClassification(t, "Abertura do Exercício", "Abertura")
		c.configureLegacyMappings()
		if err := helpdesk.EnqueueLegacyLaunch(t.Context(), c.e.Q, c.ticket.ID); err != nil {
			t.Fatal(err)
		}
		status, body := c.e.robotNext(t)
		if status != http.StatusOK {
			t.Fatalf("status %d, want 200", status)
		}
		if body["classification"] != "Abertura" {
			t.Fatalf("classification = %v, want Abertura", body["classification"])
		}

		second := c.anotherClosedTicket(t, "MSG-3", "5511977775555", map[string]any{"classificationId": classID})
		if err := helpdesk.EnqueueLegacyLaunch(t.Context(), c.e.Q, second.ID); err != nil {
			t.Fatal(err)
		}
		resp := c.e.Do(http.MethodPut, classificationPath(classID), c.supToken,
			map[string]string{"name": "Abertura do Exercício", "legacyClassification": "Abertura editada"})
		if resp.Status != http.StatusOK {
			t.Fatalf("update classification: status %d, body %v", resp.Status, resp.Body)
		}
		status, body = c.e.robotNext(t)
		if status != http.StatusOK {
			t.Fatalf("status %d, want 200", status)
		}
		if body["protocol"] != second.Protocol {
			t.Fatalf("delivered %v, want %s", body["protocol"], second.Protocol)
		}
		if body["classification"] != "Abertura editada" {
			t.Fatalf("classified with edited mapping = %v, want Abertura editada", body["classification"])
		}
	})

	t.Run("classification without mapping does not reach the robot and retry after fixing sends it", func(t *testing.T) {
		t.Parallel()
		c, classID := newLegacyLaunchSetupWithClassification(t, "Sem de-para", "")
		c.configureLegacyMappings()
		if err := helpdesk.EnqueueLegacyLaunch(t.Context(), c.e.Q, c.ticket.ID); err != nil {
			t.Fatal(err)
		}
		if status, body := c.e.robotNext(t); status != http.StatusNoContent {
			t.Fatalf("next with a classification without mapping: status %d, body %v", status, body)
		}
		launch, ok := c.e.legacyLaunch(c.ticket.ID)
		if !ok {
			t.Fatal("launch disappeared")
		}
		c.e.assertMappingMissing(t, launch, "Classificação sem Classificação no legado: Sem de-para")

		resp := c.e.Do(http.MethodPut, classificationPath(classID), c.supToken,
			map[string]string{"name": "Sem de-para", "legacyClassification": "Corrigida"})
		if resp.Status != http.StatusOK {
			t.Fatalf("update classification: status %d, body %v", resp.Status, resp.Body)
		}
		if resp := c.e.retryLegacyLaunch(c.ticket.ID, c.supToken); resp.Status != http.StatusNoContent {
			t.Fatalf("retry: status %d, body %v", resp.Status, resp.Body)
		}
		status, body := c.e.robotNext(t)
		if status != http.StatusOK {
			t.Fatalf("next after fixing the mapping: status %d, body %v", status, body)
		}
		if body["classification"] != "Corrigida" {
			t.Fatalf("classification after retry = %v, want Corrigida", body["classification"])
		}
	})
}

func TestLegacyInternalAPIResults(t *testing.T) {
	t.Parallel()

	t.Run("launched records the number and zeros the followed failures", func(t *testing.T) {
		t.Parallel()
		c := queuedLegacyLaunch(t)
		if _, err := c.e.Pool.Exec(t.Context(), "update legacy_launch_settings set consecutive_failures = 3 where id = 1"); err != nil {
			t.Fatal(err)
		}
		_, body := c.e.robotNext(t)
		claimID, _ := body["claimId"].(string)

		if status := c.e.robotResult(t, map[string]any{"claimId": claimID, "outcome": "launched", "legacyNumber": "12345"}); status != http.StatusNoContent {
			t.Fatalf("status %d, want 204", status)
		}
		launch, _ := c.e.legacyLaunch(c.ticket.ID)
		if launch.Status != db.LegacyLaunchStatusLaunched {
			t.Fatalf("status = %s, want launched", launch.Status)
		}
		if launch.LegacyNumber == nil || *launch.LegacyNumber != "12345" || launch.LaunchedAt == nil {
			t.Fatalf("launch = %+v", launch)
		}
		if launch.ClaimID.Valid || launch.ClaimedAt != nil {
			t.Fatalf("claim was not cleared: %v/%v", launch.ClaimID, launch.ClaimedAt)
		}
		if launch.ErrorKind.Valid || launch.ErrorReason != nil || launch.NextAttemptAt != nil {
			t.Fatalf("error was not cleared: %+v", launch)
		}
		var failures int
		if err := c.e.Pool.QueryRow(t.Context(), "select consecutive_failures from legacy_launch_settings where id = 1").Scan(&failures); err != nil {
			t.Fatal(err)
		}
		if failures != 0 {
			t.Fatalf("consecutive failures = %d, want 0", failures)
		}
		if status := c.e.robotResult(t, map[string]any{"claimId": claimID, "outcome": "launched", "legacyNumber": "999"}); status != http.StatusConflict {
			t.Fatalf("repeated result: status %d, want 409", status)
		}
		again, _ := c.e.legacyLaunch(c.ticket.ID)
		if again.LegacyNumber == nil || *again.LegacyNumber != "12345" {
			t.Fatalf("repeated result changed the row: %+v", again)
		}
	})

	t.Run("each error is recorded with the next attempt of the kind", func(t *testing.T) {
		t.Parallel()
		cases := []struct {
			kind       string
			wait       time.Duration
			waitsRetry bool
		}{
			{"unavailable", time.Minute, true},
			{"unknown_result", time.Minute, true},
			{"login_refused", 0, false},
			{"screen_unrecognized", 0, false},
			{"field_refused", 0, false},
		}
		for _, tc := range cases {
			t.Run(tc.kind, func(t *testing.T) {
				t.Parallel()
				c := queuedLegacyLaunch(t)
				_, body := c.e.robotNext(t)
				claimID, _ := body["claimId"].(string)
				status := c.e.robotResult(t, map[string]any{
					"claimId": claimID, "outcome": "failed", "errorKind": tc.kind, "errorReason": "motivo do legado",
				})
				if status != http.StatusNoContent {
					t.Fatalf("status %d, want 204", status)
				}
				launch, _ := c.e.legacyLaunch(c.ticket.ID)
				if launch.Status != db.LegacyLaunchStatusFailed {
					t.Fatalf("status = %s, want failed", launch.Status)
				}
				if !launch.ErrorKind.Valid || string(launch.ErrorKind.LegacyLaunchError) != tc.kind {
					t.Fatalf("error kind = %v, want %s", launch.ErrorKind, tc.kind)
				}
				if launch.ErrorReason == nil || *launch.ErrorReason != "motivo do legado" {
					t.Fatalf("error reason = %v", launch.ErrorReason)
				}
				assertNextAttempt(t, launch, tc.wait)
				if status := c.e.robotResult(t, map[string]any{
					"claimId": claimID, "outcome": "failed", "errorKind": tc.kind, "errorReason": "motivo do legado",
				}); status != http.StatusConflict {
					t.Fatalf("repeated result: status %d, want 409", status)
				}
				if tc.waitsRetry {
					c.e.makeLegacyLaunchDue(c.ticket.ID)
					if status, _ := c.e.robotNext(t); status != http.StatusOK {
						t.Fatalf("next after passing error: status %d, want 200", status)
					}
				} else if status, _ := c.e.robotNext(t); status != http.StatusNoContent {
					t.Fatalf("next after fixed error: status %d, want 204", status)
				}
			})
		}
	})

	t.Run("refuses a foreign or malformed result", func(t *testing.T) {
		t.Parallel()
		c := queuedLegacyLaunch(t)
		if status := c.e.robotResult(t, map[string]any{
			"claimId": "6f1c2c1e-8f0e-4a1b-9a4e-2f6c9d1b7a55", "outcome": "launched", "legacyNumber": "1",
		}); status != http.StatusConflict {
			t.Fatalf("foreign claim: status %d, want 409", status)
		}
		_, body := c.e.robotNext(t)
		claimID, _ := body["claimId"].(string)
		if status := c.e.robotResult(t, map[string]any{
			"claimId": claimID, "outcome": "failed", "errorKind": "mapping_missing", "errorReason": "x",
		}); status != http.StatusUnprocessableEntity {
			t.Fatalf("mapping_missing from the robot: status %d, want 422", status)
		}
		if status := c.e.robotResult(t, map[string]any{
			"claimId": claimID, "outcome": "failed", "errorKind": "unavailable", "errorReason": "",
		}); status != http.StatusUnprocessableEntity {
			t.Fatalf("blank reason: status %d, want 422", status)
		}
		if status := c.e.robotResult(t, map[string]any{"claimId": claimID, "outcome": "outro"}); status != http.StatusUnprocessableEntity {
			t.Fatalf("unknown outcome: status %d, want 422", status)
		}
		if status := c.e.robotResult(t, map[string]any{"claimId": "não-é-uuid", "outcome": "launched", "legacyNumber": "1"}); status != http.StatusBadRequest {
			t.Fatalf("malformed claim: status %d, want 400", status)
		}
	})

	t.Run("refuses an expired claim", func(t *testing.T) {
		t.Parallel()
		c := queuedLegacyLaunch(t)
		_, body := c.e.robotNext(t)
		claimID, _ := body["claimId"].(string)
		if _, err := c.e.Pool.Exec(t.Context(),
			"update legacy_launches set claimed_at = now() - interval '11 minutes' where ticket_id = $1", c.ticket.ID); err != nil {
			t.Fatal(err)
		}
		if status := c.e.robotResult(t, map[string]any{"claimId": claimID, "outcome": "launched", "legacyNumber": "1"}); status != http.StatusConflict {
			t.Fatalf("expired claim: status %d, want 409", status)
		}
		launch, _ := c.e.legacyLaunch(c.ticket.ID)
		if launch.Status != db.LegacyLaunchStatusPending {
			t.Fatalf("expired result changed the row: %+v", launch)
		}
	})
}

func TestLegacyInternalAPIGrowingWait(t *testing.T) {
	t.Parallel()
	c := queuedLegacyLaunch(t)
	waits := []time.Duration{time.Minute, 5 * time.Minute, 15 * time.Minute, time.Hour}
	for i, wait := range waits {
		if i > 0 {
			c.e.makeLegacyLaunchDue(c.ticket.ID)
		}
		if i >= 3 {
			c.e.resumeLegacyLaunchQueue()
		}
		status, body := c.e.robotNext(t)
		if status != http.StatusOK {
			t.Fatalf("attempt %d: status %d, want 200", i+1, status)
		}
		claimID, _ := body["claimId"].(string)
		if status := c.e.robotResult(t, map[string]any{
			"claimId": claimID, "outcome": "failed", "errorKind": "unavailable", "errorReason": "fora do ar",
		}); status != http.StatusNoContent {
			t.Fatalf("attempt %d: status %d, want 204", i+1, status)
		}
		launch, _ := c.e.legacyLaunch(c.ticket.ID)
		if launch.Attempts != int32(i+1) {
			t.Fatalf("attempts = %d, want %d", launch.Attempts, i+1)
		}
		assertNextAttempt(t, launch, wait)
	}

	c.e.makeLegacyLaunchDue(c.ticket.ID)
	status, body := c.e.robotNext(t)
	if status != http.StatusOK {
		t.Fatalf("fifth attempt: status %d, want 200", status)
	}
	claimID, _ := body["claimId"].(string)
	if status := c.e.robotResult(t, map[string]any{
		"claimId": claimID, "outcome": "failed", "errorKind": "unavailable", "errorReason": "fora do ar",
	}); status != http.StatusNoContent {
		t.Fatalf("fifth result: status %d, want 204", status)
	}
	launch, _ := c.e.legacyLaunch(c.ticket.ID)
	if launch.Attempts != 5 {
		t.Fatalf("attempts = %d, want 5", launch.Attempts)
	}
	assertNextAttempt(t, launch, 0)
	if _, err := c.e.Pool.Exec(t.Context(),
		"update legacy_launches set next_attempt_at = now() - interval '1 second' where ticket_id = $1", c.ticket.ID); err != nil {
		t.Fatal(err)
	}
	if status, _ := c.e.robotNext(t); status != http.StatusNoContent {
		t.Fatalf("sixth attempt: status %d, want 204", status)
	}
}

func TestLegacyInternalAPIStaleClaimIsAnUnknownResult(t *testing.T) {
	t.Parallel()
	c := queuedLegacyLaunch(t)
	_, body := c.e.robotNext(t)
	firstClaim, _ := body["claimId"].(string)
	if _, err := c.e.Pool.Exec(t.Context(),
		"update legacy_launches set claimed_at = now() - interval '11 minutes' where ticket_id = $1", c.ticket.ID); err != nil {
		t.Fatal(err)
	}

	status, body := c.e.robotNext(t)
	if status != http.StatusOK {
		t.Fatalf("after the stale claim: status %d, want 200", status)
	}
	secondClaim, _ := body["claimId"].(string)
	if secondClaim == "" || secondClaim == firstClaim {
		t.Fatalf("claim = %q, want a new one", secondClaim)
	}
	launch, _ := c.e.legacyLaunch(c.ticket.ID)
	if launch.Status != db.LegacyLaunchStatusFailed || !launch.ErrorKind.Valid || launch.ErrorKind.LegacyLaunchError != db.LegacyLaunchErrorUnknownResult {
		t.Fatalf("launch = %+v, want failed with unknown_result", launch)
	}
	if launch.Attempts != 2 {
		t.Fatalf("attempts = %d, want 2", launch.Attempts)
	}
}

func TestLegacyRobotWake(t *testing.T) {
	t.Parallel()

	t.Run("posts to wake with the token", func(t *testing.T) {
		t.Parallel()
		c := newLegacyLaunchSetup(t)
		var gotPath, gotAuth, gotMethod string
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			gotPath, gotAuth, gotMethod = r.URL.Path, r.Header.Get("Authorization"), r.Method
			w.WriteHeader(http.StatusAccepted)
		}))
		t.Cleanup(srv.Close)
		c.e.TicketService.SetLegacyRobot(srv.URL, testapi.LegacyRobotToken)
		if err := c.e.TicketService.WakeLegacyRobot(t.Context()); err != nil {
			t.Fatalf("wake: %v", err)
		}
		if gotPath != "/wake" || gotMethod != http.MethodPost {
			t.Fatalf("wake %s %s, want POST /wake", gotMethod, gotPath)
		}
		if gotAuth != "Bearer "+testapi.LegacyRobotToken {
			t.Fatalf("authorization = %q", gotAuth)
		}
	})

	t.Run("gives up after two seconds and does not break the flow", func(t *testing.T) {
		t.Parallel()
		c := newLegacyLaunchSetup(t)
		release := make(chan struct{})
		srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			<-release
			w.WriteHeader(http.StatusAccepted)
		}))
		t.Cleanup(func() {
			close(release)
			srv.Close()
		})
		c.e.TicketService.SetLegacyRobot(srv.URL, testapi.LegacyRobotToken)
		start := time.Now()
		err := c.e.TicketService.WakeLegacyRobot(t.Context())
		elapsed := time.Since(start)
		if err == nil {
			t.Fatal("wake of an unresponsive robot returned no error")
		}
		if elapsed > 2500*time.Millisecond {
			t.Fatalf("wake took %s, want the 2 s limit", elapsed)
		}
	})
}
