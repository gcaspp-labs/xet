package helpdesk_test

import (
	"context"
	"net/http"
	"reflect"
	"slices"
	"sync/atomic"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/testapi"
)

type legacyLaunchFixture struct {
	status       string
	claimedAt    *time.Time
	legacyNumber *string
	launchedAt   *time.Time
	errorKind    *string
	errorReason  *string
	markedBy     *int64
	markedAt     *time.Time
}

func (e *testEnv) insertLegacyLaunch(ticketID int64, f legacyLaunchFixture) {
	e.T.Helper()
	if _, err := e.Pool.Exec(e.T.Context(), `
		insert into legacy_launches (ticket_id, status, claimed_at, claim_id, legacy_number, launched_at, error_kind, error_reason,
		    marked_by_id, marked_at)
		values ($1, $2::legacy_launch_status, $3::timestamptz,
		    case when $3::timestamptz is null then null else gen_random_uuid() end,
		    $4, $5, $6::legacy_launch_error, $7, $8, $9)`,
		ticketID, f.status, f.claimedAt, f.legacyNumber, f.launchedAt, f.errorKind, f.errorReason, f.markedBy, f.markedAt); err != nil {
		e.T.Fatal(err)
	}
}

func pageRow(t *testing.T, items []map[string]any, protocol string) map[string]any {
	t.Helper()
	for _, item := range items {
		if item["protocol"] == protocol {
			return item
		}
	}
	t.Fatalf("protocol %s is not in the page", protocol)
	return nil
}

func legacyLaunchBlock(t *testing.T, items []map[string]any, protocol string) map[string]any {
	t.Helper()
	block, ok := pageRow(t, items, protocol)["legacyLaunch"].(map[string]any)
	if !ok {
		t.Fatalf("%s: legacyLaunch = %v, want a block", protocol, pageRow(t, items, protocol)["legacyLaunch"])
	}
	return block
}

func TestClosedTicketsLegacyLaunchStateOnEachRow(t *testing.T) {
	t.Parallel()
	c := newClosedList(t)
	e := c.e
	at := time.Now().UTC().Truncate(time.Second)

	e.insertLegacyLaunch(c.closedToday, legacyLaunchFixture{status: "pending"})
	e.insertLegacyLaunch(c.closedYesterday, legacyLaunchFixture{status: "pending", claimedAt: &at})
	e.insertLegacyLaunch(c.rhDone, legacyLaunchFixture{status: "launched", legacyNumber: ptr("4701"), launchedAt: &at})
	failed := e.insertClosed(closedTicket{
		protocol: "9001-000010", closureType: "resolved", sector: c.sector.ID, contact: c.maria, organization: &c.org,
		assignee: c.ana.ID, subject: "Licença", modules: c.modules[:1], closedAt: dayStart(t, 0).Add(4 * time.Hour),
	})
	e.insertLegacyLaunch(failed, legacyLaunchFixture{
		status: "failed", errorKind: ptr("unavailable"), errorReason: ptr("O legado ficou fora do ar"),
	})
	e.insertClosed(closedTicket{
		protocol: "9001-000011", closureType: "resolved", sector: c.sector.ID, contact: c.maria, organization: &c.org,
		assignee: c.ana.ID, subject: "Férias", modules: c.modules[:1], closedAt: dayStart(t, 0).Add(5 * time.Hour),
	})
	if _, err := e.Pool.Exec(t.Context(), `
		insert into tickets (protocol, sector_id, contact_id, assignee_id, status,
		    arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, merged_into_ticket_id, channel)
		values ('9001-000012', $1, $2, $3, 'closed', now() - interval '2 days', now() - interval '2 days',
		    now() - interval '2 days', now(), now(), $3, 'merged', $4, 'whatsapp')`,
		c.sector.ID, c.maria, c.ana.ID, c.rhNext); err != nil {
		t.Fatal(err)
	}

	admin := e.DoPageItems("/api/closed-tickets", c.adminToken)
	for protocol, state := range map[string]string{
		"9001-000001": "queued",
		"9001-000002": "sending",
		"9001-000005": "launched",
		"9001-000010": "failed",
		"9001-000011": "notSent",
		"9001-000003": "notApplicable",
		"9001-000004": "notApplicable",
		"9001-000012": "notApplicable",
	} {
		if block := legacyLaunchBlock(t, admin, protocol); block["state"] != state {
			t.Errorf("%s: state = %v, want %s", protocol, block["state"], state)
		}
	}

	launched := legacyLaunchBlock(t, admin, "9001-000005")
	if launched["legacyNumber"] != "4701" || launched["launchedAt"] == nil || launched["errorReason"] != nil {
		t.Errorf("launched = %v", launched)
	}
	failedBlock := legacyLaunchBlock(t, admin, "9001-000010")
	if failedBlock["errorReason"] != "O legado ficou fora do ar" || failedBlock["legacyNumber"] != nil || failedBlock["launchedAt"] != nil {
		t.Errorf("failed = %v", failedBlock)
	}
	if failedBlock["canRetry"] != true {
		t.Errorf("admin failed: canRetry = %v, want true", failedBlock["canRetry"])
	}
	if launched["canRetry"] != false {
		t.Errorf("launched: canRetry = %v, want false", launched["canRetry"])
	}
	for _, protocol := range []string{"9001-000001", "9001-000002", "9001-000011", "9001-000003", "9001-000004", "9001-000012"} {
		if block := legacyLaunchBlock(t, admin, protocol); block["legacyNumber"] != nil || block["launchedAt"] != nil || block["errorReason"] != nil {
			t.Errorf("%s: fields = %v, want all null", protocol, block)
		}
	}

	sup := e.DoPageItems("/api/closed-tickets", c.supToken)
	if block := legacyLaunchBlock(t, sup, "9001-000001"); block["state"] != "queued" {
		t.Errorf("supervisor queued = %v", block)
	}
	if block := legacyLaunchBlock(t, sup, "9001-000003"); block["state"] != "notApplicable" {
		t.Errorf("supervisor cancelled = %v", block)
	}

	for protocol, state := range map[string]string{
		"9001-000001": "queued",
		"9001-000004": "notApplicable",
		"9001-000010": "failed",
		"9001-000011": "notSent",
		"9001-000012": "notApplicable",
	} {
		if block := legacyLaunchBlock(t, e.DoPageItems("/api/closed-tickets", c.anaToken), protocol); block["state"] != state {
			t.Errorf("%s: attendant legacyLaunch = %v, want %s", protocol, block, state)
		}
	}
	if block := legacyLaunchBlock(t, e.DoPageItems("/api/closed-tickets", c.anaToken), "9001-000010"); block["canRetry"] != true {
		t.Errorf("attendant who closed: canRetry = %v, want true", block["canRetry"])
	}
	for _, protocol := range []string{"9001-000002", "9001-000003"} {
		for _, item := range e.DoPageItems("/api/closed-tickets", c.anaToken) {
			if item["protocol"] == protocol && item["legacyLaunch"] != nil {
				t.Errorf("%s: attendant legacyLaunch = %v, want null: another attendant closed it", protocol, item["legacyLaunch"])
			}
		}
	}
	for _, item := range e.DoPageItems("/api/closed-tickets", c.biaToken) {
		block, _ := item["legacyLaunch"].(map[string]any)
		if item["protocol"] == "9001-000002" {
			if block == nil || block["state"] != "sending" {
				t.Errorf("%s: attendant legacyLaunch = %v, want the sending state", item["protocol"], item["legacyLaunch"])
			}
			continue
		}
		if block != nil {
			t.Errorf("%s: legacyLaunch = %v, want null: another attendant closed it", item["protocol"], block)
		}
	}

	e.User("rh-sup@exemplo.com", db.UserRoleSupervisor, &c.rh)
	rhSupToken := e.Login("rh-sup@exemplo.com", testPassword)
	rhItems := e.DoPageItems("/api/closed-tickets", rhSupToken)
	if len(rhItems) != 1 || rhItems[0]["protocol"] != "9001-000005" {
		t.Fatalf("rh supervisor page = %v", rhItems)
	}
	if block := legacyLaunchBlock(t, rhItems, "9001-000005"); block["state"] != "launched" {
		t.Errorf("rh supervisor launched = %v", block)
	}
}

func withoutLegacyLaunch(items []map[string]any) []map[string]any {
	out := make([]map[string]any, len(items))
	for i, item := range items {
		copied := make(map[string]any, len(item))
		for key, value := range item {
			if key != "legacyLaunch" {
				copied[key] = value
			}
		}
		out[i] = copied
	}
	return out
}

func TestClosedTicketsLegacyLaunchKeepsThePageIdentical(t *testing.T) {
	t.Parallel()
	c := newClosedList(t)
	e := c.e
	paths := []string{
		"/api/closed-tickets",
		"/api/closed-tickets?q=resolvido",
		"/api/closed-tickets?sort=contact&direction=asc",
		"/api/closed-tickets?period=30d",
		"/api/closed-tickets?page=1&sort=subject&direction=desc",
	}
	before := map[string][]map[string]any{}
	totals := map[string]any{}
	for _, path := range paths {
		items, resp := e.DoPage(path, c.adminToken)
		before[path] = withoutLegacyLaunch(items)
		totals[path] = resp.Body["total"]
	}

	at := time.Now().UTC().Truncate(time.Second)
	e.insertLegacyLaunch(c.closedToday, legacyLaunchFixture{status: "pending"})
	e.insertLegacyLaunch(c.closedYesterday, legacyLaunchFixture{status: "launched", legacyNumber: ptr("4702"), launchedAt: &at})
	e.insertLegacyLaunch(c.rhDone, legacyLaunchFixture{
		status: "failed", errorKind: ptr("mapping_missing"), errorReason: ptr("Órgão sem Código no legado: Prefeitura de Campinas"),
	})

	for _, path := range paths {
		items, resp := e.DoPage(path, c.adminToken)
		if resp.Body["total"] != totals[path] {
			t.Errorf("%s: total = %v, want %v", path, resp.Body["total"], totals[path])
		}
		if got := withoutLegacyLaunch(items); !reflect.DeepEqual(got, before[path]) {
			t.Errorf("%s: page changed with launches", path)
		}
	}

	items, _ := e.DoPage("/api/closed-tickets", c.adminToken)
	for protocol, state := range map[string]string{"9001-000001": "queued", "9001-000002": "launched", "9001-000005": "failed"} {
		if block := legacyLaunchBlock(t, items, protocol); block["state"] != state {
			t.Errorf("%s: state = %v, want %s", protocol, block["state"], state)
		}
	}
}

type queryCounter struct {
	total atomic.Int64
}

func (c *queryCounter) TraceQueryStart(ctx context.Context, _ *pgx.Conn, _ pgx.TraceQueryStartData) context.Context {
	c.total.Add(1)
	return ctx
}

func (c *queryCounter) TraceQueryEnd(context.Context, *pgx.Conn, pgx.TraceQueryEndData) {}

func TestClosedTicketsLegacyLaunchPageHasNoQueryPerRow(t *testing.T) {
	t.Parallel()
	c := newClosedList(t)
	e := c.e

	if _, err := e.Pool.Exec(t.Context(), `
		insert into tickets (protocol, sector_id, contact_id, organization_id, status, assignee_id,
		    arrived_at, started_at, ended_at, closed_at, closed_by_id, closure_type, subject, resolution)
		select '9800-' || lpad(n::text, 6, '0'), $1::bigint, $2, $3, 'closed', $4,
		    now() - interval '10 days', now() - interval '10 days', now() - interval '1 hour',
		    now() - (100 - n) * interval '1 minute', $4, 'resolved', 'Assunto', 'Resolvido'
		from generate_series(1, 20) n`, c.sector.ID, c.maria, c.org, c.ana.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := e.Pool.Exec(t.Context(), `
		insert into legacy_launches (ticket_id, status, next_attempt_at)
		select id, 'pending', now() from tickets where protocol like '9800-%'`); err != nil {
		t.Fatal(err)
	}

	cfg := e.Pool.Config()
	counter := &queryCounter{}
	cfg.ConnConfig.Tracer = counter
	traced, err := pgxpool.NewWithConfig(t.Context(), cfg)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(traced.Close)
	view := startServerWith(t, traced, testapi.Options{WithoutTranscriber: true})

	counter.total.Store(0)
	full, _ := view.DoPage("/api/closed-tickets", c.adminToken)
	if len(full) != 20 {
		t.Fatalf("page = %d rows, want 20", len(full))
	}
	fullQueries := counter.total.Load()

	counter.total.Store(0)
	one, _ := view.DoPage("/api/closed-tickets?q=9001-000003", c.adminToken)
	if len(one) != 1 {
		t.Fatalf("filtered page = %d rows, want 1", len(one))
	}
	oneQueries := counter.total.Load()

	if fullQueries != oneQueries {
		t.Fatalf("a page of 20 runs %d queries and a page of 1 runs %d: there is a query per row", fullQueries, oneQueries)
	}
	if fullQueries < 2 || fullQueries > 4 {
		t.Fatalf("a page of 20 runs %d queries, want the session and the page only", fullQueries)
	}
}

func sortedStrings(values []string) []string {
	out := slices.Clone(values)
	slices.Sort(out)
	return out
}

func TestClosedTicketsLegacyStatusFilter(t *testing.T) {
	t.Parallel()
	c := newClosedList(t)
	e := c.e
	at := time.Now().UTC().Truncate(time.Second)

	e.insertLegacyLaunch(c.closedToday, legacyLaunchFixture{status: "pending"})
	e.insertLegacyLaunch(c.closedYesterday, legacyLaunchFixture{status: "pending", claimedAt: &at})
	e.insertLegacyLaunch(c.rhDone, legacyLaunchFixture{status: "launched", legacyNumber: ptr("4701"), launchedAt: &at})
	e.insertClosed(closedTicket{
		protocol: "9001-000010", closureType: "resolved", sector: c.sector.ID, contact: c.maria, organization: &c.org,
		assignee: c.ana.ID, subject: "Licença", modules: c.modules[:1], closedAt: dayStart(t, 0).Add(4 * time.Hour),
	})
	e.insertClosed(closedTicket{
		protocol: "9001-000011", closureType: "resolved", sector: c.sector.ID, contact: c.joao, organization: &c.org,
		assignee: c.bia, subject: "Férias", modules: c.modules[:1], closedAt: dayStart(t, 0).Add(5 * time.Hour),
	})
	failed := e.insertClosed(closedTicket{
		protocol: "9001-000012", closureType: "resolved", sector: c.sector.ID, contact: c.maria, organization: &c.org,
		assignee: c.ana.ID, subject: "Ponto", modules: c.modules[:1], closedAt: dayStart(t, 0).Add(6 * time.Hour),
	})
	if _, err := e.Pool.Exec(t.Context(), `
		insert into tickets (protocol, sector_id, contact_id, organization_id, assignee_id, status,
		    arrived_at, assigned_at, started_at, ended_at, closed_at, closed_by_id, closure_type, merged_into_ticket_id, channel)
		values ('9001-000013', $1, $2, $3, $4, 'closed', now() - interval '2 days', now() - interval '2 days',
		    now() - interval '2 days', $5, $5, $4, 'merged', $6, 'whatsapp')`,
		c.sector.ID, c.maria, c.org, c.ana.ID, dayStart(t, 0).Add(7*time.Hour), c.rhNext); err != nil {
		t.Fatal(err)
	}
	manual := e.insertClosed(closedTicket{
		protocol: "9001-000014", closureType: "resolved", sector: c.sector.ID, contact: c.joao, organization: &c.org,
		assignee: c.bia, subject: "Adicional", modules: c.modules[:1], closedAt: dayStart(t, 0).Add(8 * time.Hour),
	})
	e.insertLegacyLaunch(manual, legacyLaunchFixture{
		status: "manual", legacyNumber: ptr("4754"), markedBy: &c.bia, markedAt: &at,
	})
	e.insertLegacyLaunch(failed, legacyLaunchFixture{
		status: "failed", errorKind: ptr("unavailable"), errorReason: ptr("O legado ficou fora do ar"),
	})

	expectSet := func(token, query string, want ...string) {
		t.Helper()
		if got := sortedStrings(c.protocols(token, query)); !slices.Equal(got, sortedStrings(want)) {
			t.Errorf("%s: protocols %v, want %v", query, got, want)
		}
	}

	for state, want := range map[string][]string{
		"queued":        {"9001-000001"},
		"sending":       {"9001-000002"},
		"launched":      {"9001-000005"},
		"manual":        {"9001-000014"},
		"failed":        {"9001-000012"},
		"notSent":       {"9001-000010", "9001-000011"},
		"notApplicable": {"9001-000003", "9001-000004", "9001-000013"},
	} {
		expectSet(c.adminToken, qs("legacyStatus", state), want...)
		for _, item := range e.DoPageItems("/api/closed-tickets"+qs("legacyStatus", state), c.adminToken) {
			block, _ := item["legacyLaunch"].(map[string]any)
			if block == nil || block["state"] != state {
				t.Errorf("%s: %v has legacyLaunch %v", state, item["protocol"], item["legacyLaunch"])
			}
		}
	}

	_, resp := e.DoPage("/api/closed-tickets"+qs("legacyStatus", "failed,notSent"), c.adminToken)
	if resp.Body["total"] != float64(3) {
		t.Errorf("total = %v, want 3", resp.Body["total"])
	}
	expectSet(c.adminToken, "?legacyStatus=failed&legacyStatus=notSent", "9001-000012", "9001-000010", "9001-000011")
	expectSet(c.adminToken, qs("legacyStatus", "failed,notSent,launched"), "9001-000012", "9001-000010", "9001-000011", "9001-000005")
	expectSet(c.adminToken, "", "9001-000014", "9001-000013", "9001-000012", "9001-000011", "9001-000010",
		"9001-000005", "9001-000004", "9001-000003", "9001-000002", "9001-000001")
	expectSet(c.adminToken, qs("legacyStatus", ""), "9001-000014", "9001-000013", "9001-000012", "9001-000011",
		"9001-000010", "9001-000005", "9001-000004", "9001-000003", "9001-000002", "9001-000001")

	expectSet(c.supToken, qs("legacyStatus", "failed,notSent"), "9001-000012", "9001-000010", "9001-000011")
	expectSet(c.supToken, qs("legacyStatus", "launched"))
	expectSet(c.supToken, qs("legacyStatus", "notApplicable", "subject", "licen"))

	expectSet(c.anaToken, qs("legacyStatus", "failed"), "9001-000012")
	expectSet(c.anaToken, qs("legacyStatus", "sending"))
	expectSet(c.anaToken, qs("legacyStatus", "manual"))
	expectSet(c.anaToken, qs("legacyStatus", "notApplicable"), "9001-000004", "9001-000013")
	expectSet(c.biaToken, qs("legacyStatus", "manual"), "9001-000014")
	expectSet(c.biaToken, qs("legacyStatus", "notSent"), "9001-000011")
	expectSet(c.biaToken, qs("legacyStatus", "failed"))

	for _, token := range []string{c.adminToken, c.supToken, c.anaToken} {
		c.refuse(token, qs("legacyStatus", "erro"), http.StatusBadRequest)
		c.refuse(token, qs("legacyStatus", "failed,erro"), http.StatusBadRequest)
	}
}
