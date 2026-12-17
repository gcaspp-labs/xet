package helpdeskhttp

import (
	"errors"
	"net/http"
	"net/url"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
	"github.com/gcaspp-labs/xet/backend/internal/platform/httpx"
	"github.com/gcaspp-labs/xet/backend/internal/platform/paging"
)

type closedTicketResponse struct {
	ID               int64                    `json:"id"`
	Protocol         string                   `json:"protocol"`
	ClosureType      *db.ClosureType          `json:"closureType"`
	Channel          db.TicketChannel         `json:"channel"`
	ClosedAt         *time.Time               `json:"closedAt"`
	Subject          *string                  `json:"subject"`
	Classification   *httpx.Ref               `json:"classification"`
	Contact          ticketContactResponse    `json:"contact"`
	OrganizationName *string                  `json:"organizationName"`
	MunicipalityName *string                  `json:"municipalityName"`
	Sector           httpx.Ref                `json:"sector"`
	Assignee         *httpx.Ref               `json:"assignee"`
	TransferredTo    *httpx.Ref               `json:"transferredTo"`
	MergedInto       *mergedTicketResponse    `json:"mergedInto"`
	Modules          []string                 `json:"modules"`
	Match            *matchResponse           `json:"match"`
	LegacyLaunch     *legacyLaunchRowResponse `json:"legacyLaunch"`
}

type legacyLaunchRowResponse struct {
	State        helpdesk.LegacyLaunchState `json:"state"`
	LegacyNumber *string                    `json:"legacyNumber"`
	LaunchedAt   *time.Time                 `json:"launchedAt"`
	ErrorReason  *string                    `json:"errorReason"`
	MarkedBy     *httpx.Ref                 `json:"markedBy"`
	MarkedAt     *time.Time                 `json:"markedAt"`
	CanRetry     bool                       `json:"canRetry"`
}

func closedTicketsFilter(w http.ResponseWriter, r *http.Request) (helpdesk.ClosedTicketsFilter, bool) {
	query := r.URL.Query()
	if query.Has("status") || query.Has("closureType") {
		httpx.WriteError(w, http.StatusBadRequest, "Filtro inválido.")
		return helpdesk.ClosedTicketsFilter{}, false
	}
	filter := helpdesk.ClosedTicketsFilter{
		Search: query.Get("q"), Protocol: query.Get("protocol"), Contact: query.Get("contact"),
		ModuleNames: splitQueryValues(query["module"]), Subjects: splitQueryValues(query["subject"]),
	}
	if !applyClosedTicketListFilters(query, &filter) {
		httpx.WriteError(w, http.StatusBadRequest, "Filtro inválido.")
		return helpdesk.ClosedTicketsFilter{}, false
	}

	period, rawFrom, rawTo := query.Get("period"), query.Get("from"), query.Get("to")
	switch {
	case period != "" && (rawFrom != "" || rawTo != ""):
		httpx.WriteError(w, http.StatusBadRequest, "Período inválido.")
		return filter, false
	case period != "":
		from, to, ok := helpdesk.DashboardDays(helpdesk.DashboardPeriod(period))
		if !ok {
			httpx.WriteError(w, http.StatusBadRequest, "Período inválido.")
			return filter, false
		}
		until := to.AddDate(0, 0, 1)
		filter.ClosedFrom, filter.ClosedUntil = &from, &until
	default:
		if rawFrom != "" {
			from, err := helpdesk.ParseDashboardDay(rawFrom)
			if err != nil {
				httpx.WriteError(w, http.StatusBadRequest, "Período inválido.")
				return filter, false
			}
			filter.ClosedFrom = &from
		}
		if rawTo != "" {
			to, err := helpdesk.ParseDashboardDay(rawTo)
			if err != nil {
				httpx.WriteError(w, http.StatusBadRequest, "Período inválido.")
				return filter, false
			}
			until := to.AddDate(0, 0, 1)
			filter.ClosedUntil = &until
		}
		if filter.ClosedFrom != nil && filter.ClosedUntil != nil && !filter.ClosedFrom.Before(*filter.ClosedUntil) {
			httpx.WriteError(w, http.StatusBadRequest, "Período inválido.")
			return filter, false
		}
	}
	return filter, true
}

func applyClosedTicketListFilters(query url.Values, filter *helpdesk.ClosedTicketsFilter) bool {
	sectorIDs, ok := filterIDs(query["sectorId"])
	if !ok {
		return false
	}
	assigneeIDs, ok := filterIDs(query["assigneeId"])
	if !ok {
		return false
	}
	organizationIDs, ok := filterIDs(query["organizationId"])
	if !ok {
		return false
	}
	situations, ok := closedTicketSituations(query["situation"])
	if !ok {
		return false
	}
	legacyStatus, ok := closedTicketsLegacyStatus(query["legacyStatus"])
	if !ok {
		return false
	}
	classificationIDs, unclassified, ok := closedTicketClassificationValues(query["classificationId"])
	if !ok {
		return false
	}
	filter.SectorIDs, filter.AssigneeIDs, filter.OrganizationIDs = sectorIDs, assigneeIDs, organizationIDs
	filter.Situations, filter.LegacyStatus = situations, legacyStatus
	filter.ClassificationIDs, filter.Unclassified = classificationIDs, unclassified
	return true
}

func closedTicketClassificationValues(values []string) ([]int64, bool, bool) {
	var ids []int64
	unclassified := false
	for _, value := range values {
		for _, part := range strings.Split(value, ",") {
			switch part = strings.TrimSpace(part); part {
			case "", "all":
				continue
			case "none":
				unclassified = true
				continue
			}
			id, err := strconv.ParseInt(part, 10, 64)
			if err != nil || id <= 0 {
				return nil, false, false
			}
			if !slices.Contains(ids, id) {
				ids = append(ids, id)
			}
		}
	}
	return ids, unclassified, true
}

func closedTicketSituations(values []string) ([]db.ClosureType, bool) {
	out := make([]db.ClosureType, 0, len(values))
	for _, value := range splitQueryValues(values) {
		situation := db.ClosureType(value)
		if !situation.Valid() {
			return nil, false
		}
		out = append(out, situation)
	}
	return out, true
}

var legacyStatusParams = map[string]helpdesk.LegacyLaunchState{
	"notSent":       helpdesk.LegacyLaunchStateNotSent,
	"queued":        helpdesk.LegacyLaunchStateQueued,
	"sending":       helpdesk.LegacyLaunchStateSending,
	"launched":      helpdesk.LegacyLaunchStateLaunched,
	"manual":        helpdesk.LegacyLaunchStateManual,
	"failed":        helpdesk.LegacyLaunchStateFailed,
	"notApplicable": helpdesk.LegacyLaunchStateNotApplicable,
}

func closedTicketsLegacyStatus(values []string) ([]helpdesk.LegacyLaunchState, bool) {
	out := make([]helpdesk.LegacyLaunchState, 0, len(values))
	for _, value := range splitQueryValues(values) {
		state, ok := legacyStatusParams[value]
		if !ok {
			return nil, false
		}
		out = append(out, state)
	}
	return out, true
}

func (h *Handler) writeClosedTicketsError(w http.ResponseWriter, r *http.Request, err error) {
	switch {
	case errors.Is(err, helpdesk.ErrForbidden):
		httpx.WriteError(w, http.StatusForbidden, "Você não tem acesso a este setor.")
	case errors.Is(err, helpdesk.ErrInvalidDashboardFilter):
		httpx.WriteError(w, http.StatusBadRequest, "Filtro inválido.")
	default:
		httpx.InternalError(h.logger, w, r, err)
	}
}

func (h *Handler) listClosedTickets(w http.ResponseWriter, r *http.Request) {
	filter, ok := closedTicketsFilter(w, r)
	if !ok {
		return
	}
	page, ok := paging.Parse(r, helpdesk.ClosedTicketSortColumns, helpdesk.ClosedTicketPageSizes, paging.PageSize, "date", true)
	if !ok {
		httpx.WriteError(w, http.StatusBadRequest, "Filtro inválido.")
		return
	}
	rows, total, page, err := h.service.ClosedTickets(r.Context(), auth.CurrentUser(r.Context()), filter, page)
	if err != nil {
		h.writeClosedTicketsError(w, r, err)
		return
	}
	out := make([]closedTicketResponse, len(rows))
	for i, t := range rows {
		item := closedTicketResponse{
			ID: t.ID, Protocol: t.Protocol, Channel: t.Channel, ClosedAt: t.ClosedAt, Subject: t.Subject,
			Contact: ticketContactResponse{
				ID: t.ContactID, Name: t.ContactName, Phone: t.ContactPhone, Registered: t.ContactRegistered, PhotoVersion: t.ContactPhotoExternalID,
			},
			OrganizationName: t.OrganizationName, MunicipalityName: t.MunicipalityName,
			Sector:  httpx.Ref{ID: t.SectorID, Name: t.SectorName},
			Modules: t.ModuleNames,
		}
		if t.ModuleNames == nil {
			item.Modules = []string{}
		}
		if t.ClassificationID != nil && t.ClassificationName != nil {
			item.Classification = &httpx.Ref{ID: *t.ClassificationID, Name: *t.ClassificationName}
		}
		if t.ClosureType.Valid {
			item.ClosureType = &t.ClosureType.ClosureType
		}
		if t.AssigneeID != nil && t.AssigneeName != nil {
			item.Assignee = &httpx.Ref{ID: *t.AssigneeID, Name: *t.AssigneeName}
		}
		if t.TransferredSectorID != nil && t.TransferredSectorName != nil {
			item.TransferredTo = &httpx.Ref{ID: *t.TransferredSectorID, Name: *t.TransferredSectorName}
		}
		if t.MergedIntoID != nil && t.MergedIntoProtocol != nil && t.MergedIntoStatus.Valid {
			item.MergedInto = &mergedTicketResponse{
				ID: *t.MergedIntoID, Protocol: *t.MergedIntoProtocol, Status: t.MergedIntoStatus.TicketStatus,
			}
		}
		if t.Match != nil {
			item.Match = &matchResponse{Field: t.Match.Field, Excerpt: t.Match.Excerpt}
		}
		if t.LegacyLaunch != nil {
			item.LegacyLaunch = &legacyLaunchRowResponse{
				State:        t.LegacyLaunch.State,
				LegacyNumber: t.LegacyLaunch.LegacyNumber,
				LaunchedAt:   t.LegacyLaunch.LaunchedAt,
				ErrorReason:  t.LegacyLaunch.ErrorReason,
				MarkedAt:     t.LegacyLaunch.MarkedAt,
				CanRetry:     t.LegacyLaunch.CanRetry,
			}
			item.LegacyLaunch.MarkedBy = legacyLaunchMarkedBy(t.LegacyLaunch.MarkedByID, t.LegacyLaunch.MarkedByName)
		}
		out[i] = item
	}
	httpx.WriteJSON(w, http.StatusOK, paging.NewPage(out, total, page))
}

type closedTicketOption struct {
	ID     int64  `json:"id"`
	Name   string `json:"name"`
	Active bool   `json:"active"`
}

func (h *Handler) closedTicketFilterOptions(w http.ResponseWriter, r *http.Request) {
	sectorID, ok := dashboardFilterID(r, "sectorId")
	if !ok {
		httpx.WriteError(w, http.StatusBadRequest, "Filtro inválido.")
		return
	}
	options, err := h.service.ClosedTicketFilterOptions(r.Context(), auth.CurrentUser(r.Context()), sectorID)
	if err != nil {
		h.writeClosedTicketsError(w, r, err)
		return
	}
	out := struct {
		Assignees []closedTicketOption `json:"assignees"`
		Modules   []closedTicketOption `json:"modules"`
	}{Assignees: make([]closedTicketOption, len(options.Assignees)), Modules: make([]closedTicketOption, len(options.Modules))}
	for i, a := range options.Assignees {
		out.Assignees[i] = closedTicketOption{ID: a.ID, Name: a.Name, Active: a.Active}
	}
	for i, m := range options.Modules {
		out.Modules[i] = closedTicketOption{ID: m.ID, Name: m.Name, Active: m.Active}
	}
	httpx.WriteJSON(w, http.StatusOK, out)
}

func (h *Handler) listClosedTicketSubjects(w http.ResponseWriter, r *http.Request) {
	sectorID, ok := dashboardFilterID(r, "sectorId")
	if !ok {
		httpx.WriteError(w, http.StatusBadRequest, "Filtro inválido.")
		return
	}
	subjects, err := h.service.ClosedTicketSubjects(r.Context(), auth.CurrentUser(r.Context()), sectorID, r.URL.Query().Get("q"))
	if err != nil {
		h.writeClosedTicketsError(w, r, err)
		return
	}
	if subjects == nil {
		subjects = []string{}
	}
	httpx.WriteJSON(w, http.StatusOK, subjects)
}

func (h *Handler) listClosedTicketClassifications(w http.ResponseWriter, r *http.Request) {
	sectorID, ok := dashboardFilterID(r, "sectorId")
	if !ok {
		httpx.WriteError(w, http.StatusBadRequest, "Filtro inválido.")
		return
	}
	rows, err := h.service.ClosedTicketClassifications(r.Context(), auth.CurrentUser(r.Context()), sectorID)
	if err != nil {
		h.writeClosedTicketsError(w, r, err)
		return
	}
	out := make([]closedTicketOption, len(rows))
	for i, row := range rows {
		out[i] = closedTicketOption{ID: row.ID, Name: row.Name, Active: row.Active}
	}
	httpx.WriteJSON(w, http.StatusOK, out)
}
