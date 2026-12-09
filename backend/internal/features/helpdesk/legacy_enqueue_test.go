package helpdesk_test

import (
	"fmt"
	"net/http"
	"sync"
	"testing"
	"time"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/testapi"
)

func (e *testEnv) enqueueLegacyLaunch(ticketID int64, token string) response {
	e.T.Helper()
	return e.Do(http.MethodPost, fmt.Sprintf("/api/legacy-launch/%d/enqueue", ticketID), token, nil)
}

func (e *testEnv) enqueueLegacyLaunchRaw(ticketID int64, token string) (int, error) {
	req, err := http.NewRequestWithContext(e.T.Context(), http.MethodPost, e.URL+fmt.Sprintf("/api/legacy-launch/%d/enqueue", ticketID), nil)
	if err != nil {
		return 0, err
	}
	req.AddCookie(&http.Cookie{Name: auth.SessionCookie, Value: token})
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return 0, err
	}
	defer func() { _ = resp.Body.Close() }()
	return resp.StatusCode, nil
}

func TestEnqueueLegacyLaunchCreatesThePendingLaunch(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	e := c.e

	wake := newWakeRecorder(t, e, c.ticket.ID)
	if resp := e.enqueueLegacyLaunch(c.ticket.ID, c.adminToken); resp.Status != http.StatusNoContent {
		t.Fatalf("enqueue: status %d, body %v", resp.Status, resp.Body)
	}
	launch, ok := e.legacyLaunch(c.ticket.ID)
	if !ok || launch.Status != db.LegacyLaunchStatusPending || launch.Attempts != 0 ||
		launch.ClaimedAt != nil || launch.NextAttemptAt == nil || launch.ErrorKind.Valid {
		t.Fatalf("launch = %+v, want a fresh pending launch", launch)
	}

	if resp := e.enqueueLegacyLaunch(c.ticket.ID, c.adminToken); resp.Status != http.StatusNoContent {
		t.Fatalf("enqueue again: status %d, body %v", resp.Status, resp.Body)
	}
	if n := e.legacyLaunchCount(c.ticket.ID); n != 1 {
		t.Fatalf("launches = %d, want 1", n)
	}

	e.TicketService.Wait()
	calls, seenAt := wake.snapshot()
	if calls != 1 || len(seenAt) != 1 || seenAt[0] != 1 {
		t.Fatalf("wake calls = %d, launch visible at the wake = %v, want one call after the commit", calls, seenAt)
	}
}

func TestEnqueueLegacyLaunchIgnoresTheAutomaticKey(t *testing.T) {
	t.Parallel()

	for name, enabled := range map[string]bool{"automatic on": true, "automatic off": false} {
		t.Run(name, func(t *testing.T) {
			t.Parallel()
			c := newLegacyLaunchSetup(t)
			if enabled {
				c.e.setAutomaticLaunch(t, c.adminToken, true)
			}
			if resp := c.e.enqueueLegacyLaunch(c.ticket.ID, c.adminToken); resp.Status != http.StatusNoContent {
				t.Fatalf("enqueue with the %s: status %d, body %v", name, resp.Status, resp.Body)
			}
			if launch, ok := c.e.legacyLaunch(c.ticket.ID); !ok || launch.Status != db.LegacyLaunchStatusPending {
				t.Fatalf("launch with the %s = %+v, want pending", name, launch)
			}
		})
	}
}

func TestEnqueueLegacyLaunchPermissions(t *testing.T) {
	t.Parallel()

	t.Run("attendant and supervisor of another sector are refused", func(t *testing.T) {
		t.Parallel()
		c := newLegacyLaunchSetup(t)
		e := c.e

		other := e.Sector("Financeiro")
		e.User("sup-financeiro@exemplo.com", db.UserRoleSupervisor, &other.ID)
		otherSupToken := e.Login("sup-financeiro@exemplo.com", testPassword)

		for name, token := range map[string]string{
			"attendant":                    c.anaToken,
			"supervisor of another sector": otherSupToken,
		} {
			if resp := e.enqueueLegacyLaunch(c.ticket.ID, token); resp.Status != http.StatusForbidden {
				t.Fatalf("%s enqueue: status %d, body %v", name, resp.Status, resp.Body)
			}
		}
		if n := e.legacyLaunchCount(c.ticket.ID); n != 0 {
			t.Fatalf("launches after the refused enqueues = %d, want none", n)
		}

		if resp := e.enqueueLegacyLaunch(c.ticket.ID, c.supToken); resp.Status != http.StatusNoContent {
			t.Fatalf("supervisor enqueue: status %d, body %v", resp.Status, resp.Body)
		}
	})

	t.Run("administrator enqueues in any sector", func(t *testing.T) {
		t.Parallel()
		c := newLegacyLaunchSetup(t)
		if resp := c.e.enqueueLegacyLaunch(c.ticket.ID, c.adminToken); resp.Status != http.StatusNoContent {
			t.Fatalf("administrator enqueue: status %d, body %v", resp.Status, resp.Body)
		}
	})
}

func TestEnqueueLegacyLaunchHiddenFromTheTransferChain(t *testing.T) {
	t.Parallel()
	c := newSectorTransfer(t)
	e := c.e
	e.connectSector(c.rh)

	sup := e.User("sup-rh@exemplo.com", db.UserRoleSupervisor, &c.rh)
	supToken := e.Login(sup.Email, testPassword)

	if resp := e.sectorTransfer(c.ticket.ID, c.anaToken, map[string]any{"sectorId": c.rh}); resp.Status != http.StatusOK {
		t.Fatalf("transfer: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.enqueueLegacyLaunch(c.ticket.ID, supToken); resp.Status != http.StatusForbidden {
		t.Fatalf("destination supervisor enqueue: status %d, body %v", resp.Status, resp.Body)
	}
	if n := e.legacyLaunchCount(c.ticket.ID); n != 0 {
		t.Fatalf("launches = %d, want none", n)
	}
}

func TestEnqueueLegacyLaunchRefusesNonLaunchableTickets(t *testing.T) {
	t.Parallel()

	t.Run("open ticket", func(t *testing.T) {
		t.Parallel()
		c := newConversation(t)
		if resp := c.e.enqueueLegacyLaunch(c.ticket.ID, c.adminToken); resp.Status != http.StatusConflict {
			t.Fatalf("enqueue of an open ticket: status %d, body %v", resp.Status, resp.Body)
		}
		if n := c.e.legacyLaunchCount(c.ticket.ID); n != 0 {
			t.Fatalf("launches = %d, want none", n)
		}
	})

	t.Run("cancelled", func(t *testing.T) {
		t.Parallel()
		c := newConversation(t)
		if resp := c.e.cancel(c.ticket.ID, c.biaToken, "Golpe."); resp.Status != http.StatusOK {
			t.Fatalf("cancel: status %d, body %v", resp.Status, resp.Body)
		}
		if resp := c.e.enqueueLegacyLaunch(c.ticket.ID, c.adminToken); resp.Status != http.StatusConflict {
			t.Fatalf("enqueue of the cancelled: status %d, body %v", resp.Status, resp.Body)
		}
		if n := c.e.legacyLaunchCount(c.ticket.ID); n != 0 {
			t.Fatalf("launches = %d, want none", n)
		}
	})

	t.Run("transferred", func(t *testing.T) {
		t.Parallel()
		c := newSectorTransfer(t)
		e := c.e
		e.connectSector(c.rh)
		if resp := e.sectorTransfer(c.ticket.ID, c.anaToken, map[string]any{"sectorId": c.rh}); resp.Status != http.StatusOK {
			t.Fatalf("transfer: status %d, body %v", resp.Status, resp.Body)
		}
		if resp := e.enqueueLegacyLaunch(c.ticket.ID, c.adminToken); resp.Status != http.StatusConflict {
			t.Fatalf("enqueue of the transferred: status %d, body %v", resp.Status, resp.Body)
		}
		if n := e.legacyLaunchCount(c.ticket.ID); n != 0 {
			t.Fatalf("launches = %d, want none", n)
		}
	})

	t.Run("merged source", func(t *testing.T) {
		t.Parallel()
		c := newConversation(t)
		e := c.e
		a, b, _, _ := c.pendingAndClosed()
		if resp := e.mergeIntoPending(b.ID, c.anaToken, a.ID); resp.Status != http.StatusOK {
			t.Fatalf("merge: status %d, body %v", resp.Status, resp.Body)
		}
		if resp := e.enqueueLegacyLaunch(b.ID, c.adminToken); resp.Status != http.StatusConflict {
			t.Fatalf("enqueue of the merged source: status %d, body %v", resp.Status, resp.Body)
		}
		if n := e.legacyLaunchCount(b.ID); n != 0 {
			t.Fatalf("launches = %d, want none", n)
		}
	})
}

func TestEnqueueLegacyLaunchRefusesLaunchedFailedAndClaimed(t *testing.T) {
	t.Parallel()

	t.Run("launched", func(t *testing.T) {
		t.Parallel()
		c := queuedLegacyLaunch(t)
		e := c.e
		if _, reservation := e.robotNext(t); reservation == nil {
			t.Fatal("the robot did not get the launch")
		} else if e.robotResult(t, map[string]any{
			"claimId": reservation["claimId"], "outcome": "launched", "legacyNumber": "12345",
		}) != http.StatusNoContent {
			t.Fatal("the robot could not report the launch")
		}
		before, _ := e.legacyLaunch(c.ticket.ID)

		resp := e.enqueueLegacyLaunch(c.ticket.ID, c.adminToken)
		if resp.Status != http.StatusConflict || resp.Body["error"] != "Este chamado já foi lançado no sistema legado." {
			t.Fatalf("enqueue of the launched: status %d, body %v", resp.Status, resp.Body)
		}
		after, _ := e.legacyLaunch(c.ticket.ID)
		if after.Status != db.LegacyLaunchStatusLaunched || after.LegacyNumber == nil || *after.LegacyNumber != "12345" ||
			after.LaunchedAt == nil || !after.LaunchedAt.Equal(*before.LaunchedAt) {
			t.Fatalf("launch after the refusal = %+v, want it untouched", after)
		}
	})

	t.Run("failed", func(t *testing.T) {
		t.Parallel()
		c := queuedLegacyLaunch(t)
		e := c.e
		claim := e.claimLegacyLaunch()
		reason := "Campo recusado."
		if _, err := e.Q.RecordLegacyLaunchFailed(t.Context(), db.RecordLegacyLaunchFailedParams{
			ErrorKind:   db.NullLegacyLaunchError{LegacyLaunchError: db.LegacyLaunchErrorFieldRefused, Valid: true},
			ErrorReason: &reason, TicketID: c.ticket.ID, ClaimID: claim.ClaimID,
		}); err != nil {
			t.Fatal(err)
		}
		before, _ := e.legacyLaunch(c.ticket.ID)

		resp := e.enqueueLegacyLaunch(c.ticket.ID, c.adminToken)
		if resp.Status != http.StatusConflict || resp.Body["error"] != "O lançamento está com erro. Use Tentar de novo." {
			t.Fatalf("enqueue of the failed: status %d, body %v", resp.Status, resp.Body)
		}
		after, _ := e.legacyLaunch(c.ticket.ID)
		if after.Status != db.LegacyLaunchStatusFailed || after.Attempts != before.Attempts ||
			after.ErrorReason == nil || *after.ErrorReason != reason || after.ClaimedAt != nil {
			t.Fatalf("launch after the refusal = %+v, want it untouched", after)
		}
	})

	t.Run("failed but retrying automatically", func(t *testing.T) {
		t.Parallel()
		c := queuedLegacyLaunch(t)
		e := c.e
		claim := e.claimLegacyLaunch()
		reason := "Legado fora do ar."
		next := time.Now().Add(time.Minute)
		if _, err := e.Q.RecordLegacyLaunchFailed(t.Context(), db.RecordLegacyLaunchFailedParams{
			ErrorKind:     db.NullLegacyLaunchError{LegacyLaunchError: db.LegacyLaunchErrorUnavailable, Valid: true},
			ErrorReason:   &reason,
			NextAttemptAt: &next,
			TicketID:      c.ticket.ID,
			ClaimID:       claim.ClaimID,
		}); err != nil {
			t.Fatal(err)
		}
		before, _ := e.legacyLaunch(c.ticket.ID)

		resp := e.enqueueLegacyLaunch(c.ticket.ID, c.adminToken)
		if resp.Status != http.StatusConflict || resp.Body["error"] != "O lançamento está com erro e será tentado de novo automaticamente. Se preferir, use Tentar de novo." {
			t.Fatalf("enqueue of the transient failure: status %d, body %v", resp.Status, resp.Body)
		}
		after, _ := e.legacyLaunch(c.ticket.ID)
		if after.Status != db.LegacyLaunchStatusFailed || after.Attempts != before.Attempts ||
			after.ErrorReason == nil || *after.ErrorReason != reason || after.ClaimedAt != nil ||
			after.NextAttemptAt == nil || !after.NextAttemptAt.Equal(*before.NextAttemptAt) {
			t.Fatalf("launch after the refusal = %+v, want it untouched", after)
		}
	})

	t.Run("failed transient after the last attempt", func(t *testing.T) {
		t.Parallel()
		c := queuedLegacyLaunch(t)
		e := c.e
		reason := "Legado fora do ar."
		past := time.Now().Add(-time.Minute)
		for i := 0; i < 5; i++ {
			claim := e.claimLegacyLaunch()
			params := db.RecordLegacyLaunchFailedParams{
				ErrorKind:   db.NullLegacyLaunchError{LegacyLaunchError: db.LegacyLaunchErrorUnavailable, Valid: true},
				ErrorReason: &reason,
				TicketID:    c.ticket.ID,
				ClaimID:     claim.ClaimID,
			}
			if i < 4 {
				params.NextAttemptAt = &past
			}
			if _, err := e.Q.RecordLegacyLaunchFailed(t.Context(), params); err != nil {
				t.Fatal(err)
			}
		}
		before, _ := e.legacyLaunch(c.ticket.ID)
		if before.Attempts != 5 || before.NextAttemptAt != nil {
			t.Fatalf("launch before the enqueue = %+v, want the fifth attempt spent with no next one", before)
		}

		resp := e.enqueueLegacyLaunch(c.ticket.ID, c.adminToken)
		if resp.Status != http.StatusConflict || resp.Body["error"] != "O lançamento está com erro. Use Tentar de novo." {
			t.Fatalf("enqueue of the exhausted transient failure: status %d, body %v", resp.Status, resp.Body)
		}
		after, _ := e.legacyLaunch(c.ticket.ID)
		if after.Status != db.LegacyLaunchStatusFailed || after.Attempts != before.Attempts ||
			after.ErrorReason == nil || *after.ErrorReason != reason || after.ClaimedAt != nil {
			t.Fatalf("launch after the refusal = %+v, want it untouched", after)
		}
	})

	t.Run("claimed by the robot", func(t *testing.T) {
		t.Parallel()
		c := queuedLegacyLaunch(t)
		e := c.e
		claim := e.claimLegacyLaunch()
		if claim.TicketID != c.ticket.ID {
			t.Fatalf("claimed ticket = %d, want %d", claim.TicketID, c.ticket.ID)
		}
		before, _ := e.legacyLaunch(c.ticket.ID)

		resp := e.enqueueLegacyLaunch(c.ticket.ID, c.adminToken)
		if resp.Status != http.StatusConflict || resp.Body["error"] != "Este chamado está sendo lançado no sistema legado agora. Tente de novo em alguns minutos." {
			t.Fatalf("enqueue while claimed: status %d, body %v", resp.Status, resp.Body)
		}
		after, _ := e.legacyLaunch(c.ticket.ID)
		if after.Status != db.LegacyLaunchStatusPending || after.Attempts != before.Attempts ||
			after.ClaimedAt == nil || !after.ClaimedAt.Equal(*before.ClaimedAt) {
			t.Fatalf("launch after the refusal = %+v, want the claim untouched", after)
		}
	})
}

func TestEnqueueLegacyLaunchWithTheQueuePaused(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	e := c.e
	c.configureLegacyMappings()
	e.pauseAutomaticLaunch(t, "Legado fora do ar.", 3)

	if resp := e.enqueueLegacyLaunch(c.ticket.ID, c.adminToken); resp.Status != http.StatusNoContent {
		t.Fatalf("enqueue while paused: status %d, body %v", resp.Status, resp.Body)
	}
	if launch, ok := e.legacyLaunch(c.ticket.ID); !ok || launch.Status != db.LegacyLaunchStatusPending {
		t.Fatalf("launch while paused = %+v, want pending", launch)
	}
	if status, _ := e.robotNext(t); status != http.StatusNoContent {
		t.Fatalf("robot next while paused: status %d, want 204", status)
	}

	settings := e.legacyLaunchSettings(c.adminToken)
	if settings.Body["paused"] != true || settings.Body["pausedReason"] != "Legado fora do ar." ||
		settings.Body["consecutiveFailures"] != float64(3) {
		t.Fatalf("settings after the enqueue = %v, want the pause untouched", settings.Body)
	}

	if resp := e.updateLegacyLaunchSettings(c.adminToken, map[string]any{"resume": true}); resp.Status != http.StatusOK {
		t.Fatalf("resume: status %d, body %v", resp.Status, resp.Body)
	}
	status, reservation := e.robotNext(t)
	if status != http.StatusOK || reservation == nil || reservation["protocol"] != c.ticket.Protocol {
		t.Fatalf("robot next after the resume: status %d, reservation %v", status, reservation)
	}
}

func TestEnqueueLegacyLaunchTwiceAtOnceKeepsOneLaunch(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	e := c.e

	statuses := make([]int, 2)
	errs := make([]error, 2)
	var wg sync.WaitGroup
	for i := range statuses {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			statuses[i], errs[i] = e.enqueueLegacyLaunchRaw(c.ticket.ID, c.adminToken)
		}(i)
	}
	wg.Wait()

	for i, err := range errs {
		if err != nil {
			t.Fatalf("enqueue %d: %v", i, err)
		}
		if statuses[i] != http.StatusNoContent {
			t.Fatalf("enqueue %d: status %d, want 204", i, statuses[i])
		}
	}
	if n := e.legacyLaunchCount(c.ticket.ID); n != 1 {
		t.Fatalf("launches = %d, want 1", n)
	}
}

func TestEnqueueLegacyLaunchNotFound(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	if resp := c.e.enqueueLegacyLaunch(999999999, c.adminToken); resp.Status != http.StatusNotFound || resp.Body["error"] != "Chamado não encontrado." {
		t.Fatalf("enqueue of a missing ticket: status %d, body %v", resp.Status, resp.Body)
	}
}

func TestEnqueueLegacyLaunchWithoutTheRobot(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	c.e.TicketService.SetLegacyRobot("http://127.0.0.1:1", testapi.LegacyRobotToken)

	if resp := c.e.enqueueLegacyLaunch(c.ticket.ID, c.adminToken); resp.Status != http.StatusNoContent {
		t.Fatalf("enqueue with the robot down: status %d, body %v", resp.Status, resp.Body)
	}
	c.e.TicketService.Wait()
	if launch, ok := c.e.legacyLaunch(c.ticket.ID); !ok || launch.Status != db.LegacyLaunchStatusPending {
		t.Fatalf("launch after the failed wake = %+v, want pending", launch)
	}
}
