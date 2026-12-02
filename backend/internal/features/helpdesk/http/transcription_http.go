package helpdeskhttp

import (
	"net/http"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/platform/httpx"
)

// transcriptionResponse is the current state of the transcription of an
// audio. Text is filled only when done; the failure reason is never shown.
type transcriptionResponse struct {
	Status db.MessageTranscriptionStatus `json:"status"`
	Text   *string                       `json:"text"`
}

// transcribeMessage serves Transcrever and Tentar de novo: it creates or
// reopens the transcription of a received audio and returns its state.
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
