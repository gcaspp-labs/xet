package helpdeskhttp

import (
	"net/http"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/platform/httpx"
)

type transcriptionResponse struct {
	Status db.MessageTranscriptionStatus `json:"status"`
	Text   *string                       `json:"text"`
}

func (h *Handler) transcribeMessage(w http.ResponseWriter, r *http.Request) {
	messageID, ok := httpx.URLID(w, r, "messageID", "Mensagem não encontrada.")
	if !ok {
		return
	}
	row, err := h.service.Transcribe(r.Context(), auth.CurrentUser(r.Context()), messageID)
	if err != nil {
		h.ticketError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, transcriptionResponse{Status: row.Status, Text: row.Text})
}
