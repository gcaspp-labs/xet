package helpdesk_test

import (
	"net/http"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

// TestLegacyLaunchPausesAfterFollowedFailures proves the queue pauses after
// three unavailable failures in a row: the reservation returns nothing, the
// work already enqueued stays pending, and the Retomar lançamentos clears the
// pause and the count so the robot receives work again (#422).
func TestLegacyLaunchPausesAfterFollowedFailures(t *testing.T) {
	t.Parallel()
	c := queuedLegacyLaunch(t)
	e := c.e

	fail := func(want int) {
		t.Helper()
		if want > 1 {
			// A falha passageira espera antes da próxima tentativa.
			e.makeLegacyLaunchDue(c.ticket.ID)
		}
		status, body := e.robotNext(t)
		if status != http.StatusOK {
			t.Fatalf("reserve for failure %d: status %d, body %v", want, status, body)
		}
		if status := e.robotResult(t, map[string]any{
			"claimId": body["claimId"], "outcome": "failed", "errorKind": "unavailable",
			"errorReason": "Legado fora do ar.",
		}); status != http.StatusNoContent {
			t.Fatalf("failure %d: status %d, want 204", want, status)
		}
		settings := e.legacyLaunchSettings(c.adminToken)
		if settings.Body["consecutiveFailures"] != float64(want) {
			t.Fatalf("failure %d: consecutiveFailures = %v, want %d", want, settings.Body["consecutiveFailures"], want)
		}
		if want < 3 && settings.Body["paused"] != false {
			t.Fatalf("failure %d paused the queue too early: %v", want, settings.Body)
		}
	}
	fail(1)
	fail(2)
	fail(3)

	// A terceira falha liga a pausa com o motivo em português.
	settings := e.legacyLaunchSettings(c.adminToken)
	if settings.Body["paused"] != true || settings.Body["pausedReason"] != "O legado ficou fora do ar" {
		t.Fatalf("settings after the third failure = %v", settings.Body)
	}
	progress := e.legacyLaunchStatus(c.adminToken)
	paused, ok := progress.Body["paused"].(map[string]any)
	if !ok || paused["reason"] != "O legado ficou fora do ar" || paused["at"] == nil {
		t.Fatalf("paused on the screen = %v", progress.Body["paused"])
	}

	// Um segundo chamado entra na fila já durante a pausa: fica A lançar, sem
	// ser entregue nem perdido.
	second := c.anotherClosedTicket(t, "MSG-622", "5511912340622")

	// Pausada, a reserva devolve "nada a fazer", e o que já estava na fila
	// continua A lançar, sem perder nada.
	if status, body := e.robotNext(t); status != http.StatusNoContent {
		t.Fatalf("next while paused: status %d, body %v, want 204", status, body)
	}
	if launch, ok := e.legacyLaunch(c.ticket.ID); !ok || launch.Status != db.LegacyLaunchStatusFailed {
		t.Fatalf("failed launch while paused = %+v", launch)
	}
	if launch, ok := e.legacyLaunch(second.ID); !ok || launch.Status != db.LegacyLaunchStatusPending {
		t.Fatalf("queued launch while paused = %+v", launch)
	}

	// Retomar limpa a pausa e a contagem, sem mexer na chave do automático.
	resumed := e.updateLegacyLaunchSettings(c.adminToken, map[string]any{"resume": true})
	if resumed.Status != http.StatusOK || resumed.Body["paused"] != false ||
		resumed.Body["pausedReason"] != nil || resumed.Body["consecutiveFailures"] != float64(0) {
		t.Fatalf("resume: status %d, body %v", resumed.Status, resumed.Body)
	}

	// O robô volta a pegar trabalho: o segundo chamado, ainda A lançar, é entregue.
	status, body := e.robotNext(t)
	if status != http.StatusOK {
		t.Fatalf("next after resume: status %d, body %v", status, body)
	}
	if body["protocol"] != second.Protocol {
		t.Fatalf("delivered %v, want the queued ticket %s", body["protocol"], second.Protocol)
	}
}

// TestLegacyLaunchPausesAtOnceOnFixedFailures proves login refused and an
// unrecognized screen pause the queue on the first failure, because trying
// again does not fix them.
func TestLegacyLaunchPausesAtOnceOnFixedFailures(t *testing.T) {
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
				settings.Body["consecutiveFailures"] != float64(1) {
				t.Fatalf("%s settings = %v", tc.kind, settings.Body)
			}
			if status, _ := c.e.robotNext(t); status != http.StatusNoContent {
				t.Fatalf("%s: next while paused: status %d, want 204", tc.kind, status)
			}
		})
	}
}

// TestLegacyLaunchNotCountedFailures proves a field refused and a missing
// de-para do not count as followed failures and never pause the queue.
func TestLegacyLaunchNotCountedFailures(t *testing.T) {
	t.Parallel()

	t.Run("field refused", func(t *testing.T) {
		t.Parallel()
		c := queuedLegacyLaunch(t)
		for i := 0; i < 3; i++ {
			// O erro fixo espera o Tentar de novo: devolve a linha à fila para
			// mandar outra falha sem o robô.
			if _, err := c.e.Pool.Exec(t.Context(), `
				update legacy_launches
				set status = 'pending', error_kind = null, error_reason = null,
					claimed_at = null, claim_id = null, next_attempt_at = now()
				where ticket_id = $1`, c.ticket.ID); err != nil {
				t.Fatal(err)
			}
			_, body := c.e.robotNext(t)
			if status := c.e.robotResult(t, map[string]any{
				"claimId": body["claimId"], "outcome": "failed", "errorKind": "field_refused",
				"errorReason": "Campo recusado pelo legado.",
			}); status != http.StatusNoContent {
				t.Fatalf("failure %d: status %d, want 204", i+1, status)
			}
		}
		settings := c.e.legacyLaunchSettings(c.adminToken)
		if settings.Body["paused"] != false || settings.Body["consecutiveFailures"] != float64(0) {
			t.Fatalf("field refused counted as a followed failure: %v", settings.Body)
		}
	})

	t.Run("missing mapping", func(t *testing.T) {
		t.Parallel()
		c := queuedLegacyLaunch(t)
		c.e.clearLegacyUser(c.ana.ID)
		if status, body := c.e.robotNext(t); status != http.StatusNoContent {
			t.Fatalf("next with a missing mapping: status %d, body %v", status, body)
		}
		launch, _ := c.e.legacyLaunch(c.ticket.ID)
		if !launch.ErrorKind.Valid || launch.ErrorKind.LegacyLaunchError != db.LegacyLaunchErrorMappingMissing {
			t.Fatalf("launch = %+v, want mapping_missing", launch)
		}
		settings := c.e.legacyLaunchSettings(c.adminToken)
		if settings.Body["paused"] != false || settings.Body["consecutiveFailures"] != float64(0) {
			t.Fatalf("missing mapping counted as a followed failure: %v", settings.Body)
		}
	})
}
