package helpdeskhttp

import (
	"net/http"
	"strconv"
	"time"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
	"github.com/gcaspp-labs/xet/backend/internal/platform/httpx"
	"github.com/gcaspp-labs/xet/backend/internal/platform/paging"
)

type historyResponse struct {
	ID               int64            `json:"id"`
	Protocol         string           `json:"protocol"`
	Status           db.TicketStatus  `json:"status"`
	ClosureType      *db.ClosureType  `json:"closureType"`
	Channel          db.TicketChannel `json:"channel"`
	SectorName       string           `json:"sectorName"`
	ArrivedAt        time.Time        `json:"arrivedAt"`
	ClosedAt         *time.Time       `json:"closedAt"`
	Subject          *string          `json:"subject"`
	Resolution       *string          `json:"resolution"`
	ContactName      string           `json:"contactName"`
	OrganizationName *string          `json:"organizationName"`
	MunicipalityName *string          `json:"municipalityName"`
	AssigneeName     *string          `json:"assigneeName"`
	Match            *matchResponse   `json:"match"`
}

type matchResponse struct {
	Field   string `json:"field"`
	Excerpt string `json:"excerpt"`
}

func writeHistory(w http.ResponseWriter, rows []helpdesk.HistoryEntry, total int64, page paging.Request) {
	out := make([]historyResponse, len(rows))
	for i, t := range rows {
		out[i] = historyResponse{
			ID: t.ID, Protocol: t.Protocol, Status: t.Status, Channel: t.Channel, SectorName: t.SectorName,
			ArrivedAt: t.ArrivedAt, ClosedAt: t.ClosedAt, Subject: t.Subject, Resolution: t.Resolution,
			ContactName: t.ContactName, OrganizationName: t.OrganizationName, MunicipalityName: t.MunicipalityName, AssigneeName: t.AssigneeName,
		}
		if t.ClosureType.Valid {
			out[i].ClosureType = &t.ClosureType.ClosureType
		}
		if t.Match != nil {
			out[i].Match = &matchResponse{Field: t.Match.Field, Excerpt: t.Match.Excerpt}
		}
	}
	httpx.WriteJSON(w, http.StatusOK, paging.NewPage(out, total, page))
}

func historyFilter(r *http.Request) (bool, *int64) {
	query := r.URL.Query()
	if query.Get("resolved") != "1" {
		return false, nil
	}
	var exclude *int64
	if raw := query.Get("exclude"); raw != "" {
		if id, err := strconv.ParseInt(raw, 10, 64); err == nil && id > 0 {
			exclude = &id
		}
	}
	return true, exclude
}

func (h *Handler) contactHistory(w http.ResponseWriter, r *http.Request) {
	contactID, ok := httpx.URLID(w, r, "contactID", "Contato não encontrado.")
	if !ok {
		return
	}
	page := paging.ParseDefault(r, helpdesk.HistorySortColumns, "arrived", true)
	resolvedOnly, excludeTicketID := historyFilter(r)
	rows, total, page, err := h.service.ContactHistory(r.Context(), auth.CurrentUser(r.Context()), contactID, r.URL.Query().Get("q"), resolvedOnly, excludeTicketID, page)
	if err != nil {
		httpx.InternalError(h.logger, w, r, err)
		return
	}
	writeHistory(w, rows, total, page)
}

func (h *Handler) organizationHistory(w http.ResponseWriter, r *http.Request) {
	organizationID, ok := httpx.URLID(w, r, "organizationID", "Órgão não encontrado.")
	if !ok {
		return
	}
	page := paging.ParseDefault(r, helpdesk.HistorySortColumns, "arrived", true)
	resolvedOnly, excludeTicketID := historyFilter(r)
	rows, total, page, err := h.service.OrganizationHistory(r.Context(), auth.CurrentUser(r.Context()), organizationID, resolvedOnly, excludeTicketID, page)
	if err != nil {
		httpx.InternalError(h.logger, w, r, err)
		return
	}
	writeHistory(w, rows, total, page)
}
