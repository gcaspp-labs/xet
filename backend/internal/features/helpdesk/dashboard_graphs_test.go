package helpdesk_test

import (
	"fmt"
	"net/http"
	"net/url"
	"testing"
	"time"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

type volumePoint struct {
	at            time.Time
	arrived, left int
}

type ringSlice struct {
	kind, user, sector string
	userID, sectorID   int64
	count, percent     int
}

func (d *dashboardFixture) graphs(token string, query url.Values) map[string]any {
	d.e.T.Helper()
	resp := d.e.Do(http.MethodGet, "/api/dashboard/graphs?"+query.Encode(), token, nil)
	if resp.Status != http.StatusOK {
		d.e.T.Fatalf("graphs %s: status %d, body %v", query.Encode(), resp.Status, resp.Body)
	}
	return resp.Body
}

func volume(t *testing.T, body map[string]any) (string, []volumePoint) {
	t.Helper()
	raw, ok := body["volume"].(map[string]any)
	if !ok {
		t.Fatalf("no volume in %v", body)
	}
	unit, _ := raw["unit"].(string)
	points, _ := raw["points"].([]any)
	out := make([]volumePoint, len(points))
	for i, item := range points {
		point, _ := item.(map[string]any)
		at, err := time.Parse(time.RFC3339, fmt.Sprint(point["at"]))
		if err != nil {
			t.Fatalf("point at: %v", err)
		}
		out[i] = volumePoint{
			at:      at,
			arrived: int(point["arrived"].(float64)),
			left:    int(point["left"].(float64)),
		}
	}
	return unit, out
}

func ring(t *testing.T, body map[string]any) (int, []ringSlice) {
	t.Helper()
	raw, ok := body["ring"].(map[string]any)
	if !ok {
		t.Fatalf("no ring in %v", body)
	}
	total := int(raw["total"].(float64))
	slices, _ := raw["slices"].([]any)
	out := make([]ringSlice, len(slices))
	for i, item := range slices {
		slice, _ := item.(map[string]any)
		out[i] = ringSlice{
			kind:    fmt.Sprint(slice["kind"]),
			count:   int(slice["count"].(float64)),
			percent: int(slice["percent"].(float64)),
		}
		if user, ok := slice["user"].(map[string]any); ok {
			out[i].user, out[i].userID = fmt.Sprint(user["name"]), int64(user["id"].(float64))
		}
		if sector, ok := slice["sector"].(map[string]any); ok {
			out[i].sector, out[i].sectorID = fmt.Sprint(sector["name"]), int64(sector["id"].(float64))
		}
	}
	return total, out
}

func volumeSums(points []volumePoint) (arrived, left int) {
	for _, point := range points {
		arrived += point.arrived
		left += point.left
	}
	return arrived, left
}

func ringSums(slices []ringSlice) (count, percent int) {
	for _, slice := range slices {
		count += slice.count
		percent += slice.percent
	}
	return count, percent
}

func applicable(t *testing.T, body map[string]any, name string) bool {
	t.Helper()
	raw, _ := body[name].(map[string]any)
	value, ok := raw["applicable"].(bool)
	if !ok {
		t.Fatalf("%s: no applicable in %v", name, body[name])
	}
	return value
}

func TestDashboardGraphsVolumeMatchesTheNumbers(t *testing.T) {
	t.Parallel()
	d := filterScenario(t)
	query := filtered("sectorId", d.contab.ID)

	unit, points := volume(t, d.graphs(d.supToken, query))
	if unit != "day" || len(points) != 1 {
		t.Fatalf("volume = %s %v", unit, points)
	}
	if at := points[0].at.Format(time.RFC3339); at != dashboardDay.Format(time.RFC3339) {
		t.Fatalf("point at %s, want %s", at, dashboardDay.Format(time.RFC3339))
	}

	arrived, left := volumeSums(points)
	if want := ticketNumbers(d, d.supToken, query); arrived != want[0] || left != want[1] {
		t.Errorf("arrived %d, left %d; want %v", arrived, left, want)
	}

	other := filtered("sectorId", d.contab.ID, "organizationId", d.orgA)
	_, points = volume(t, d.graphs(d.supToken, other))
	arrived, left = volumeSums(points)
	if want := ticketNumbers(d, d.supToken, other); arrived != want[0] || left != want[1] {
		t.Errorf("organization: arrived %d, left %d; want %v", arrived, left, want)
	}
}

func ticketNumbers(d *dashboardFixture, token string, query url.Values) [2]int {
	d.e.T.Helper()
	got := d.numbers(token, query)
	return [2]int{
		got["received"].(int) + got["started"].(int),
		got["resolved"].(int) + got["transferred"].(int) + got["cancelled"].(int),
	}
}

func TestDashboardGraphsGroupByHourTodayAndByDayOtherwise(t *testing.T) {
	t.Parallel()
	d := newDashboard(t)
	now := time.Now().In(dashboardZone)
	ticket := d.received(d.contab.ID, d.orgA)
	d.setTimes(ticket.ID, ticketTimes{arrived: &now})

	unit, points := volume(t, d.graphs(d.supToken, url.Values{"period": {"today"}}))
	if unit != "hour" || len(points) != 24 {
		t.Fatalf("today = %s %d points", unit, len(points))
	}
	if point := points[now.Hour()]; point.arrived != 1 || point.left != 0 {
		t.Fatalf("point at the arrival hour = %v", point)
	}
	if arrived, _ := volumeSums(points); arrived != 1 {
		t.Fatalf("today arrived = %d", arrived)
	}

	unit, points = volume(t, d.graphs(d.supToken, url.Values{"period": {"7d"}}))
	if unit != "day" || len(points) != 7 {
		t.Fatalf("7d = %s %d points", unit, len(points))
	}
	if at := points[6].at; at.Format(time.DateOnly) != now.Format(time.DateOnly) {
		t.Fatalf("last day = %s", at)
	}
	if arrived, _ := volumeSums(points); arrived != 1 {
		t.Fatalf("7d arrived = %d", arrived)
	}

	march := d.received(d.contab.ID, d.orgA)
	d.setTimes(march.ID, ticketTimes{arrived: &dashboardNoon})
	unit, points = volume(t, d.graphs(d.supToken, dashboardQuery))
	if unit != "day" || len(points) != 1 || points[0].arrived != 1 {
		t.Fatalf("dates = %s %v", unit, points)
	}
}

func TestDashboardGraphsLeaveTheMergedOutAndCountTheAvulso(t *testing.T) {
	t.Parallel()
	d := newDashboard(t)
	start := dashboardNoon
	ended := dashboardNoon.Add(time.Hour)
	phone := d.phoneRegistration(d.contab.ID, d.orgA, d.anaToken, start, ended, d.modA)
	d.setTimes(phone.ID, ticketTimes{closed: &dashboardNoon})

	contact, phoneNumber := d.contact(d.orgA)
	target := d.e.queuedTicket(d.contab.ID, fmt.Sprintf("IN-%d", d.next()), phoneNumber)
	if resp := d.e.assign(target.ID, d.anaToken); resp.Status != http.StatusOK {
		t.Fatalf("assign target: status %d, body %v", resp.Status, resp.Body)
	}
	d.close(target.ID, d.anaToken, d.form(d.orgA, d.modA))
	d.timed(target.ID, 60, 600)
	d.e.sendOutside(d.contab.ID, text(fmt.Sprintf("OUT-%d", d.next()), phoneNumber+"@s.whatsapp.net", phoneNumber, "Voltei"))
	merged := d.openTicket(d.contab.ID, contact)
	d.setTimes(merged.ID, ticketTimes{arrived: &dashboardNoon})
	if resp := d.e.mergeIntoClosed(merged.ID, d.biaToken, "queue", target.ID); resp.Status != http.StatusOK {
		t.Fatalf("merge: status %d, body %v", resp.Status, resp.Body)
	}
	d.setTimes(merged.ID, ticketTimes{closed: &dashboardNoon})

	query := filtered("sectorId", d.contab.ID)
	_, points := volume(t, d.graphs(d.supToken, query))
	arrived, left := volumeSums(points)
	if arrived != 2 || left != 2 {
		t.Fatalf("arrived %d, left %d; want 2 and 2", arrived, left)
	}
	if want := ticketNumbers(d, d.supToken, query); arrived != want[0] || left != want[1] {
		t.Fatalf("arrived %d, left %d; want %v", arrived, left, want)
	}

	_, slices := ring(t, d.graphs(d.supToken, query))
	if len(slices) != 1 || slices[0].user != d.ana.Name || slices[0].count != 2 {
		t.Fatalf("slices = %v", slices)
	}
}

func TestDashboardGraphsCountTheTransferInBothSectors(t *testing.T) {
	t.Parallel()
	d := newDashboard(t)
	origin, destination := d.transferred(d.orgA, d.anaToken, d.modA)
	d.setTimes(origin.ID, ticketTimes{arrived: &dashboardNoon, closed: &dashboardNoon})
	d.setTimes(destination.ID, ticketTimes{arrived: &dashboardNoon})

	check := func(query url.Values, wantArrived, wantLeft int) {
		t.Helper()
		_, points := volume(t, d.graphs(d.adminToken, query))
		if arrived, left := volumeSums(points); arrived != wantArrived || left != wantLeft {
			t.Errorf("%s: arrived %d, left %d; want %d, %d", query.Encode(), arrived, left, wantArrived, wantLeft)
		}
	}
	check(filtered(), 2, 1)
	check(filtered("sectorId", d.contab.ID), 1, 1)
	check(filtered("sectorId", d.rh.ID), 1, 0)
}

func TestDashboardGraphsRingMatchesTheResolvedColumn(t *testing.T) {
	t.Parallel()
	d := newDashboard(t)
	anaTicket := d.resolved(d.orgA, d.anaToken, d.modA)
	d.timed(anaTicket.ID, 60, 600)
	biaTicket := d.resolved(d.orgB, d.biaToken, d.modA)
	d.timed(biaTicket.ID, 60, 600)
	ended := dashboardNoon.Add(time.Hour)
	phone := d.phoneRegistration(d.contab.ID, d.orgA, d.anaToken, dashboardNoon, ended, d.modA)
	d.setTimes(phone.ID, ticketTimes{closed: &dashboardNoon})

	query := filtered("sectorId", d.contab.ID)
	total, slices := ring(t, d.graphs(d.supToken, query))
	_, rows := d.rows(d.supToken, query)
	if len(slices) != 2 {
		t.Fatalf("slices = %v", slices)
	}
	for _, slice := range slices {
		if slice.kind != "assignee" || slice.user == "" || slice.sector == "" {
			t.Fatalf("slice = %v", slice)
		}
		key := slice.user + "/" + slice.sector
		if slice.count != rows[key]["resolved"] {
			t.Errorf("%s: ring %d, table %v", key, slice.count, rows[key]["resolved"])
		}
	}
	if slices[0].user != d.ana.Name || slices[0].count != 2 || slices[0].percent != 67 {
		t.Fatalf("first slice = %v", slices[0])
	}
	if slices[1].user != d.bia.Name || slices[1].count != 1 || slices[1].percent != 33 {
		t.Fatalf("second slice = %v", slices[1])
	}
	count, percent := ringSums(slices)
	if total != count || total != 3 || percent != 100 {
		t.Fatalf("total %d, slices %d, percent %d", total, count, percent)
	}
}

func TestDashboardGraphsRingCountsTheUnfinished(t *testing.T) {
	t.Parallel()
	d := newDashboard(t)
	tickets := []ticketRow{
		d.received(d.contab.ID, d.orgA),
		d.assigned(d.contab.ID, d.orgA, d.anaToken),
		d.assigned(d.contab.ID, d.orgB, d.biaToken),
		d.resolved(d.orgA, d.anaToken, d.modA),
	}
	for i, ticket := range tickets[:3] {
		d.setTimes(ticket.ID, ticketTimes{arrived: &dashboardNoon})
		if i == 2 {
			if resp := d.e.markPending(ticket.ID, d.biaToken, "Aguardando"); resp.Status != http.StatusOK {
				t.Fatalf("pending: %d %v", resp.Status, resp.Body)
			}
		}
	}
	d.timed(tickets[3].ID, 60, 600)
	before := d.received(d.contab.ID, d.orgA)
	early := dashboardDay.Add(-time.Hour)
	d.setTimes(before.ID, ticketTimes{arrived: &early})

	total, slices := ring(t, d.graphs(d.supToken, filtered("sectorId", d.contab.ID)))
	got := make(map[string]int, len(slices))
	for _, slice := range slices {
		got[slice.kind] = slice.count
	}
	if got["assignee"] != 1 || got["unfinished"] != 3 || got["others"] != 0 {
		t.Fatalf("slices = %v", slices)
	}
	if total != 4 {
		t.Fatalf("total = %d", total)
	}
	if count, percent := ringSums(slices); count != total || percent != 100 {
		t.Fatalf("slices %d, percent %d", count, percent)
	}
}

func TestDashboardGraphsRingKeepsEightAndGroupsTheRest(t *testing.T) {
	t.Parallel()
	d := newDashboard(t)
	for i := 0; i < 10; i++ {
		email := fmt.Sprintf("a%02d@exemplo.com", i)
		d.e.User(email, db.UserRoleAgent, &d.contab.ID)
		token := d.e.Login(email, testPassword)
		ticket := d.assigned(d.contab.ID, d.orgA, token)
		d.close(ticket.ID, token, d.form(d.orgA, d.modA))
		d.timed(ticket.ID, 60, 600)
	}

	total, slices := ring(t, d.graphs(d.supToken, filtered("sectorId", d.contab.ID)))
	if len(slices) != 9 {
		t.Fatalf("slices = %v", slices)
	}
	for i := 0; i < 8; i++ {
		want := fmt.Sprintf("a%02d@exemplo.com", i)
		if slices[i].kind != "assignee" || slices[i].user != want || slices[i].count != 1 {
			t.Errorf("slice %d = %v, want %s", i, slices[i], want)
		}
	}
	if last := slices[8]; last.kind != "others" || last.count != 2 || last.user != "" {
		t.Fatalf("others = %v", last)
	}
	if total != 10 || total != func() int { count, _ := ringSums(slices); return count }() {
		t.Fatalf("total = %d, slices = %v", total, slices)
	}
	if _, percent := ringSums(slices); percent != 100 {
		t.Fatalf("percent = %d", percent)
	}
}

func TestDashboardGraphsDoNotApplyToTheAssigneeModuleOrChannelFilter(t *testing.T) {
	t.Parallel()
	d := filterScenario(t)
	cases := map[string]url.Values{
		"atendente": filtered("sectorId", d.contab.ID, "assigneeId", d.ana.ID),
		"módulo":    filtered("sectorId", d.contab.ID, "moduleId", d.modA),
		"canal":     filtered("sectorId", d.contab.ID, "channel", "whatsapp"),
	}
	for name, query := range cases {
		body := d.graphs(d.adminToken, query)
		if applicable(t, body, "volume") || applicable(t, body, "ring") {
			t.Errorf("%s: applicable %v", name, body)
		}
		if _, points := volume(t, body); len(points) != 0 {
			t.Errorf("%s: points = %v", name, points)
		}
		if total, slices := ring(t, body); total != 0 || len(slices) != 0 {
			t.Errorf("%s: ring = %d %v", name, total, slices)
		}
	}
}

func TestDashboardGraphsAreEmptyWithoutTickets(t *testing.T) {
	t.Parallel()
	d := newDashboard(t)
	body := d.graphs(d.supToken, dashboardQuery)
	if !applicable(t, body, "volume") || !applicable(t, body, "ring") {
		t.Fatalf("applicable = %v", body)
	}
	if unit, points := volume(t, body); unit != "day" || len(points) != 0 {
		t.Errorf("volume = %s %v", unit, points)
	}
	if total, slices := ring(t, body); total != 0 || len(slices) != 0 {
		t.Errorf("ring = %d %v", total, slices)
	}
}

func TestDashboardGraphsPermissions(t *testing.T) {
	t.Parallel()
	d := newDashboard(t)
	d.received(d.contab.ID, d.orgA)
	path := "/api/dashboard/graphs"
	sector := func(id int64) url.Values { return url.Values{"sectorId": {fmt.Sprint(id)}} }

	if resp := d.e.Do(http.MethodGet, path, d.anaToken, nil); resp.Status != http.StatusForbidden {
		t.Fatalf("agent: status %d", resp.Status)
	}
	if resp := d.e.Do(http.MethodGet, path+"?sectorId="+fmt.Sprint(d.contab.ID), d.anaToken, nil); resp.Status != http.StatusForbidden {
		t.Fatalf("agent with the own sector: status %d", resp.Status)
	}
	if resp := d.e.Do(http.MethodGet, path, "", nil); resp.Status != http.StatusUnauthorized {
		t.Fatalf("anonymous: status %d", resp.Status)
	}
	if body := d.graphs(d.supToken, url.Values{}); body["sectorId"] != float64(d.contab.ID) {
		t.Fatalf("supervisor = %v", body["sectorId"])
	}
	if resp := d.e.Do(http.MethodGet, path+"?sectorId="+fmt.Sprint(d.rh.ID), d.supToken, nil); resp.Status != http.StatusForbidden {
		t.Fatalf("supervisor in another sector: status %d", resp.Status)
	}
	if body := d.graphs(d.adminToken, url.Values{}); body["sectorId"] != nil {
		t.Fatalf("admin in all sectors = %v", body["sectorId"])
	}
	if body := d.graphs(d.adminToken, sector(d.rh.ID)); body["sectorId"] != float64(d.rh.ID) {
		t.Fatalf("admin in a sector = %v", body["sectorId"])
	}
}
