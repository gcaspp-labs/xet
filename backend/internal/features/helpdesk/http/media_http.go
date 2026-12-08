package helpdeskhttp

import (
	"fmt"
	"io"
	"mime"
	"net/http"
	"strings"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/platform/httpx"
)

type mediaResponse struct {
	ID              int64   `json:"id"`
	MimeType        string  `json:"mimeType"`
	FileName        *string `json:"fileName"`
	SizeBytes       int64   `json:"sizeBytes"`
	DurationSeconds *int32  `json:"durationSeconds"`
}

func (h *Handler) getMedia(w http.ResponseWriter, r *http.Request) {
	mediaID, ok := httpx.URLID(w, r, "mediaID", "Arquivo não encontrado.")
	if !ok {
		return
	}
	file, content, err := h.service.Media(r.Context(), auth.CurrentUser(r.Context()), mediaID)
	if err != nil {
		h.ticketError(w, r, err)
		return
	}
	defer func() { _ = content.Close() }()
	name := fmt.Sprintf("arquivo-%d", file.ID)
	if file.FileName != nil {
		name = *file.FileName
	}
	disposition := "attachment"
	if r.URL.Query().Get("download") != "1" && isPlayable(file.MimeType) {
		disposition = "inline"
	}
	w.Header().Set("Content-Type", file.MimeType)
	w.Header().Set("Content-Disposition", mime.FormatMediaType(disposition, map[string]string{"filename": name}))
	w.Header().Set("Content-Security-Policy", "sandbox")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cache-Control", "private, max-age=86400")
	if seeker, ok := content.(io.ReadSeeker); ok {
		http.ServeContent(w, r, "", file.CreatedAt, seeker)
		return
	}
	w.Header().Set("Content-Length", fmt.Sprint(file.SizeBytes))
	_, _ = io.Copy(w, content)
}

func isPlayable(mimeType string) bool {
	switch {
	case strings.HasPrefix(mimeType, "image/svg"):
		return false
	case strings.HasPrefix(mimeType, "image/"), strings.HasPrefix(mimeType, "video/"), strings.HasPrefix(mimeType, "audio/"):
		return true
	default:
		return mimeType == "application/pdf"
	}
}
