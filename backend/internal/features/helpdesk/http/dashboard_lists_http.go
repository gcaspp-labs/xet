package helpdeskhttp

import (
	"errors"
	"net/http"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
	"github.com/gcaspp-labs/xet/backend/internal/platform/httpx"
)

type dashboardTicketResponse struct {
	ticketSummaryResponse
	Sector httpx.Ref `json:"sector"`
}

func (h *Handler) dashboardTickets(w http.ResponseWriter, r *http.Request) {
	sector, a := filterIDs(r.URL.Query()["sectorId"])
	assignee, b := filterIDs(r.URL.Query()["assigneeId"])
	organization, c := filterIDs(r.URL.Query()["organizationId"])
	if !a || !b || !c {
		httpx.WriteError(w, http.StatusBadRequest, "Filtro inválido.")
		return
	}
	filter, err := h.service.CheckDashboardListFilter(r.Context(), auth.CurrentUser(r.Context()), helpdesk.DashboardListFilter{SectorIDs: sector, AssigneeIDs: assignee, OrganizationIDs: organization})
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
	rows, err := h.service.DashboardTickets(r.Context(), filter)
	if err != nil {
		httpx.InternalError(h.logger, w, r, err)
		return
	}
	out := struct {
		Queued     []dashboardTicketResponse `json:"queued"`
		InProgress []dashboardTicketResponse `json:"inProgress"`
	}{Queued: []dashboardTicketResponse{}, InProgress: []dashboardTicketResponse{}}
	for _, row := range rows {
		ticket := dashboardTicketResponse{
			ticketSummaryResponse: ticketSummaryResponse{
				ID: row.ID, Protocol: row.Protocol, Status: row.Status, ArrivedAt: row.ArrivedAt, AssignedAt: row.AssignedAt,
				Contact:          ticketContactResponse{ID: row.ContactID, Name: row.ContactName, Phone: row.ContactPhone, Registered: row.ContactRegistered, PhotoVersion: row.ContactPhotoExternalID},
				OrganizationName: row.OrganizationName, MunicipalityName: row.MunicipalityName,
			},
			Sector: httpx.Ref{ID: row.SectorID, Name: row.SectorName},
		}
		if row.AssigneeID != nil && row.AssigneeName != nil {
			ticket.Assignee = &httpx.Ref{ID: *row.AssigneeID, Name: *row.AssigneeName}
		}
		if row.Status == db.TicketStatusQueued {
			out.Queued = append(out.Queued, ticket)
		} else {
			out.InProgress = append(out.InProgress, ticket)
		}
	}
	httpx.WriteJSON(w, http.StatusOK, out)
}
