package helpdeskhttp

import (
	"errors"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
	"github.com/gcaspp-labs/xet/backend/internal/platform/httpx"
)

type dashboardNumber struct {
	Applicable bool   `json:"applicable"`
	Value      *int64 `json:"value"`
}

type dashboardPeriodResponse struct {
	From string `json:"from"`
	To   string `json:"to"`
}

type dashboardNumbersResponse struct {
	Queued                 dashboardNumber `json:"queued"`
	InProgress             dashboardNumber `json:"inProgress"`
	Received               dashboardNumber `json:"received"`
	Started                dashboardNumber `json:"started"`
	Resolved               dashboardNumber `json:"resolved"`
	Transferred            dashboardNumber `json:"transferred"`
	Cancelled              dashboardNumber `json:"cancelled"`
	AverageWaitSeconds     dashboardNumber `json:"averageWaitSeconds"`
	AverageHandlingSeconds dashboardNumber `json:"averageHandlingSeconds"`
}

type dashboardAssigneeResponse struct {
	User                   httpx.Ref       `json:"user"`
	Sector                 httpx.Ref       `json:"sector"`
	InProgress             dashboardNumber `json:"inProgress"`
	Started                dashboardNumber `json:"started"`
	Resolved               dashboardNumber `json:"resolved"`
	Transferred            dashboardNumber `json:"transferred"`
	Cancelled              dashboardNumber `json:"cancelled"`
	AverageHandlingSeconds dashboardNumber `json:"averageHandlingSeconds"`
}

type dashboardResponse struct {
	Period    dashboardPeriodResponse     `json:"period"`
	SectorID  *int64                      `json:"sectorId"`
	Numbers   dashboardNumbersResponse    `json:"numbers"`
	Assignees []dashboardAssigneeResponse `json:"assignees"`
}

type dashboardAssigneeOption struct {
	ID     int64  `json:"id"`
	Name   string `json:"name"`
	Active bool   `json:"active"`
}

type dashboardVolumePoint struct {
	At      time.Time `json:"at"`
	Arrived int64     `json:"arrived"`
	Left    int64     `json:"left"`
}

type dashboardVolumeResponse struct {
	Applicable bool                   `json:"applicable"`
	Unit       string                 `json:"unit"`
	Points     []dashboardVolumePoint `json:"points"`
}

type dashboardRingSlice struct {
	Kind    string     `json:"kind"`
	User    *httpx.Ref `json:"user,omitempty"`
	Sector  *httpx.Ref `json:"sector,omitempty"`
	Count   int64      `json:"count"`
	Percent int        `json:"percent"`
}

type dashboardRingResponse struct {
	Applicable bool                 `json:"applicable"`
	Total      int64                `json:"total"`
	Slices     []dashboardRingSlice `json:"slices"`
}

type dashboardGraphsResponse struct {
	Period   dashboardPeriodResponse `json:"period"`
	SectorID *int64                  `json:"sectorId"`
	Volume   dashboardVolumeResponse `json:"volume"`
	Ring     dashboardRingResponse   `json:"ring"`
}

func toDashboardNumber(n helpdesk.DashboardNumber) dashboardNumber {
	return dashboardNumber(n)
}

func dashboardPeriod(r *http.Request) (from, to time.Time, unit helpdesk.DashboardGraphUnit, ok bool) {
	query := r.URL.Query()
	period, rawFrom, rawTo := query.Get("period"), query.Get("from"), query.Get("to")
	if rawFrom == "" && rawTo == "" {
		if period == "" {
			period = string(helpdesk.DashboardToday)
		}
		from, to, ok := helpdesk.DashboardDays(helpdesk.DashboardPeriod(period))
		if !ok {
			return time.Time{}, time.Time{}, "", false
		}
		unit = helpdesk.DashboardGraphDay
		if helpdesk.DashboardPeriod(period) == helpdesk.DashboardToday {
			unit = helpdesk.DashboardGraphHour
		}
		return from, to, unit, true
	}
	if period != "" || rawFrom == "" || rawTo == "" {
		return time.Time{}, time.Time{}, "", false
	}
	from, errFrom := helpdesk.ParseDashboardDay(rawFrom)
	to, errTo := helpdesk.ParseDashboardDay(rawTo)
	if errFrom != nil || errTo != nil || from.After(to) {
		return time.Time{}, time.Time{}, "", false
	}
	return from, to, helpdesk.DashboardGraphDay, true
}

func dashboardFilterID(r *http.Request, name string) (*int64, bool) {
	raw := r.URL.Query().Get(name)
	if raw == "" {
		return nil, true
	}
	id, err := strconv.ParseInt(raw, 10, 64)
	if err != nil || id <= 0 {
		return nil, false
	}
	return &id, true
}

func closedTicketList(values []string) []string {
	out := make([]string, 0, len(values))
	for _, value := range values {
		for _, part := range strings.Split(value, ",") {
			if part = strings.TrimSpace(part); part != "" && !slices.Contains(out, part) {
				out = append(out, part)
			}
		}
	}
	return out
}

func filterIDs(values []string) ([]int64, bool) {
	out := make([]int64, 0, len(values))
	for _, value := range closedTicketList(values) {
		id, err := strconv.ParseInt(value, 10, 64)
		if err != nil || id <= 0 {
			return nil, false
		}
		out = append(out, id)
	}
	return out, true
}

func dashboardFilterChannel(r *http.Request) (*db.TicketChannel, bool) {
	raw := r.URL.Query().Get("channel")
	if raw == "" {
		return nil, true
	}
	channel := db.TicketChannel(raw)
	if channel != db.TicketChannelWhatsapp && channel != db.TicketChannelPhone {
		return nil, false
	}
	return &channel, true
}

func dashboardFilterRequest(r *http.Request) (helpdesk.DashboardFilter, helpdesk.DashboardGraphUnit, string, bool) {
	from, to, unit, ok := dashboardPeriod(r)
	if !ok {
		return helpdesk.DashboardFilter{}, "", "Período inválido.", false
	}
	sectorID, okSector := dashboardFilterID(r, "sectorId")
	assigneeID, okAssignee := dashboardFilterID(r, "assigneeId")
	moduleID, okModule := dashboardFilterID(r, "moduleId")
	organizationID, okOrganization := dashboardFilterID(r, "organizationId")
	channel, okChannel := dashboardFilterChannel(r)
	if !okSector || !okAssignee || !okModule || !okOrganization || !okChannel {
		return helpdesk.DashboardFilter{}, "", "Filtro inválido.", false
	}
	return helpdesk.DashboardFilter{
		From: from, To: to, SectorID: sectorID, AssigneeID: assigneeID, ModuleID: moduleID, OrganizationID: organizationID,
		Channel: channel,
	}, unit, "", true
}

func (h *Handler) dashboard(w http.ResponseWriter, r *http.Request) {
	filter, _, problem, ok := dashboardFilterRequest(r)
	if !ok {
		httpx.WriteError(w, http.StatusBadRequest, problem)
		return
	}

	result, err := h.service.Dashboard(r.Context(), auth.CurrentUser(r.Context()), filter)
	switch {
	case errors.Is(err, helpdesk.ErrForbidden):
		httpx.WriteError(w, http.StatusForbidden, "Você não tem acesso a este setor.")
		return
	case errors.Is(err, helpdesk.ErrInvalidDashboardFilter):
		httpx.WriteError(w, http.StatusBadRequest, "Filtro inválido.")
		return
	case err != nil:
		httpx.InternalError(h.logger, w, r, err)
		return
	}

	n := result.Numbers
	out := dashboardResponse{
		Period:   dashboardPeriodResponse{From: filter.From.Format(time.DateOnly), To: filter.To.Format(time.DateOnly)},
		SectorID: result.Filter.SectorID,
		Numbers: dashboardNumbersResponse{
			Queued:                 toDashboardNumber(n.Queued),
			InProgress:             toDashboardNumber(n.InProgress),
			Received:               toDashboardNumber(n.Received),
			Started:                toDashboardNumber(n.Started),
			Resolved:               toDashboardNumber(n.Resolved),
			Transferred:            toDashboardNumber(n.Transferred),
			Cancelled:              toDashboardNumber(n.Cancelled),
			AverageWaitSeconds:     toDashboardNumber(n.AverageWait),
			AverageHandlingSeconds: toDashboardNumber(n.AverageHandling),
		},
		Assignees: make([]dashboardAssigneeResponse, len(result.Assignees)),
	}
	for i, a := range result.Assignees {
		out.Assignees[i] = dashboardAssigneeResponse{
			User:                   httpx.Ref{ID: a.UserID, Name: a.UserName},
			Sector:                 httpx.Ref{ID: a.SectorID, Name: a.SectorName},
			InProgress:             toDashboardNumber(a.InProgress),
			Started:                toDashboardNumber(a.Started),
			Resolved:               toDashboardNumber(a.Resolved),
			Transferred:            toDashboardNumber(a.Transferred),
			Cancelled:              toDashboardNumber(a.Cancelled),
			AverageHandlingSeconds: toDashboardNumber(a.AverageHandling),
		}
	}
	httpx.WriteJSON(w, http.StatusOK, out)
}

func (h *Handler) dashboardGraphs(w http.ResponseWriter, r *http.Request) {
	filter, unit, problem, ok := dashboardFilterRequest(r)
	if !ok {
		httpx.WriteError(w, http.StatusBadRequest, problem)
		return
	}

	result, err := h.service.DashboardGraphs(r.Context(), auth.CurrentUser(r.Context()), filter, unit)
	switch {
	case errors.Is(err, helpdesk.ErrForbidden):
		httpx.WriteError(w, http.StatusForbidden, "Você não tem acesso a este setor.")
		return
	case errors.Is(err, helpdesk.ErrInvalidDashboardFilter):
		httpx.WriteError(w, http.StatusBadRequest, "Filtro inválido.")
		return
	case err != nil:
		httpx.InternalError(h.logger, w, r, err)
		return
	}

	out := dashboardGraphsResponse{
		Period:   dashboardPeriodResponse{From: result.Filter.From.Format(time.DateOnly), To: result.Filter.To.Format(time.DateOnly)},
		SectorID: result.Filter.SectorID,
		Volume: dashboardVolumeResponse{
			Applicable: result.Volume.Applicable,
			Unit:       string(result.Volume.Unit),
			Points:     make([]dashboardVolumePoint, len(result.Volume.Points)),
		},
		Ring: dashboardRingResponse{
			Applicable: result.Ring.Applicable,
			Total:      result.Ring.Total,
			Slices:     make([]dashboardRingSlice, len(result.Ring.Slices)),
		},
	}
	for i, p := range result.Volume.Points {
		out.Volume.Points[i] = dashboardVolumePoint{At: p.At, Arrived: p.Arrived, Left: p.Left}
	}
	for i, s := range result.Ring.Slices {
		slice := dashboardRingSlice{Kind: string(s.Kind), Count: s.Count, Percent: s.Percent}
		if s.Kind == helpdesk.DashboardRingAssignee {
			slice.User = &httpx.Ref{ID: s.UserID, Name: s.UserName}
			slice.Sector = &httpx.Ref{ID: s.SectorID, Name: s.SectorName}
		}
		out.Ring.Slices[i] = slice
	}
	httpx.WriteJSON(w, http.StatusOK, out)
}

func (h *Handler) listDashboardAssignees(w http.ResponseWriter, r *http.Request) {
	sectorID, ok := httpx.URLID(w, r, "sectorID", "Setor não encontrado.")
	if !ok {
		return
	}
	rows, err := h.service.DashboardAssignees(r.Context(), sectorID)
	if errors.Is(err, helpdesk.ErrSectorNotFound) {
		httpx.WriteError(w, http.StatusNotFound, "Setor não encontrado.")
		return
	}
	if err != nil {
		httpx.InternalError(h.logger, w, r, err)
		return
	}
	out := make([]dashboardAssigneeOption, len(rows))
	for i, a := range rows {
		out[i] = dashboardAssigneeOption{ID: a.ID, Name: a.Name, Active: a.Active}
	}
	httpx.WriteJSON(w, http.StatusOK, out)
}
