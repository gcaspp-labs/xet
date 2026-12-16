package helpdeskhttp

import (
	"errors"
	"net/http"
	"time"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
	"github.com/gcaspp-labs/xet/backend/internal/platform/httpx"
)

type dashboardPendingContact struct {
	ID   int64  `json:"id"`
	Name string `json:"name"`
}

type dashboardPendingTicketResponse struct {
	ID               int64                   `json:"id"`
	Protocol         string                  `json:"protocol"`
	Contact          dashboardPendingContact `json:"contact"`
	Reason           *string                 `json:"reason"`
	PendingAt        *time.Time              `json:"pendingAt"`
	OrganizationName *string                 `json:"organizationName"`
	MunicipalityName *string                 `json:"municipalityName"`
	Sector           httpx.Ref               `json:"sector"`
}

func (h *Handler) dashboardPending(w http.ResponseWriter, r *http.Request) {
	sector, ok := filterIDs(r.URL.Query()["sectorId"])
	if !ok {
		httpx.WriteError(w, http.StatusBadRequest, "Filtro inválido.")
		return
	}
	filter, err := h.service.CheckDashboardListFilter(r.Context(), auth.CurrentUser(r.Context()), helpdesk.DashboardListFilter{SectorIDs: sector})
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
	count, rows, err := h.service.DashboardPendingTickets(r.Context(), filter.SectorIDs)
	if err != nil {
		httpx.InternalError(h.logger, w, r, err)
		return
	}
	out := struct {
		Count   int64                            `json:"count"`
		Tickets []dashboardPendingTicketResponse `json:"tickets"`
	}{Count: count, Tickets: make([]dashboardPendingTicketResponse, 0, len(rows))}
	for _, row := range rows {
		out.Tickets = append(out.Tickets, dashboardPendingTicketResponse{
			ID: row.ID, Protocol: row.Protocol,
			Contact:          dashboardPendingContact{ID: row.ContactID, Name: row.ContactName},
			Reason:           row.PendingReason,
			PendingAt:        row.PendingAt,
			OrganizationName: row.OrganizationName,
			MunicipalityName: row.MunicipalityName,
			Sector:           httpx.Ref{ID: row.SectorID, Name: row.SectorName},
		})
	}
	httpx.WriteJSON(w, http.StatusOK, out)
}
