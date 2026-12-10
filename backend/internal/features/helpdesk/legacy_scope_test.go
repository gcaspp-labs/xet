package helpdesk_test

import (
	"fmt"
	"net/http"
	"testing"
	"time"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

func (e *testEnv) legacyLaunchPreviewFor(token string, userID *int64) response {
	e.T.Helper()
	path := "/api/legacy-launch/batch?since=" + batchSince(1)
	if userID != nil {
		path += fmt.Sprintf("&userId=%d", *userID)
	}
	return e.Do(http.MethodGet, path, token, nil)
}

func (e *testEnv) legacyLaunchBatchFor(token string, userID *int64) response {
	e.T.Helper()
	body := map[string]any{"since": batchSince(1)}
	if userID != nil {
		body["userId"] = *userID
	}
	return e.Do(http.MethodPost, "/api/legacy-launch/batch", token, body)
}

func (e *testEnv) legacyLaunchStatusFor(token string, userID *int64) response {
	e.T.Helper()
	path := "/api/legacy-launch/status"
	if userID != nil {
		path += fmt.Sprintf("?userId=%d", *userID)
	}
	return e.Do(http.MethodGet, path, token, nil)
}

type legacyLaunchScope struct {
	conversation
	anaID, biaID, rhUser int64
	anaTicket, biaTicket int64
	rhTicket             int64
}

func newLegacyLaunchScope(t *testing.T) legacyLaunchScope {
	t.Helper()
	c := legacyLaunchScope{conversation: newConversation(t)}
	e := c.e
	c.anaID = e.userID("ana@exemplo.com")
	c.biaID = e.userID("bia@exemplo.com")
	c.rhUser = e.userID("rh@exemplo.com")
	rhSector := *e.userSector("rh@exemplo.com")
	org := e.Organization(c.supToken, "Prefeitura de Sorocaba", "")
	now := time.Now()
	c.anaTicket = e.insertClosed(closedTicket{
		protocol: "9001-200001", closureType: "resolved", sector: c.sector.ID, contact: c.ticket.ContactID,
		organization: &org, assignee: c.anaID, subject: "Ana", closedAt: now.Add(-2 * time.Hour),
	})
	c.biaTicket = e.insertClosed(closedTicket{
		protocol: "9001-200002", closureType: "resolved", sector: c.sector.ID, contact: c.ticket.ContactID,
		organization: &org, assignee: c.biaID, subject: "Bia", closedAt: now.Add(-2 * time.Hour),
	})
	c.rhTicket = e.insertClosed(closedTicket{
		protocol: "9001-200003", closureType: "resolved", sector: rhSector, contact: c.ticket.ContactID,
		organization: &org, assignee: c.rhUser, subject: "RH", closedAt: now.Add(-2 * time.Hour),
	})
	return c
}

func TestLegacyLaunchBatchAndStatusFollowTheProfile(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchScope(t)
	e := c.e

	for name, tc := range map[string]struct {
		token string
		want  int64
	}{
		"attendant who closed one": {c.anaToken, 1},
		"other attendant":          {c.biaToken, 1},
		"supervisor":               {c.supToken, 2},
		"administrator":            {c.adminToken, 3},
	} {
		got := e.legacyLaunchPreviewFor(tc.token, nil)
		if got.Status != http.StatusOK {
			t.Fatalf("%s preview: status %d, body %v", name, got.Status, got.Body)
		}
		if n := countOf(t, got.Body, "count"); n != tc.want {
			t.Errorf("%s preview count = %d, want %d", name, n, tc.want)
		}
	}

	if resp := e.legacyLaunchBatchFor(c.anaToken, nil); resp.Status != http.StatusOK || countOf(t, resp.Body, "created") != 1 {
		t.Fatalf("attendant batch: status %d, body %v", resp.Status, resp.Body)
	}
	if n := e.legacyLaunchCount(c.anaTicket); n != 1 {
		t.Fatalf("the attendant batch did not take her ticket")
	}
	for _, id := range []int64{c.biaTicket, c.rhTicket} {
		if n := e.legacyLaunchCount(id); n != 0 {
			t.Fatalf("the attendant batch took ticket %d", id)
		}
	}

	e.insertLegacyLaunch(c.biaTicket, legacyLaunchFixture{
		status: "failed", errorKind: ptr("field_refused"), errorReason: ptr("Campo recusado."),
	})
	e.insertLegacyLaunch(c.rhTicket, legacyLaunchFixture{
		status: "failed", errorKind: ptr("field_refused"), errorReason: ptr("Campo recusado."),
	})

	type want struct {
		pending, failed, errors int64
	}
	for name, tc := range map[string]struct {
		token string
		want  want
	}{
		"attendant who closed one": {c.anaToken, want{pending: 1}},
		"other attendant":          {c.biaToken, want{failed: 1, errors: 1}},
		"supervisor":               {c.supToken, want{pending: 1, failed: 1, errors: 1}},
		"administrator":            {c.adminToken, want{pending: 1, failed: 2, errors: 2}},
	} {
		got := e.legacyLaunchStatusFor(tc.token, nil)
		if got.Status != http.StatusOK {
			t.Fatalf("%s status: status %d, body %v", name, got.Status, got.Body)
		}
		if n := countOf(t, got.Body, "pending"); n != tc.want.pending {
			t.Errorf("%s pending = %d, want %d", name, n, tc.want.pending)
		}
		if n := countOf(t, got.Body, "failed"); n != tc.want.failed {
			t.Errorf("%s failed = %d, want %d", name, n, tc.want.failed)
		}
		errors, ok := got.Body["errors"].([]any)
		if !ok || int64(len(errors)) != tc.want.errors {
			t.Errorf("%s errors = %v, want %d", name, got.Body["errors"], tc.want.errors)
		}
	}

	if resp := e.retryLegacyLaunch(c.biaTicket, c.anaToken); resp.Status != http.StatusForbidden {
		t.Fatalf("attendant retry: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.retryLegacyLaunch(c.biaTicket, c.supToken); resp.Status != http.StatusNoContent {
		t.Fatalf("supervisor retry: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.enqueueLegacyLaunch(c.biaTicket, c.anaToken); resp.Status != http.StatusForbidden {
		t.Fatalf("attendant enqueue: status %d, body %v", resp.Status, resp.Body)
	}
	if resp := e.enqueueLegacyLaunch(c.biaTicket, c.supToken); resp.Status != http.StatusNoContent {
		t.Fatalf("supervisor enqueue: status %d, body %v", resp.Status, resp.Body)
	}
}

func TestLegacyLaunchManualCountsInsideTheScope(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchScope(t)
	e := c.e
	admin := e.userID("admin@exemplo.com")
	if _, err := e.Pool.Exec(t.Context(), `
		insert into legacy_launches (ticket_id, status, legacy_number, marked_by_id, marked_at)
		values ($1, 'manual', '9001', $2, now()), ($3, 'manual', null, $2, now())`,
		c.rhTicket, admin, c.anaTicket); err != nil {
		t.Fatal(err)
	}

	for name, tc := range map[string]struct {
		token string
		want  int64
	}{
		"attendant who closed one": {c.anaToken, 1},
		"other attendant":          {c.biaToken, 0},
		"supervisor":               {c.supToken, 1},
		"administrator":            {c.adminToken, 2},
	} {
		status := e.legacyLaunchStatusFor(tc.token, nil)
		if status.Status != http.StatusOK {
			t.Fatalf("%s status: status %d, body %v", name, status.Status, status.Body)
		}
		if n := countOf(t, status.Body, "launched"); n != tc.want {
			t.Errorf("%s launched = %d, want %d", name, n, tc.want)
		}
		if n := countOf(t, status.Body, "failed"); n != 0 {
			t.Errorf("%s failed = %d, want 0", name, n)
		}
	}
	if n := countOf(t, e.legacyLaunchPreviewFor(c.adminToken, nil).Body, "count"); n != 1 {
		t.Fatalf("the manual launches are still in the batch count: %d, want 1", n)
	}
	if resp := e.legacyLaunchBatchFor(c.adminToken, nil); resp.Status != http.StatusOK || countOf(t, resp.Body, "created") != 1 {
		t.Fatalf("batch: status %d, body %v", resp.Status, resp.Body)
	}
	for _, ticketID := range []int64{c.rhTicket, c.anaTicket} {
		if launch, ok := e.legacyLaunch(ticketID); !ok || launch.Status != db.LegacyLaunchStatusManual {
			t.Fatalf("the batch changed the manual launch of %d: %+v", ticketID, launch)
		}
	}
	if n := e.legacyLaunchCount(c.biaTicket); n != 1 {
		t.Fatalf("the batch did not take the ticket without a launch")
	}
}

func TestLegacyLaunchUserFilter(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchScope(t)
	e := c.e

	if got := e.legacyLaunchPreviewFor(c.adminToken, &c.anaID); got.Status != http.StatusOK || countOf(t, got.Body, "count") != 1 {
		t.Fatalf("administrator filtered by Ana: status %d, body %v", got.Status, got.Body)
	}
	if got := e.legacyLaunchPreviewFor(c.adminToken, &c.rhUser); got.Status != http.StatusOK || countOf(t, got.Body, "count") != 1 {
		t.Fatalf("administrator filtered by the other sector: status %d, body %v", got.Status, got.Body)
	}
	if got := e.legacyLaunchPreviewFor(c.supToken, &c.biaID); got.Status != http.StatusOK || countOf(t, got.Body, "count") != 1 {
		t.Fatalf("supervisor filtered by Bia: status %d, body %v", got.Status, got.Body)
	}

	var missing int64 = 999999
	for name, tc := range map[string]struct {
		token  string
		userID *int64
	}{
		"supervisor with a user of another sector": {c.supToken, &c.rhUser},
		"supervisor with an unknown user":          {c.supToken, &missing},
		"administrator with an unknown user":       {c.adminToken, &missing},
		"attendant with a user filter":             {c.anaToken, &c.biaID},
		"attendant with his own user filter":       {c.anaToken, &c.anaID},
	} {
		if got := e.legacyLaunchPreviewFor(tc.token, tc.userID); got.Status != http.StatusForbidden {
			t.Errorf("%s preview: status %d, want 403", name, got.Status)
		}
		if got := e.legacyLaunchStatusFor(tc.token, tc.userID); got.Status != http.StatusForbidden {
			t.Errorf("%s status: status %d, want 403", name, got.Status)
		}
		if got := e.legacyLaunchBatchFor(tc.token, tc.userID); got.Status != http.StatusForbidden {
			t.Errorf("%s batch: status %d, want 403", name, got.Status)
		}
	}
	if n := e.legacyLaunchCount(c.biaTicket); n != 0 {
		t.Fatalf("a refused batch created a launch")
	}

	if resp := e.legacyLaunchBatchFor(c.adminToken, &c.anaID); resp.Status != http.StatusOK || countOf(t, resp.Body, "created") != 1 {
		t.Fatalf("administrator batch filtered by Ana: status %d, body %v", resp.Status, resp.Body)
	}
	if n := e.legacyLaunchCount(c.anaTicket); n != 1 {
		t.Fatalf("the filtered batch did not take Ana's ticket")
	}
	if n := e.legacyLaunchCount(c.biaTicket); n != 0 {
		t.Fatalf("the filtered batch took Bia's ticket")
	}

	e.insertLegacyLaunch(c.biaTicket, legacyLaunchFixture{
		status: "failed", errorKind: ptr("field_refused"), errorReason: ptr("Campo recusado."),
	})
	status := e.legacyLaunchStatusFor(c.supToken, &c.biaID)
	if status.Status != http.StatusOK {
		t.Fatalf("supervisor status filtered by Bia: status %d, body %v", status.Status, status.Body)
	}
	if n := countOf(t, status.Body, "failed"); n != 1 {
		t.Fatalf("supervisor filtered failed = %d, want 1", n)
	}
	if errors, ok := status.Body["errors"].([]any); !ok || len(errors) != 1 {
		t.Fatalf("supervisor filtered errors = %v, want Bia's only", status.Body["errors"])
	}
	if n := countOf(t, e.legacyLaunchStatusFor(c.supToken, &c.anaID).Body, "failed"); n != 0 {
		t.Fatalf("supervisor filtered by Ana sees Bia's error")
	}
}

func TestLegacyLaunchFilterUsersRoute(t *testing.T) {
	t.Parallel()
	c := newLegacyLaunchScope(t)
	e := c.e

	if _, err := e.Pool.Exec(t.Context(), `update users set active = false where email = 'bia@exemplo.com'`); err != nil {
		t.Fatal(err)
	}

	type filterUser struct {
		id     int64
		active bool
	}
	users := func(token string) map[string]filterUser {
		t.Helper()
		out := map[string]filterUser{}
		for _, row := range e.DoList(http.MethodGet, "/api/legacy-launch/users", token) {
			active, ok := row["active"].(bool)
			if !ok {
				t.Fatalf("user %v without active flag: %v", row["name"], row)
			}
			out[row["name"].(string)] = filterUser{id: int64(row["id"].(float64)), active: active}
		}
		return out
	}

	admin := users(c.adminToken)
	for _, email := range []string{"ana@exemplo.com", "bia@exemplo.com", "sup@exemplo.com", "admin@exemplo.com", "rh@exemplo.com"} {
		if _, ok := admin[email]; !ok {
			t.Errorf("administrator list without %s: %v", email, admin)
		}
	}
	if admin["bia@exemplo.com"].active {
		t.Errorf("inactive user came as active: %v", admin["bia@exemplo.com"])
	}
	if !admin["ana@exemplo.com"].active {
		t.Errorf("active user came as inactive: %v", admin["ana@exemplo.com"])
	}
	supervisor := users(c.supToken)
	if len(supervisor) != 3 || supervisor["ana@exemplo.com"].id == 0 || supervisor["bia@exemplo.com"].id == 0 || supervisor["sup@exemplo.com"].id == 0 {
		t.Errorf("supervisor list = %v, want the users of his sector", supervisor)
	}
	if !supervisor["ana@exemplo.com"].active || supervisor["bia@exemplo.com"].active || !supervisor["sup@exemplo.com"].active {
		t.Errorf("supervisor list active flags = %v", supervisor)
	}
	if _, ok := supervisor["rh@exemplo.com"]; ok {
		t.Errorf("supervisor list has a user of another sector: %v", supervisor)
	}
	if resp := e.Do(http.MethodGet, "/api/legacy-launch/users", c.anaToken, nil); resp.Status != http.StatusForbidden {
		t.Fatalf("attendant users: status %d, want 403", resp.Status)
	}
}
