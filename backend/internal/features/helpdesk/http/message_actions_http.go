package helpdeskhttp

import (
	"net/http"
	"time"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
	"github.com/gcaspp-labs/xet/backend/internal/platform/httpx"
)

type editMessageRequest struct {
	ClientRequestID string `json:"clientRequestId" validate:"required,uuid"`
	Body            string `json:"body" validate:"max=65536"`
}

type deleteMessageRequest struct {
	ClientRequestID string                  `json:"clientRequestId" validate:"required,uuid"`
	Scope           db.MessageDeletionScope `json:"scope" validate:"required,oneof=everyone local"`
}

type changedMessageResponse struct {
	ID       int64             `json:"id"`
	TicketID int64             `json:"ticketId"`
	Body     *string           `json:"body"`
	EditedAt *time.Time        `json:"editedAt"`
	Deletion *deletionResponse `json:"deletion"`
}

func toChangedMessageResponse(m db.Message) changedMessageResponse {
	out := changedMessageResponse{ID: m.ID, TicketID: m.TicketID, Body: m.Body, EditedAt: m.EditedAt}
	if m.DeletedAt != nil && m.DeletionScope.Valid && m.DeletionOrigin.Valid {
		out.Deletion = &deletionResponse{At: *m.DeletedAt, Scope: m.DeletionScope.MessageDeletionScope, Origin: m.DeletionOrigin.MessageOrigin}
	}
	return out
}

func (h *Handler) editMessage(w http.ResponseWriter, r *http.Request) {
	messageID, ok := httpx.URLID(w, r, "messageID", "Mensagem não encontrada.")
	if !ok {
		return
	}
	var req editMessageRequest
	if !httpx.DecodeJSON(w, r, &req) {
		return
	}
	change := helpdesk.MessageChange{Kind: db.MessageActionKindEdit, Body: req.Body}
	if !parseRequestID(w, req.ClientRequestID, &change.ClientRequestID) {
		return
	}
	h.changeMessage(w, r, messageID, change)
}

func (h *Handler) deleteMessage(w http.ResponseWriter, r *http.Request) {
	messageID, ok := httpx.URLID(w, r, "messageID", "Mensagem não encontrada.")
	if !ok {
		return
	}
	var req deleteMessageRequest
	if !httpx.DecodeJSON(w, r, &req) {
		return
	}
	change := helpdesk.MessageChange{Kind: db.MessageActionKindDeleteEveryone}
	if req.Scope == db.MessageDeletionScopeLocal {
		change.Kind = db.MessageActionKindDeleteLocal
	}
	if !parseRequestID(w, req.ClientRequestID, &change.ClientRequestID) {
		return
	}
	h.changeMessage(w, r, messageID, change)
}

func (h *Handler) changeMessage(w http.ResponseWriter, r *http.Request, messageID int64, change helpdesk.MessageChange) {
	msg, err := h.service.ChangeMessage(r.Context(), h.provider, auth.CurrentUser(r.Context()), messageID, change)
	if err != nil {
		h.ticketError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, toChangedMessageResponse(msg))
}
