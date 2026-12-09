package helpdeskhttp

import (
	"net/http"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
)

func (h *Handler) markRead(w http.ResponseWriter, r *http.Request) {
	ticketID, ok := urlTicketID(w, r)
	if !ok {
		return
	}
	if err := h.service.MarkRead(r.Context(), auth.CurrentUser(r.Context()), ticketID); err != nil {
		h.ticketError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
