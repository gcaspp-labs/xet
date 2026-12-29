package helpdesk_test

import (
	"fmt"
	"net/http"
	"strings"
	"testing"
	"time"
)

func (e *testEnv) makeLegacyResumeDue() {
	e.T.Helper()
	if _, err := e.Pool.Exec(e.T.Context(), `
		update legacy_launch_settings
		set resume_at = now() - interval '1 second'
		where id = 1`); err != nil {
		e.T.Fatal(err)
	}
}

func legacyTimeField(t *testing.T, body map[string]any, key string) time.Time {
	t.Helper()
	raw, ok := body[key].(string)
	if !ok {
		t.Fatalf("%s = %v, want a timestamp", key, body[key])
	}
	parsed, err := time.Parse(time.RFC3339Nano, raw)
	if err != nil {
		t.Fatalf("%s = %q: %v", key, raw, err)
	}
	return parsed
}

func (c legacyLaunchSetup) failLegacyLaunchUnavailable(t *testing.T, ticketID int64) {
	t.Helper()
	c.e.makeLegacyLaunchDue(ticketID)
	status, body := c.e.robotNext(t)
	if status != http.StatusOK {
		t.Fatalf("next for unavailable failure: status %d, body %v", status, body)
	}
	if code := c.e.robotResult(t, map[string]any{
		"claimId": body["claimId"], "outcome": "failed", "errorKind": "unavailable",
		"errorReason": "Legado fora do ar.",
	}); code != http.StatusNoContent {
		t.Fatalf("unavailable result: status %d, want 204", code)
	}
}

func (c legacyLaunchSetup) failLegacyLaunchThreeTimes(t *testing.T, ticketID int64) {
	t.Helper()
	for i := 0; i < 3; i++ {
		c.failLegacyLaunchUnavailable(t, ticketID)
	}
}

func assertLegacyPauseScheduled(t *testing.T, e *testEnv, adminToken string, want time.Duration) {
	t.Helper()
	settings := e.legacyLaunchSettings(adminToken)
	if settings.Body["paused"] != true || settings.Body["pausedReason"] != "O legado ficou fora do ar" {
		t.Fatalf("settings while paused = %v", settings.Body)
	}
	settingsResume := legacyTimeField(t, settings.Body, "pausedResumeAt")
	status := e.legacyLaunchStatus(adminToken)
	paused, ok := status.Body["paused"].(map[string]any)
	if !ok {
		t.Fatalf("status paused = %v", status.Body["paused"])
	}
	if paused["reason"] != "O legado ficou fora do ar" {
		t.Fatalf("paused reason = %v", paused["reason"])
	}
	pausedAt := legacyTimeField(t, paused, "at")
	statusResume := legacyTimeField(t, paused, "resumeAt")
	if !settingsResume.Equal(statusResume) {
		t.Fatalf("settings pausedResumeAt = %s, status paused.resumeAt = %s", settingsResume, statusResume)
	}
	if diff := statusResume.Sub(pausedAt); diff < want-time.Second || diff > want+time.Second {
		t.Fatalf("scheduled resume in %s, want %s", diff, want)
	}
}

func assertLegacyQueueResumed(t *testing.T, e *testEnv, adminToken string) {
	t.Helper()
	settings := e.legacyLaunchSettings(adminToken)
	if settings.Body["paused"] != false || settings.Body["pausedReason"] != nil ||
		settings.Body["pausedResumeAt"] != nil || settings.Body["consecutiveFailures"] != float64(0) {
		t.Fatalf("settings after auto resume = %v", settings.Body)
	}
	status := e.legacyLaunchStatus(adminToken)
	if status.Body["paused"] != nil {
		t.Fatalf("status paused after auto resume = %v", status.Body["paused"])
	}
}

func TestLegacyLaunchUnavailablePauseAutoResumesOnGrowingWaits(t *testing.T) {
	t.Parallel()
	c := queuedLegacyLaunch(t)
	e := c.e
	phone := func(n int) string { return fmt.Sprintf("551191234%04d", n) }
	nextTicket := func(n int) ticketRow {
		return c.anotherClosedTicket(t, fmt.Sprintf("MSG-974-%d", n), phone(n))
	}

	c.failLegacyLaunchThreeTimes(t, c.ticket.ID)
	assertLegacyPauseScheduled(t, e, c.adminToken, 15*time.Minute)

	second := nextTicket(1)
	if status, body := e.robotNext(t); status != http.StatusNoContent {
		t.Fatalf("next before the first auto resume: status %d, body %v, want 204", status, body)
	}
	if launch, ok := e.legacyLaunch(second.ID); !ok || launch.Status != "pending" {
		t.Fatalf("queued launch while the resume is pending = %+v", launch)
	}

	e.makeLegacyResumeDue()
	status, body := e.robotNext(t)
	if status != http.StatusOK || body["protocol"] != second.Protocol {
		t.Fatalf("next at the scheduled resume: status %d, body %v, want %s", status, body, second.Protocol)
	}
	assertLegacyQueueResumed(t, e, c.adminToken)
	if code := e.robotResult(t, map[string]any{
		"claimId": body["claimId"], "outcome": "failed", "errorKind": "unavailable",
		"errorReason": "Legado fora do ar.",
	}); code != http.StatusNoContent {
		t.Fatalf("unavailable result after the auto resume: status %d, want 204", code)
	}
	c.failLegacyLaunchUnavailable(t, second.ID)
	c.failLegacyLaunchUnavailable(t, second.ID)
	assertLegacyPauseScheduled(t, e, c.adminToken, time.Hour)

	third := nextTicket(2)
	if status, body := e.robotNext(t); status != http.StatusNoContent {
		t.Fatalf("next before the second auto resume: status %d, body %v, want 204", status, body)
	}
	e.makeLegacyResumeDue()
	status, body = e.robotNext(t)
	if status != http.StatusOK || body["protocol"] != third.Protocol {
		t.Fatalf("next at the second auto resume: status %d, body %v, want %s", status, body, third.Protocol)
	}
	assertLegacyQueueResumed(t, e, c.adminToken)
	if code := e.robotResult(t, map[string]any{
		"claimId": body["claimId"], "outcome": "failed", "errorKind": "unavailable",
		"errorReason": "Legado fora do ar.",
	}); code != http.StatusNoContent {
		t.Fatalf("unavailable result after the second auto resume: status %d, want 204", code)
	}
	c.failLegacyLaunchUnavailable(t, third.ID)
	c.failLegacyLaunchUnavailable(t, third.ID)
	assertLegacyPauseScheduled(t, e, c.adminToken, 4*time.Hour)

	fourth := nextTicket(3)
	if status, body := e.robotNext(t); status != http.StatusNoContent {
		t.Fatalf("next before the third auto resume: status %d, body %v, want 204", status, body)
	}
	e.makeLegacyResumeDue()
	status, body = e.robotNext(t)
	if status != http.StatusOK || body["protocol"] != fourth.Protocol {
		t.Fatalf("next at the third auto resume: status %d, body %v, want %s", status, body, fourth.Protocol)
	}
	assertLegacyQueueResumed(t, e, c.adminToken)
	if code := e.robotResult(t, map[string]any{
		"claimId": body["claimId"], "outcome": "failed", "errorKind": "unavailable",
		"errorReason": "Legado fora do ar.",
	}); code != http.StatusNoContent {
		t.Fatalf("unavailable result after the third auto resume: status %d, want 204", code)
	}
	c.failLegacyLaunchUnavailable(t, fourth.ID)
	c.failLegacyLaunchUnavailable(t, fourth.ID)

	settings := e.legacyLaunchSettings(c.adminToken)
	reason, _ := settings.Body["pausedReason"].(string)
	if settings.Body["paused"] != true || settings.Body["pausedResumeAt"] != nil ||
		!strings.Contains(reason, "tentativas automáticas acabaram") ||
		!strings.Contains(reason, "ação manual") {
		t.Fatalf("settings after the exhausted attempts = %v", settings.Body)
	}
	statusOverview := e.legacyLaunchStatus(c.adminToken)
	paused, ok := statusOverview.Body["paused"].(map[string]any)
	if !ok || paused["reason"] != reason || paused["at"] == nil || paused["resumeAt"] != nil {
		t.Fatalf("status after the exhausted attempts = %v", statusOverview.Body["paused"])
	}
	if status, body := e.robotNext(t); status != http.StatusNoContent {
		t.Fatalf("next after the exhausted attempts: status %d, body %v, want 204", status, body)
	}
}

func TestLegacyLaunchFixedPauseHasNoAutoResume(t *testing.T) {
	t.Parallel()
	for _, tc := range []struct {
		kind   string
		reason string
	}{
		{"login_refused", "O login no legado foi recusado"},
		{"screen_unrecognized", "A tela do legado mudou"},
	} {
		t.Run(tc.kind, func(t *testing.T) {
			t.Parallel()
			c := queuedLegacyLaunch(t)
			_, body := c.e.robotNext(t)
			if status := c.e.robotResult(t, map[string]any{
				"claimId": body["claimId"], "outcome": "failed", "errorKind": tc.kind,
				"errorReason": "motivo do legado",
			}); status != http.StatusNoContent {
				t.Fatalf("%s: status %d, want 204", tc.kind, status)
			}
			settings := c.e.legacyLaunchSettings(c.adminToken)
			if settings.Body["paused"] != true || settings.Body["pausedReason"] != tc.reason ||
				settings.Body["pausedResumeAt"] != nil {
				t.Fatalf("%s settings = %v", tc.kind, settings.Body)
			}
			status := c.e.legacyLaunchStatus(c.adminToken)
			paused, ok := status.Body["paused"].(map[string]any)
			if !ok || paused["reason"] != tc.reason || paused["resumeAt"] != nil {
				t.Fatalf("%s paused = %v", tc.kind, status.Body["paused"])
			}
			if code, _ := c.e.robotNext(t); code != http.StatusNoContent {
				t.Fatalf("%s: next while paused: status %d, want 204", tc.kind, code)
			}
		})
	}
}

func TestLegacyLaunchManualResumeAndSuccessResetAutoResumeCount(t *testing.T) {
	t.Parallel()
	c := queuedLegacyLaunch(t)
	e := c.e
	phone := func(n int) string { return fmt.Sprintf("551191234%04d", 2000+n) }
	nextTicket := func(n int) ticketRow {
		return c.anotherClosedTicket(t, fmt.Sprintf("MSG-974-R%d", n), phone(n))
	}

	c.failLegacyLaunchThreeTimes(t, c.ticket.ID)
	assertLegacyPauseScheduled(t, e, c.adminToken, 15*time.Minute)

	second := nextTicket(1)
	e.makeLegacyResumeDue()
	status, body := e.robotNext(t)
	if status != http.StatusOK || body["protocol"] != second.Protocol {
		t.Fatalf("next at the first auto resume: status %d, body %v, want %s", status, body, second.Protocol)
	}
	if code := e.robotResult(t, map[string]any{
		"claimId": body["claimId"], "outcome": "failed", "errorKind": "unavailable",
		"errorReason": "Legado fora do ar.",
	}); code != http.StatusNoContent {
		t.Fatalf("unavailable result after the first auto resume: status %d, want 204", code)
	}
	c.failLegacyLaunchUnavailable(t, second.ID)
	c.failLegacyLaunchUnavailable(t, second.ID)
	assertLegacyPauseScheduled(t, e, c.adminToken, time.Hour)

	resumed := e.updateLegacyLaunchSettings(c.adminToken, map[string]any{"resume": true})
	if resumed.Status != http.StatusOK || resumed.Body["paused"] != false ||
		resumed.Body["pausedReason"] != nil || resumed.Body["pausedResumeAt"] != nil ||
		resumed.Body["consecutiveFailures"] != float64(0) {
		t.Fatalf("manual resume at the scheduled pause: status %d, body %v", resumed.Status, resumed.Body)
	}

	third := nextTicket(2)
	c.failLegacyLaunchThreeTimes(t, third.ID)
	assertLegacyPauseScheduled(t, e, c.adminToken, 15*time.Minute)

	fourth := nextTicket(3)
	e.makeLegacyResumeDue()
	status, body = e.robotNext(t)
	if status != http.StatusOK || body["protocol"] != fourth.Protocol {
		t.Fatalf("next at the auto resume after the manual reset: status %d, body %v, want %s", status, body, fourth.Protocol)
	}
	assertLegacyQueueResumed(t, e, c.adminToken)
	if code := e.robotResult(t, map[string]any{
		"claimId": body["claimId"], "outcome": "launched", "legacyNumber": "9740001",
	}); code != http.StatusNoContent {
		t.Fatalf("launched result: status %d, want 204", code)
	}

	fifth := nextTicket(4)
	c.failLegacyLaunchThreeTimes(t, fifth.ID)
	assertLegacyPauseScheduled(t, e, c.adminToken, 15*time.Minute)
}
