package helpdeskhttp

import (
	"net/http"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/core/directory"
	"github.com/gcaspp-labs/xet/backend/internal/platform/httpx"
)

func (h *Handler) updateContact(w http.ResponseWriter, r *http.Request) {
	id, ok := httpx.URLID(w, r, "contactID", "Contato não encontrado.")
	if !ok {
		return
	}
	var req directory.ContactRequest
	if !httpx.DecodeJSON(w, r, &req) {
		return
	}
	c, err := h.service.RegisterContact(r.Context(), auth.CurrentUser(r.Context()), id, req.Input())
	if err != nil {
		directory.WriteError(h.logger, w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, directory.ToContactResponse(c))
}

type contactNameRequest struct {
	Name string `json:"name" validate:"required"`
}

func (h *Handler) setContactName(w http.ResponseWriter, r *http.Request) {
	id, ok := httpx.URLID(w, r, "contactID", "Contato não encontrado.")
	if !ok {
		return
	}
	var req contactNameRequest
	if !httpx.DecodeJSON(w, r, &req) {
		return
	}
	c, err := h.service.SaveContactName(r.Context(), id, req.Name)
	if err != nil {
		directory.WriteError(h.logger, w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, directory.ToContactResponse(c))
}
