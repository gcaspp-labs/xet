package helpdeskhttp

import (
	"errors"
	"net/http"
	"time"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
	"github.com/gcaspp-labs/xet/backend/internal/platform/httpx"
	"github.com/gcaspp-labs/xet/backend/internal/platform/nullable"
)

type lastMessageResponse struct {
	Type   db.MessageType   `json:"type"`
	Body   *string          `json:"body"`
	Origin db.MessageOrigin `json:"origin"`
	SentAt time.Time        `json:"sentAt"`
	// Hidden reports a message deleted through the XET ("para mim" or "para
	// todos"): the list shows a notice, and the content is not sent. One deleted
	// by the customer or from the sector's phone keeps its known content.
	Hidden bool `json:"hidden"`
	// ContactName is the name of the first card of a contact message, for
	// the preview; null in the other types and when the message is hidden.
	ContactName *string `json:"contactName"`
}

type ticketSummaryResponse struct {
	ID               int64                 `json:"id"`
	Protocol         string                `json:"protocol"`
	Status           db.TicketStatus       `json:"status"`
	ArrivedAt        time.Time             `json:"arrivedAt"`
	AssignedAt       *time.Time            `json:"assignedAt"`
	Contact          ticketContactResponse `json:"contact"`
	OrganizationName *string               `json:"organizationName"`
	MunicipalityName *string               `json:"municipalityName"`
	Assignee         *httpx.Ref            `json:"assignee"`
	LastMessage      *lastMessageResponse  `json:"lastMessage"`
	// ReadAt is the instant the current assignee last read the ticket; null when
	// there is no assignee, as in the queue. The interface uses it to separate a
	// message that arrives after a reading, even one made on another device (#392).
	ReadAt *time.Time `json:"readAt"`
	// UnreadCount is the number of messages received from the customer after
	// the assignee's reading; 0 in the queue (#313, spec #310).
	UnreadCount int32 `json:"unreadCount"`
}

func toTicketSummaryResponse(t helpdesk.Summary) ticketSummaryResponse {
	out := ticketSummaryResponse{
		ID:         t.ID,
		Protocol:   t.Protocol,
		Status:     t.Status,
		ArrivedAt:  t.ArrivedAt,
		AssignedAt: t.AssignedAt,
		Contact: ticketContactResponse{
			ID: t.ContactID, Name: t.ContactName, Phone: t.ContactPhone, Registered: t.ContactRegistered, PhotoVersion: t.ContactPhotoExternalID,
		},
		OrganizationName: t.OrganizationName,
		MunicipalityName: t.MunicipalityName,
		ReadAt:           t.AssigneeReadAt,
		UnreadCount:      t.UnreadCount,
	}
	if t.AssigneeID != nil && t.AssigneeName != nil {
		out.Assignee = &httpx.Ref{ID: *t.AssigneeID, Name: *t.AssigneeName}
	}
	if m := t.LastMessage; m != nil {
		out.LastMessage = &lastMessageResponse{Type: m.Type, Body: m.Body, Origin: m.Origin, SentAt: m.SentAt}
		if m.Type == db.MessageTypeContact {
			out.LastMessage.ContactName = nullable.String(m.ContactName)
		}
		if m.DeletionOrigin.Valid && m.DeletionOrigin.MessageOrigin == db.MessageOriginAgent {
			out.LastMessage.Body, out.LastMessage.ContactName, out.LastMessage.Hidden = nil, nil, true
		}
	}
	return out
}

type workloadResponse struct {
	ID            int64       `json:"id"`
	Name          string      `json:"name"`
	Role          db.UserRole `json:"role"`
	Active        bool        `json:"active"`
	ActiveTickets int32       `json:"activeTickets"`
}

type assignResponse struct {
	ID         int64           `json:"id"`
	Status     db.TicketStatus `json:"status"`
	AssigneeID *int64          `json:"assigneeId"`
	AssignedAt *time.Time      `json:"assignedAt"`
}

// listTickets returns the open tickets of the sector: the queue and the
// tickets in progress with their assignee.
func (h *Handler) listTickets(w http.ResponseWriter, r *http.Request) {
	sectorID, ok := httpx.URLID(w, r, "sectorID", "Setor não encontrado.")
	if !ok {
		return
	}
	tickets, err := h.service.ListOpen(r.Context(), sectorID)
	if err != nil {
		httpx.InternalError(h.logger, w, r, err)
		return
	}
	out := make([]ticketSummaryResponse, len(tickets))
	for i, t := range tickets {
		out[i] = toTicketSummaryResponse(t)
	}
	httpx.WriteJSON(w, http.StatusOK, out)
}

// workload returns how many tickets in progress each user of the sector has.
func (h *Handler) workload(w http.ResponseWriter, r *http.Request) {
	sectorID, ok := httpx.URLID(w, r, "sectorID", "Setor não encontrado.")
	if !ok {
		return
	}
	rows, err := h.service.Workload(r.Context(), sectorID)
	if err != nil {
		httpx.InternalError(h.logger, w, r, err)
		return
	}
	out := make([]workloadResponse, len(rows))
	for i, u := range rows {
		out[i] = workloadResponse{ID: u.ID, Name: u.Name, Role: u.Role, Active: u.Active, ActiveTickets: u.ActiveTickets}
	}
	httpx.WriteJSON(w, http.StatusOK, out)
}

func (h *Handler) assignTicket(w http.ResponseWriter, r *http.Request) {
	ticketID, ok := urlTicketID(w, r)
	if !ok {
		return
	}
	t, err := h.service.Assign(r.Context(), auth.CurrentUser(r.Context()), ticketID)
	switch {
	case err == nil:
		httpx.WriteJSON(w, http.StatusOK, assignResponse{ID: t.ID, Status: t.Status, AssigneeID: t.AssigneeID, AssignedAt: t.AssignedAt})
	case errors.Is(err, helpdesk.ErrNotFound):
		httpx.WriteError(w, http.StatusNotFound, "Chamado não encontrado.")
	case errors.Is(err, helpdesk.ErrForbidden):
		httpx.WriteError(w, http.StatusForbidden, "Você não tem acesso a este setor.")
	case errors.Is(err, helpdesk.ErrAlreadyAssigned):
		httpx.WriteError(w, http.StatusConflict, "Este chamado já foi assumido por outro atendente.")
	case errors.Is(err, helpdesk.ErrClosed):
		httpx.WriteError(w, http.StatusConflict, "Este chamado já foi encerrado.")
	case errors.Is(err, helpdesk.ErrPending):
		httpx.WriteError(w, http.StatusConflict, "Este chamado está pendente. Retome o chamado para continuar.")
	default:
		httpx.InternalError(h.logger, w, r, err)
	}
}
