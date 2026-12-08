package helpdeskhttp

import (
	"io"
	"net/http"
	"strconv"

	"github.com/gcaspp-labs/xet/backend/internal/platform/httpx"
)

func (h *Handler) getContactPhotoThumbnail(w http.ResponseWriter, r *http.Request) {
	h.serveContactPhoto(w, r, true)
}

func (h *Handler) getContactPhoto(w http.ResponseWriter, r *http.Request) {
	h.serveContactPhoto(w, r, false)
}

func (h *Handler) serveContactPhoto(w http.ResponseWriter, r *http.Request, thumbnail bool) {
	contactID, ok := httpx.URLID(w, r, "contactID", "Contato não encontrado.")
	if !ok {
		return
	}
	file, content, err := h.service.ContactPhoto(r.Context(), contactID, thumbnail)
	if err != nil {
		h.ticketError(w, r, err)
		return
	}
	defer func() { _ = content.Close() }()
	w.Header().Set("Content-Type", file.MimeType)
	w.Header().Set("Content-Disposition", "inline")
	w.Header().Set("Content-Security-Policy", "sandbox")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cache-Control", "private, max-age=31536000, immutable")
	w.Header().Set("Content-Length", strconv.FormatInt(file.SizeBytes, 10))
	_, _ = io.Copy(w, content)
}
