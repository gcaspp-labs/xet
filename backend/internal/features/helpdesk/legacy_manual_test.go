package helpdesk_test

import (
	"fmt"
	"net/http"
	"testing"
	"time"

	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
)

func (e *testEnv) markLegacyLaunchManual(ticketID int64, token string, body map[string]any) response {
	e.T.Helper()
	if body == nil {
		body = map[string]any{}
	}
	return e.Do(http.MethodPost, fmt.Sprintf("/api/legacy-launch/%d/manual", ticketID), token, body)
}

func (e *testEnv) unmarkLegacyLaunchManual(ticketID int64, token string) response {
	e.T.Helper()
	return e.Do(http.MethodDelete, fmt.Sprintf("/api/legacy-launch/%d/manual", ticketID), token, nil)
}

func (c legacyLaunchSetup) anotherClosedWithoutLaunch(t *testing.T, msgID, phone string) ticketRow {
	t.Helper()
	e := c.e
	tk := e.queuedTicket(c.sector.ID, msgID, phone)
	if resp := e.assign(tk.ID, c.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("assign %s: status %d, body %v", msgID, resp.Status, resp.Body)
	}
	if resp := e.Do(http.MethodPut, fmt.Sprintf("/api/contacts/%d", tk.ContactID), c.anaToken, map[string]any{
		"name": "João", "phone": phone, "organizationId": c.org, "sectorIds": []int64{c.sector.ID},
	}); resp.Status != http.StatusOK {
		t.Fatalf("register contact %s: status %d, body %v", msgID, resp.Status, resp.Body)
	}
	if resp := e.closeForm(tk.ID, c.anaToken, c.form(c.org)); resp.Status != http.StatusOK {
		t.Fatalf("close %s: status %d, body %v", msgID, resp.Status, resp.Body)
	}
	return tk
}

func TestLegacyLaunchManualMarksTheTicketAndBlocksTheRobot(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	e := c.e

	if resp := e.markLegacyLaunchManual(c.ticket.ID, c.anaToken, map[string]any{"legacyNumber": "7000"}); resp.Status != http.StatusNoContent {
		t.Fatalf("mark as the closer: status %d, body %v", resp.Status, resp.Body)
	}
	launch, ok := e.legacyLaunch(c.ticket.ID)
	if !ok || launch.Status != db.LegacyLaunchStatusManual || launch.LegacyNumber == nil || *launch.LegacyNumber != "7000" {
		t.Fatalf("launch = %+v, want manual 7000", launch)
	}
	if launch.MarkedByID == nil || *launch.MarkedByID != c.ana.ID || launch.MarkedAt == nil {
		t.Fatalf("mark fields = %v/%v, want the closer and the moment", launch.MarkedByID, launch.MarkedAt)
	}
	if launch.Attempts != 0 || launch.ClaimedAt != nil || launch.ClaimID.Valid || launch.NextAttemptAt != nil || launch.ErrorKind.Valid {
		t.Fatalf("launch = %+v, want no attempt, claim or error", launch)
	}

	block, ok := e.detailOf(c.ticket.ID, c.supToken)["legacyLaunch"].(map[string]any)
	if !ok || block["status"] != "manual" || block["legacyNumber"] != "7000" || block["markedAt"] == nil || block["errorReason"] != nil {
		t.Fatalf("detail legacyLaunch = %v, want the manual launch", block)
	}
	if marked := block["markedBy"]; marked == nil {
		t.Fatalf("detail markedBy = %v, want who marked", marked)
	}

	items := e.DoPageItems("/api/closed-tickets", c.adminToken)
	row := legacyLaunchBlock(t, items, c.ticket.Protocol)
	if row["state"] != "manual" || row["legacyNumber"] != "7000" || row["markedAt"] == nil || row["errorReason"] != nil {
		t.Fatalf("listing legacyLaunch = %v, want the manual launch", row)
	}

	status := e.legacyLaunchStatus(c.adminToken)
	if n := countOf(t, status.Body, "launched"); n != 1 {
		t.Fatalf("launched = %d, want the manual launch counted with it", n)
	}
	if n := countOf(t, status.Body, "pending"); n != 0 {
		t.Fatalf("pending = %d, want 0", n)
	}

	if code, _ := e.robotNext(t); code != http.StatusNoContent {
		t.Fatalf("robot next: %d, want 204 without the manual launch", code)
	}
	if n := countOf(t, e.legacyLaunchBatchPreview(c.adminToken, batchSince(1)).Body, "count"); n != 0 {
		t.Fatalf("batch preview = %d, want the manual launch out of the batch", n)
	}
	if resp := e.enqueueLegacyLaunch(c.ticket.ID, c.adminToken); resp.Status != http.StatusConflict {
		t.Fatalf("individual enqueue of the manual launch: status %d, want 409", resp.Status)
	}
	if resp := e.retryLegacyLaunch(c.ticket.ID, c.adminToken); resp.Status != http.StatusConflict {
		t.Fatalf("retry of the manual launch: status %d, want 409", resp.Status)
	}
	if err := helpdesk.EnqueueLegacyLaunch(t.Context(), e.Q, c.ticket.ID); err != nil {
		t.Fatalf("enqueue on an existing manual launch: %v", err)
	}
	after, _ := e.legacyLaunch(c.ticket.ID)
	if after.Status != db.LegacyLaunchStatusManual || after.LegacyNumber == nil || *after.LegacyNumber != "7000" {
		t.Fatalf("launch changed by the robot paths: %+v", after)
	}

	if resp := e.unmarkLegacyLaunchManual(c.ticket.ID, c.biaToken); resp.Status != http.StatusForbidden {
		t.Fatalf("undo as another attendant: status %d, want 403", resp.Status)
	}
	if resp := e.unmarkLegacyLaunchManual(c.ticket.ID, c.anaToken); resp.Status != http.StatusForbidden {
		t.Fatalf("undo as the closer: status %d, want 403", resp.Status)
	}
	if got := e.detailOf(c.ticket.ID, c.supToken)["legacyLaunch"]; got == nil {
		t.Fatal("the refusals changed the manual launch")
	}
	if resp := e.unmarkLegacyLaunchManual(c.ticket.ID, c.supToken); resp.Status != http.StatusNoContent {
		t.Fatalf("undo as the supervisor: status %d, body %v", resp.Status, resp.Body)
	}
	if n := e.legacyLaunchCount(c.ticket.ID); n != 0 {
		t.Fatalf("launches after the undo = %d, want none", n)
	}
	if got := e.detailOf(c.ticket.ID, c.supToken)["legacyLaunch"]; got != nil {
		t.Fatalf("detail after the undo: legacyLaunch = %v, want null", got)
	}
	if block := legacyLaunchBlock(t, e.DoPageItems("/api/closed-tickets", c.adminToken), c.ticket.Protocol); block["state"] != "notSent" {
		t.Fatalf("listing after the undo = %v, want notSent", block)
	}
	if resp := e.unmarkLegacyLaunchManual(c.ticket.ID, c.adminToken); resp.Status != http.StatusConflict {
		t.Fatalf("undo again: status %d, want 409", resp.Status)
	}
}

func TestLegacyLaunchManualFromErrorClearsIt(t *testing.T) {
	t.Parallel()
	c := queuedLegacyLaunch(t)
	e := c.e

	_, reservation := e.robotNext(t)
	if e.robotResult(t, map[string]any{
		"claimId": reservation["claimId"], "outcome": "failed", "errorKind": "login_refused", "errorReason": "Senha expirada.",
	}) != http.StatusNoContent {
		t.Fatal("the robot could not report the failure")
	}

	if resp := e.markLegacyLaunchManual(c.ticket.ID, c.supToken, nil); resp.Status != http.StatusNoContent {
		t.Fatalf("mark the failed launch: status %d, body %v", resp.Status, resp.Body)
	}
	launch, ok := e.legacyLaunch(c.ticket.ID)
	if !ok || launch.Status != db.LegacyLaunchStatusManual {
		t.Fatalf("launch = %+v, want manual", launch)
	}
	if launch.ErrorKind.Valid || launch.ErrorReason != nil || launch.Attempts != 0 || launch.NextAttemptAt != nil {
		t.Fatalf("launch = %+v, want the error and the attempts cleared", launch)
	}
	if launch.LegacyNumber != nil {
		t.Fatalf("number = %v, want none", launch.LegacyNumber)
	}
	if launch.MarkedByID == nil || *launch.MarkedByID != c.e.userID("sup@exemplo.com") {
		t.Fatalf("marked by = %v, want the supervisor", launch.MarkedByID)
	}
}

func TestLegacyLaunchManualRefusals(t *testing.T) {
	t.Parallel()

	t.Run("pending", func(t *testing.T) {
		t.Parallel()
		c := queuedLegacyLaunch(t)
		if resp := c.e.markLegacyLaunchManual(c.ticket.ID, c.adminToken, nil); resp.Status != http.StatusConflict {
			t.Fatalf("mark a pending launch: status %d, want 409", resp.Status)
		}
		if launch, _ := c.e.legacyLaunch(c.ticket.ID); launch.Status != db.LegacyLaunchStatusPending {
			t.Fatalf("launch = %+v, want it untouched", launch)
		}
	})

	t.Run("claimed", func(t *testing.T) {
		t.Parallel()
		c := queuedLegacyLaunch(t)
		c.e.claimLegacyLaunch()
		if resp := c.e.markLegacyLaunchManual(c.ticket.ID, c.adminToken, nil); resp.Status != http.StatusConflict {
			t.Fatalf("mark a claimed launch: status %d, want 409", resp.Status)
		}
		if launch, _ := c.e.legacyLaunch(c.ticket.ID); launch.Status != db.LegacyLaunchStatusPending || launch.ClaimedAt == nil {
			t.Fatalf("launch = %+v, want it still claimed", launch)
		}
	})

	t.Run("launched", func(t *testing.T) {
		t.Parallel()
		c := queuedLegacyLaunch(t)
		e := c.e
		_, reservation := e.robotNext(t)
		if e.robotResult(t, map[string]any{
			"claimId": reservation["claimId"], "outcome": "launched", "legacyNumber": "8000",
		}) != http.StatusNoContent {
			t.Fatal("the robot could not report the launch")
		}
		if resp := e.markLegacyLaunchManual(c.ticket.ID, c.adminToken, nil); resp.Status != http.StatusConflict {
			t.Fatalf("mark a launched ticket: status %d, want 409", resp.Status)
		}
		if launch, _ := e.legacyLaunch(c.ticket.ID); launch.Status != db.LegacyLaunchStatusLaunched || *launch.LegacyNumber != "8000" {
			t.Fatalf("launch = %+v, want it untouched", launch)
		}
	})

	t.Run("already manual", func(t *testing.T) {
		t.Parallel()
		c := newLegacyLaunchSetup(t)
		if resp := c.e.markLegacyLaunchManual(c.ticket.ID, c.anaToken, nil); resp.Status != http.StatusNoContent {
			t.Fatalf("first mark: status %d, body %v", resp.Status, resp.Body)
		}
		if resp := c.e.markLegacyLaunchManual(c.ticket.ID, c.adminToken, map[string]any{"legacyNumber": "9000"}); resp.Status != http.StatusConflict {
			t.Fatalf("second mark: status %d, want 409", resp.Status)
		}
		if launch, _ := c.e.legacyLaunch(c.ticket.ID); launch.LegacyNumber != nil {
			t.Fatalf("launch = %+v, want the first mark kept", launch)
		}
	})

	t.Run("number already in another launch", func(t *testing.T) {
		t.Parallel()
		c := newLegacyLaunchSetup(t)
		e := c.e
		second := c.anotherClosedWithoutLaunch(t, "MSG-700", "5511912340700")
		if resp := e.markLegacyLaunchManual(c.ticket.ID, c.anaToken, map[string]any{"legacyNumber": "7100"}); resp.Status != http.StatusNoContent {
			t.Fatalf("mark the first: status %d, body %v", resp.Status, resp.Body)
		}
		if resp := e.markLegacyLaunchManual(second.ID, c.anaToken, map[string]any{"legacyNumber": "7100"}); resp.Status != http.StatusConflict {
			t.Fatalf("mark with a number in use: status %d, want 409", resp.Status)
		}
		if n := e.legacyLaunchCount(second.ID); n != 0 {
			t.Fatalf("launches of the second ticket = %d, want nothing written", n)
		}
		if block := legacyLaunchBlock(t, e.DoPageItems("/api/closed-tickets", c.adminToken), second.Protocol); block["state"] != "notSent" {
			t.Fatalf("second ticket state = %v, want notSent", block["state"])
		}
	})
}

func TestLegacyLaunchManualWhoCanMark(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	e := c.e

	other := e.Sector("Outro setor")
	e.User("sup-outro@exemplo.com", db.UserRoleSupervisor, &other.ID)
	otherSup := e.Login("sup-outro@exemplo.com", testPassword)

	if resp := e.markLegacyLaunchManual(c.ticket.ID, c.biaToken, nil); resp.Status != http.StatusForbidden {
		t.Fatalf("mark as another attendant: status %d, want 403", resp.Status)
	}
	if resp := e.markLegacyLaunchManual(c.ticket.ID, otherSup, nil); resp.Status != http.StatusForbidden {
		t.Fatalf("mark as a supervisor of another sector: status %d, want 403", resp.Status)
	}
	if n := e.legacyLaunchCount(c.ticket.ID); n != 0 {
		t.Fatalf("launches after the refusals = %d, want none", n)
	}

	for name, token := range map[string]string{"supervisor": c.supToken, "administrator": c.adminToken} {
		if resp := e.markLegacyLaunchManual(c.ticket.ID, token, nil); resp.Status != http.StatusNoContent {
			t.Fatalf("mark as the %s: status %d, body %v", name, resp.Status, resp.Body)
		}
		if resp := e.unmarkLegacyLaunchManual(c.ticket.ID, token); resp.Status != http.StatusNoContent {
			t.Fatalf("undo as the %s: status %d, body %v", name, resp.Status, resp.Body)
		}
	}
}

func TestLegacyLaunchManualOnANotEligibleTicket(t *testing.T) {
	t.Parallel()
	c := newConversation(t)
	e := c.e
	if resp := e.cancel(c.ticket.ID, c.biaToken, "Golpe."); resp.Status != http.StatusOK {
		t.Fatalf("cancel: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.markLegacyLaunchManual(c.ticket.ID, c.adminToken, nil); resp.Status != http.StatusConflict {
		t.Fatalf("mark a cancelled ticket: status %d, want 409", resp.Status)
	}
	if n := e.legacyLaunchCount(c.ticket.ID); n != 0 {
		t.Fatalf("launches of the cancelled ticket = %d, want none", n)
	}
}

func TestLegacyLaunchManualMarkedAtIsTheMoment(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	before := time.Now().Add(-time.Minute)
	if resp := c.e.markLegacyLaunchManual(c.ticket.ID, c.anaToken, nil); resp.Status != http.StatusNoContent {
		t.Fatalf("mark: status %d, body %v", resp.Status, resp.Body)
	}
	launch, _ := c.e.legacyLaunch(c.ticket.ID)
	if launch.MarkedAt == nil || launch.MarkedAt.Before(before) || launch.MarkedAt.After(time.Now().Add(time.Minute)) {
		t.Fatalf("marked at = %v, want now", launch.MarkedAt)
	}
}

// waitLegacyLaunchInsertBlocked waits until some transaction of this test
// database is waiting for a lock, which is the mark stuck on the insert while
// another launch for the same ticket is still uncommitted.
func waitLegacyLaunchInsertBlocked(t *testing.T, e *testEnv) {
	t.Helper()
	deadline := time.Now().Add(10 * time.Second)
	for {
		var waiting bool
		if err := e.Pool.QueryRow(t.Context(), `
			select exists (
				select 1
				from pg_locks l
				join pg_stat_activity a on a.pid = l.pid
				where not l.granted and a.datname = current_database()
			)`).Scan(&waiting); err != nil {
			t.Fatal(err)
		}
		if waiting {
			return
		}
		if time.Now().After(deadline) {
			t.Fatal("the mark never reached the insert of the launch")
		}
		time.Sleep(10 * time.Millisecond)
	}
}

func TestLegacyLaunchManualRefusesTheLaunchCreatedDuringTheMark(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchSetup(t)
	e := c.e
	ctx := t.Context()

	// A launch that another path (robot, batch or individual enqueue) created
	// and has not committed yet: the mark reads no row and races the insert.
	tx, err := e.Pool.Begin(ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := tx.Exec(ctx, "insert into legacy_launches (ticket_id, status) values ($1, 'pending')", c.ticket.ID); err != nil {
		t.Fatal(err)
	}

	mark := make(chan response, 1)
	go func() {
		mark <- e.markLegacyLaunchManual(c.ticket.ID, c.anaToken, map[string]any{"legacyNumber": "7300"})
	}()
	waitLegacyLaunchInsertBlocked(t, e)
	if err := tx.Commit(ctx); err != nil {
		t.Fatal(err)
	}

	resp := <-mark
	if resp.Status != http.StatusConflict {
		t.Fatalf("mark that lost the insert race: status %d, body %v, want 409", resp.Status, resp.Body)
	}
	launch, ok := e.legacyLaunch(c.ticket.ID)
	if !ok || launch.Status != db.LegacyLaunchStatusPending || launch.LegacyNumber != nil || launch.MarkedByID != nil {
		t.Fatalf("launch after the refused mark = %+v, want the pending launch untouched", launch)
	}
}
