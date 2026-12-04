package helpdesk_test

import (
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/testapi"
)

func (e *testEnv) legacyLaunchSettings(token string) response {
	e.T.Helper()
	return e.Do(http.MethodGet, "/api/legacy-launch-settings", token, nil)
}

func (e *testEnv) updateLegacyLaunchSettings(token string, body map[string]any) response {
	e.T.Helper()
	return e.Do(http.MethodPut, "/api/legacy-launch-settings", token, body)
}

func (e *testEnv) setAutomaticLaunch(t *testing.T, token string, enabled bool) {
	t.Helper()
	if resp := e.updateLegacyLaunchSettings(token, map[string]any{"automaticEnabled": enabled}); resp.Status != http.StatusOK {
		t.Fatalf("update legacy launch settings: status %d, body %v", resp.Status, resp.Body)
	}
}

// pauseAutomaticLaunch leaves the settings paused by followed failures, as the
// #422 will do when the robot fails in a row.
func (e *testEnv) pauseAutomaticLaunch(t *testing.T, reason string, failures int) {
	t.Helper()
	if _, err := e.Pool.Exec(t.Context(), `
		update legacy_launch_settings
		set paused_at = now(), paused_reason = $1, consecutive_failures = $2
		where id = 1`, reason, failures); err != nil {
		t.Fatal(err)
	}
}

// TestLegacyLaunchSettings walks the key of the automatic launch: only the
// administrator changes it, it saves without a deploy, and it never touches the
// pause — only resume clears the pause and the followed failures.
func TestLegacyLaunchSettings(t *testing.T) {
	t.Parallel()
	c := newConversation(t)

	// A chave começa desligada e sem pausa.
	got := c.e.legacyLaunchSettings(c.adminToken)
	if got.Status != http.StatusOK {
		t.Fatalf("settings: status %d, body %v", got.Status, got.Body)
	}
	if got.Body["automaticEnabled"] != false || got.Body["paused"] != false || got.Body["pausedReason"] != nil || got.Body["consecutiveFailures"] != float64(0) {
		t.Fatalf("initial settings = %v", got.Body)
	}

	// Só o administrador chega à chave.
	for _, token := range []string{c.anaToken, c.supToken} {
		if resp := c.e.legacyLaunchSettings(token); resp.Status != http.StatusForbidden {
			t.Fatalf("settings as a non-admin: status %d, want 403", resp.Status)
		}
		if resp := c.e.updateLegacyLaunchSettings(token, map[string]any{"automaticEnabled": true}); resp.Status != http.StatusForbidden {
			t.Fatalf("update as a non-admin: status %d, want 403", resp.Status)
		}
	}

	// Ligar a chave grava na hora, sem deploy.
	on := c.e.updateLegacyLaunchSettings(c.adminToken, map[string]any{"automaticEnabled": true})
	if on.Status != http.StatusOK || on.Body["automaticEnabled"] != true {
		t.Fatalf("turn on: status %d, body %v", on.Status, on.Body)
	}
	if got := c.e.legacyLaunchSettings(c.adminToken); got.Body["automaticEnabled"] != true {
		t.Fatalf("settings after turning on = %v", got.Body)
	}

	// A pausa é outra coisa: desligar a chave não a limpa, e a chave mostra o
	// estado real durante a pausa.
	c.e.pauseAutomaticLaunch(t, "Legado fora do ar.", 3)
	paused := c.e.legacyLaunchSettings(c.adminToken)
	if paused.Body["automaticEnabled"] != true || paused.Body["paused"] != true ||
		paused.Body["pausedReason"] != "Legado fora do ar." || paused.Body["consecutiveFailures"] != float64(3) {
		t.Fatalf("settings while paused = %v", paused.Body)
	}
	off := c.e.updateLegacyLaunchSettings(c.adminToken, map[string]any{"automaticEnabled": false})
	if off.Status != http.StatusOK || off.Body["automaticEnabled"] != false || off.Body["paused"] != true ||
		off.Body["pausedReason"] != "Legado fora do ar." || off.Body["consecutiveFailures"] != float64(3) {
		t.Fatalf("turn off while paused: status %d, body %v", off.Status, off.Body)
	}

	// Sem automaticEnabled, a chave fica como está; só resume limpa a pausa e a contagem.
	resumed := c.e.updateLegacyLaunchSettings(c.adminToken, map[string]any{"resume": true})
	if resumed.Status != http.StatusOK || resumed.Body["automaticEnabled"] != false ||
		resumed.Body["paused"] != false || resumed.Body["pausedReason"] != nil || resumed.Body["consecutiveFailures"] != float64(0) {
		t.Fatalf("resume: status %d, body %v", resumed.Status, resumed.Body)
	}

	// Resumir e ligar de uma vez também vale.
	both := c.e.updateLegacyLaunchSettings(c.adminToken, map[string]any{"automaticEnabled": true, "resume": true})
	if both.Status != http.StatusOK || both.Body["automaticEnabled"] != true || both.Body["paused"] != false {
		t.Fatalf("resume with the key on: status %d, body %v", both.Status, both.Body)
	}
}

// wakeRecorder plays the robot's wake endpoint and records, at the moment of
// the call, whether the launch of the ticket was already visible: the wake must
// come after the commit, never inside the closing transaction.
type wakeRecorder struct {
	mu       sync.Mutex
	calls    int
	seenAt   []int
	ticketID int64
	env      *testEnv
	server   *httptest.Server
}

func newWakeRecorder(t *testing.T, e *testEnv, ticketID int64) *wakeRecorder {
	t.Helper()
	w := &wakeRecorder{ticketID: ticketID, env: e}
	w.server = httptest.NewServer(http.HandlerFunc(func(rw http.ResponseWriter, r *http.Request) {
		var visible int
		if err := e.Pool.QueryRow(t.Context(), "select count(*) from legacy_launches where ticket_id = $1", ticketID).Scan(&visible); err != nil {
			t.Errorf("read the launch at the wake: %v", err)
		}
		w.mu.Lock()
		w.calls++
		w.seenAt = append(w.seenAt, visible)
		w.mu.Unlock()
		rw.WriteHeader(http.StatusAccepted)
	}))
	t.Cleanup(w.server.Close)
	e.TicketService.SetLegacyRobot(w.server.URL, testapi.LegacyRobotToken)
	return w
}

func (w *wakeRecorder) snapshot() (int, []int) {
	w.mu.Lock()
	defer w.mu.Unlock()
	return w.calls, append([]int(nil), w.seenAt...)
}

// TestCloseEnqueuesWithAutomaticKey proves the automatic closing: with the key
// on, the closing, the phone registration and the receiver of the merge create
// the launch inside the same transaction; the robot is woken only after the
// commit; with the key off, nothing enters by itself and the batch still takes
// the old ones.
func TestCloseEnqueuesWithAutomaticKey(t *testing.T) {
	t.Parallel()

	t.Run("closing with the key on enqueues and wakes after the commit", func(t *testing.T) {
		t.Parallel()
		c := newClosing(t)
		c.register()
		c.e.setAutomaticLaunch(t, c.adminToken, true)
		wake := newWakeRecorder(t, c.e, c.ticket.ID)

		if resp := c.e.closeForm(c.ticket.ID, c.anaToken, c.form(c.org)); resp.Status != http.StatusOK {
			t.Fatalf("close: status %d, body %v", resp.Status, resp.Body)
		}
		launch, ok := c.e.legacyLaunch(c.ticket.ID)
		if !ok || launch.Status != db.LegacyLaunchStatusPending || launch.NextAttemptAt == nil {
			t.Fatalf("launch = %+v, want pending", launch)
		}

		// O acordar é depois do commit: o robô vê a linha gravada quando é chamado.
		c.e.TicketService.Wait()
		calls, seenAt := wake.snapshot()
		if calls != 1 || len(seenAt) != 1 || seenAt[0] != 1 {
			t.Fatalf("wake calls = %d, launch visible at the wake = %v, want one call seeing the launch", calls, seenAt)
		}
	})

	t.Run("key off enqueues nothing and the batch still takes the old ones", func(t *testing.T) {
		t.Parallel()
		c := newClosing(t)
		c.register()
		wake := newWakeRecorder(t, c.e, c.ticket.ID)
		if resp := c.e.closeForm(c.ticket.ID, c.anaToken, c.form(c.org)); resp.Status != http.StatusOK {
			t.Fatalf("close: status %d, body %v", resp.Status, resp.Body)
		}
		c.e.TicketService.Wait()
		if n := c.e.legacyLaunchCount(c.ticket.ID); n != 0 {
			t.Fatalf("launches = %d, want none with the key off", n)
		}
		if calls, _ := wake.snapshot(); calls != 0 {
			t.Fatalf("wake calls = %d, want none with the key off", calls)
		}

		// Encerrado antes de ligar: só entra pelo lote.
		c.e.setAutomaticLaunch(t, c.adminToken, true)
		if got := c.e.legacyLaunchBatchPreview(c.adminToken, batchSince(1)); countOf(t, got.Body, "count") != 1 {
			t.Fatalf("preview = %v, want the ticket closed before the key", got.Body)
		}
		if created := c.e.legacyLaunchBatch(c.adminToken, batchSince(1)); countOf(t, created.Body, "created") != 1 {
			t.Fatalf("batch = %v, want one launch", created.Body)
		}
		if launch, ok := c.e.legacyLaunch(c.ticket.ID); !ok || launch.Status != db.LegacyLaunchStatusPending {
			t.Fatalf("launch after the batch = %+v, want pending", launch)
		}
	})

	t.Run("phone registration enters with the key on", func(t *testing.T) {
		t.Parallel()
		p := newPhone(t)
		p.e.setAutomaticLaunch(t, p.adminToken, true)
		resp := p.e.registerPhone(p.sector.ID, p.anaToken, p.phoneForm(p.carla, requestA))
		if resp.Status != http.StatusCreated {
			t.Fatalf("phone registration: status %d, body %v", resp.Status, resp.Body)
		}
		ticketID := id(resp.Body)
		if launch, ok := p.e.legacyLaunch(ticketID); !ok || launch.Status != db.LegacyLaunchStatusPending {
			t.Fatalf("launch of the phone registration = %+v, want pending", launch)
		}
	})

	t.Run("the receiver of the merge enters and the merged source stays out", func(t *testing.T) {
		t.Parallel()
		c := newConversation(t)
		c.e.setAutomaticLaunch(t, c.adminToken, true)
		a, b, _, _ := c.pendingAndClosed()
		// B was closed with the key on, so it was already in the queue: the test
		// proves that the merge deletes a launch that existed, not that B never
		// had one.
		if n := c.e.legacyLaunchCount(b.ID); n != 1 {
			t.Fatalf("launches of the merged source before the merge = %d, want 1", n)
		}
		if resp := c.e.mergeIntoPending(b.ID, c.anaToken, a.ID); resp.Status != http.StatusOK {
			t.Fatalf("merge: status %d, body %v", resp.Status, resp.Body)
		}
		if launch, ok := c.e.legacyLaunch(a.ID); !ok || launch.Status != db.LegacyLaunchStatusPending {
			t.Fatalf("launch of the receiver = %+v, want pending", launch)
		}
		if n := c.e.legacyLaunchCount(b.ID); n != 0 {
			t.Fatalf("launches of the merged source = %d, want none", n)
		}
	})

	t.Run("cancelled and transferred stay out with the key on", func(t *testing.T) {
		t.Parallel()
		c := newConversation(t)
		c.e.setAutomaticLaunch(t, c.adminToken, true)
		if resp := c.e.cancel(c.ticket.ID, c.biaToken, "Golpe."); resp.Status != http.StatusOK {
			t.Fatalf("cancel: status %d, body %v", resp.Status, resp.Body)
		}
		if n := c.e.legacyLaunchCount(c.ticket.ID); n != 0 {
			t.Fatalf("launches of the cancelled = %d, want none", n)
		}

		transfer := newSectorTransfer(t)
		transfer.e.setAutomaticLaunch(t, transfer.adminToken, true)
		transfer.e.connectSector(transfer.rh)
		if resp := transfer.e.sectorTransfer(transfer.ticket.ID, transfer.anaToken, map[string]any{"sectorId": transfer.rh}); resp.Status != http.StatusOK {
			t.Fatalf("sector transfer: status %d, body %v", resp.Status, resp.Body)
		}
		if n := transfer.e.legacyLaunchCount(transfer.ticket.ID); n != 0 {
			t.Fatalf("launches of the transferred = %d, want none", n)
		}
	})

	t.Run("a robot that is down does not break the closing", func(t *testing.T) {
		t.Parallel()
		c := newClosing(t)
		c.register()
		c.e.setAutomaticLaunch(t, c.adminToken, true)
		c.e.TicketService.SetLegacyRobot("http://127.0.0.1:1", testapi.LegacyRobotToken)

		if resp := c.e.closeForm(c.ticket.ID, c.anaToken, c.form(c.org)); resp.Status != http.StatusOK {
			t.Fatalf("close with the robot down: status %d, body %v", resp.Status, resp.Body)
		}
		if launch, ok := c.e.legacyLaunch(c.ticket.ID); !ok || launch.Status != db.LegacyLaunchStatusPending {
			t.Fatalf("launch with the robot down = %+v, want pending", launch)
		}
		c.e.TicketService.Wait()
	})
}
