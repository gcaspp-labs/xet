package helpdeskhttp

import (
	"errors"
	"fmt"
	"io"
	"mime"
	"net/http"
	"path/filepath"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgtype"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
	"github.com/gcaspp-labs/xet/backend/internal/platform/httpx"
)

const multipartOverhead = 1 << 20

type messageResponse struct {
	ID                  int64                         `json:"id"`
	TicketID            int64                         `json:"ticketId"`
	Direction           db.MessageDirection           `json:"direction"`
	Origin              db.MessageOrigin              `json:"origin"`
	Type                db.MessageType                `json:"type"`
	Body                *string                       `json:"body"`
	Status              *db.MessageStatus             `json:"status"`
	FailureReason       *string                       `json:"failureReason"`
	ClientRequestID     *string                       `json:"clientRequestId"`
	SentAt              time.Time                     `json:"sentAt"`
	Author              *httpx.Ref                    `json:"author"`
	Media               *mediaResponse                `json:"media"`
	Reactions           reactionsResponse             `json:"reactions"`
	Quote               *quoteResponse                `json:"quote"`
	EditedAt            *time.Time                    `json:"editedAt"`
	Deletion            *deletionResponse             `json:"deletion"`
	ContactCards        []contactCardResponse         `json:"contactCards"`
	Preview             *previewResponse              `json:"preview"`
	Transcription       *messageTranscriptionResponse `json:"transcription"`
	Forwarded           bool                          `json:"forwarded"`
	ForwardedFrequently bool                          `json:"forwardedFrequently"`
}

type messageTranscriptionResponse struct {
	Status helpdesk.TranscriptionStatus `json:"status"`
	Text   *string                      `json:"text"`
}

type previewResponse struct {
	URL              string  `json:"url"`
	Title            string  `json:"title"`
	Description      *string `json:"description"`
	ThumbnailMediaID *int64  `json:"thumbnailMediaId"`
}

type quoteResponse struct {
	MessageID *int64          `json:"messageId"`
	Type      *db.MessageType `json:"type"`
	Text      *string         `json:"text"`
}

type reactionsResponse struct {
	Customer *customerReactionResponse `json:"customer"`
	Sector   *sectorReactionResponse   `json:"sector"`
}

type customerReactionResponse struct {
	Emoji string    `json:"emoji"`
	At    time.Time `json:"at"`
}

type sectorReactionResponse struct {
	Emoji    string     `json:"emoji"`
	At       time.Time  `json:"at"`
	By       *httpx.Ref `json:"by"`
	ViaPhone bool       `json:"viaPhone"`
}

type deletionResponse struct {
	At     time.Time               `json:"at"`
	Scope  db.MessageDeletionScope `json:"scope"`
	Origin db.MessageOrigin        `json:"origin"`
}

type contactCardResponse struct {
	Name         string                 `json:"name"`
	Organization *string                `json:"organization"`
	Phones       []contactPhoneResponse `json:"phones"`
}

type contactPhoneResponse struct {
	Phone      string  `json:"phone"`
	WhatsAppID *string `json:"whatsAppId"`
}

func toContactCardResponses(cards []helpdesk.ContactCard) []contactCardResponse {
	if cards == nil {
		return nil
	}
	out := make([]contactCardResponse, len(cards))
	for i, c := range cards {
		out[i] = contactCardResponse{Name: c.Name, Organization: c.Organization, Phones: make([]contactPhoneResponse, len(c.Phones))}
		for j, p := range c.Phones {
			out[i].Phones[j] = contactPhoneResponse{Phone: p.Phone, WhatsAppID: p.WhatsAppID}
		}
	}
	return out
}

func toMessageResponse(m db.ListTicketMessagesRow, transcription *helpdesk.Transcription) (messageResponse, error) {
	cards, err := helpdesk.ReadContactCards(m.ContactCards)
	if err != nil {
		return messageResponse{}, err
	}
	out := messageResponse{
		ID: m.ID, TicketID: m.TicketID, Direction: m.Direction, Origin: m.Origin, Type: m.Type,
		Body: m.Body, FailureReason: m.FailureReason, SentAt: m.SentAt, EditedAt: m.EditedAt,
		ContactCards: toContactCardResponses(cards),
		Forwarded:    m.Forwarded, ForwardedFrequently: m.ForwardedFrequently,
	}
	if transcription != nil {
		out.Transcription = &messageTranscriptionResponse{Status: transcription.Status, Text: transcription.Text}
	}
	if m.DeletedAt != nil && m.DeletionScope.Valid && m.DeletionOrigin.Valid {
		out.Deletion = &deletionResponse{At: *m.DeletedAt, Scope: m.DeletionScope.MessageDeletionScope, Origin: m.DeletionOrigin.MessageOrigin}
	}
	if m.Status.Valid {
		out.Status = &m.Status.MessageStatus
	}
	if m.ClientRequestID.Valid {
		clientRequestID := m.ClientRequestID.String()
		out.ClientRequestID = &clientRequestID
	}
	if m.AuthorID != nil && m.AuthorName != nil {
		out.Author = &httpx.Ref{ID: *m.AuthorID, Name: *m.AuthorName}
	}
	if m.MediaID != nil && m.MediaMimeType != nil && m.MediaSizeBytes != nil {
		out.Media = &mediaResponse{ID: *m.MediaID, MimeType: *m.MediaMimeType, FileName: m.MediaFileName, SizeBytes: *m.MediaSizeBytes, DurationSeconds: m.MediaDurationSeconds}
	}
	if m.CustomerReactionEmoji != nil && m.CustomerReactionAt != nil {
		out.Reactions.Customer = &customerReactionResponse{Emoji: *m.CustomerReactionEmoji, At: *m.CustomerReactionAt}
	}
	if m.SectorReactionEmoji != nil && m.SectorReactionAt != nil {
		r := &sectorReactionResponse{Emoji: *m.SectorReactionEmoji, At: *m.SectorReactionAt, ViaPhone: m.SectorReactionViaPhone != nil && *m.SectorReactionViaPhone}
		if m.SectorReactionAuthorID != nil && m.SectorReactionAuthorName != nil {
			r.By = &httpx.Ref{ID: *m.SectorReactionAuthorID, Name: *m.SectorReactionAuthorName}
		}
		out.Reactions.Sector = r
	}
	if m.QuotedExternalMessageID != nil {
		out.Quote = &quoteResponse{MessageID: m.QuotedMessageID, Text: m.QuotedBody}
		if m.QuotedType.Valid {
			out.Quote.Type = &m.QuotedType.MessageType
		}
	}
	if m.PreviewUrl != nil && m.PreviewTitle != nil {
		out.Preview = &previewResponse{
			URL: *m.PreviewUrl, Title: *m.PreviewTitle,
			Description: m.PreviewDescription, ThumbnailMediaID: m.PreviewMediaID,
		}
	}
	return out, nil
}

type sentMessageResponse struct {
	ID            int64             `json:"id"`
	TicketID      int64             `json:"ticketId"`
	Status        *db.MessageStatus `json:"status"`
	FailureReason *string           `json:"failureReason"`
}

func toSentMessageResponse(m db.Message) sentMessageResponse {
	out := sentMessageResponse{ID: m.ID, TicketID: m.TicketID, FailureReason: m.FailureReason}
	if m.Status.Valid {
		out.Status = &m.Status.MessageStatus
	}
	return out
}

func (h *Handler) listMessages(w http.ResponseWriter, r *http.Request) {
	ticketID, ok := urlTicketID(w, r)
	if !ok {
		return
	}
	rows, err := h.service.Messages(r.Context(), auth.CurrentUser(r.Context()), ticketID)
	if err != nil {
		h.ticketError(w, r, err)
		return
	}
	out := make([]messageResponse, len(rows))
	for i, m := range rows {
		if out[i], err = toMessageResponse(m, h.service.ConversationTranscription(m)); err != nil {
			httpx.InternalError(h.logger, w, r, err)
			return
		}
	}
	httpx.WriteJSON(w, http.StatusOK, out)
}

type textMessageRequest struct {
	ClientRequestID string `json:"clientRequestId" validate:"required,uuid"`
	Body            string `json:"body" validate:"required,max=65536"`
	QuotedMessageID *int64 `json:"quotedMessageId"`
}

func (h *Handler) sendMessage(w http.ResponseWriter, r *http.Request) {
	ticketID, ok := urlTicketID(w, r)
	if !ok {
		return
	}
	var out helpdesk.Outgoing
	mediaType, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if mediaType == "multipart/form-data" {
		if out, ok = h.readFileMessage(w, r); !ok {
			return
		}
	} else {
		var req textMessageRequest
		if !httpx.DecodeJSON(w, r, &req) {
			return
		}
		if strings.TrimSpace(req.Body) == "" {
			httpx.WriteError(w, http.StatusUnprocessableEntity, "Escreva a mensagem.")
			return
		}
		out.Body = req.Body
		out.QuotedMessageID = req.QuotedMessageID
		if !parseRequestID(w, req.ClientRequestID, &out.ClientRequestID) {
			return
		}
	}

	msg, err := h.service.Send(r.Context(), h.provider, auth.CurrentUser(r.Context()), ticketID, out)
	if err != nil {
		h.ticketError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, toSentMessageResponse(msg))
}

type contactMessageRequest struct {
	ClientRequestID string `json:"clientRequestId" validate:"required,uuid"`
	ContactID       int64  `json:"contactId" validate:"required"`
	QuotedMessageID *int64 `json:"quotedMessageId"`
}

func (h *Handler) sendContact(w http.ResponseWriter, r *http.Request) {
	ticketID, ok := urlTicketID(w, r)
	if !ok {
		return
	}
	var req contactMessageRequest
	if !httpx.DecodeJSON(w, r, &req) {
		return
	}
	out := helpdesk.Outgoing{CardContactID: &req.ContactID, QuotedMessageID: req.QuotedMessageID}
	if !parseRequestID(w, req.ClientRequestID, &out.ClientRequestID) {
		return
	}
	msg, err := h.service.Send(r.Context(), h.provider, auth.CurrentUser(r.Context()), ticketID, out)
	switch {
	case errors.Is(err, helpdesk.ErrUnknownContact):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Contato não encontrado.")
		return
	case errors.Is(err, helpdesk.ErrContactNotSendable):
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Só é possível enviar contatos cadastrados com telefone.")
		return
	case err != nil:
		h.ticketError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, toSentMessageResponse(msg))
}

func (h *Handler) readFileMessage(w http.ResponseWriter, r *http.Request) (helpdesk.Outgoing, bool) {
	var out helpdesk.Outgoing
	tooLarge := fmt.Sprintf("O arquivo passa de %d MB.", helpdesk.MaxFileSize>>20)
	r.Body = http.MaxBytesReader(w, r.Body, helpdesk.MaxFileSize+multipartOverhead)
	if err := r.ParseMultipartForm(helpdesk.MaxFileSize + multipartOverhead); err != nil {
		var maxErr *http.MaxBytesError
		if errors.As(err, &maxErr) {
			httpx.WriteError(w, http.StatusRequestEntityTooLarge, tooLarge)
		} else {
			httpx.WriteError(w, http.StatusBadRequest, "Requisição inválida.")
		}
		return out, false
	}
	defer func() { _ = r.MultipartForm.RemoveAll() }()

	if !parseRequestID(w, r.FormValue("clientRequestId"), &out.ClientRequestID) {
		return out, false
	}
	if raw := strings.TrimSpace(r.FormValue("quotedMessageId")); raw != "" {
		id, err := strconv.ParseInt(raw, 10, 64)
		if err != nil {
			httpx.WriteError(w, http.StatusUnprocessableEntity, "Não é possível responder citando esta mensagem.")
			return out, false
		}
		out.QuotedMessageID = &id
	}
	file, header, err := r.FormFile("file")
	if errors.Is(err, http.ErrMissingFile) {
		file, header, err = r.FormFile("voice")
		out.Voice = err == nil
	}
	if err != nil {
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Escolha um arquivo.")
		return out, false
	}
	defer func() { _ = file.Close() }()
	if header.Size > helpdesk.MaxFileSize {
		httpx.WriteError(w, http.StatusRequestEntityTooLarge, tooLarge)
		return out, false
	}
	data, err := io.ReadAll(file)
	if err != nil {
		httpx.InternalError(h.logger, w, r, err)
		return out, false
	}
	if len(data) == 0 {
		httpx.WriteError(w, http.StatusUnprocessableEntity, "O arquivo está vazio.")
		return out, false
	}
	mimeType := header.Header.Get("Content-Type")
	if mimeType == "" || mimeType == "application/octet-stream" {
		mimeType = http.DetectContentType(data)
	}
	if !out.Voice {
		out.Body = strings.TrimSpace(r.FormValue("caption"))
	}
	out.File = &messaging.Media{Data: data, MimeType: mimeType, FileName: filepath.Base(header.Filename)}
	return out, true
}

func parseRequestID(w http.ResponseWriter, raw string, dst *pgtype.UUID) bool {
	if err := dst.Scan(raw); err != nil || !dst.Valid {
		httpx.WriteError(w, http.StatusUnprocessableEntity, "Identificador de envio inválido.")
		return false
	}
	return true
}

func (h *Handler) retryMessage(w http.ResponseWriter, r *http.Request) {
	messageID, ok := httpx.URLID(w, r, "messageID", "Mensagem não encontrada.")
	if !ok {
		return
	}
	msg, err := h.service.Retry(r.Context(), h.provider, auth.CurrentUser(r.Context()), messageID)
	if err != nil {
		h.ticketError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, toSentMessageResponse(msg))
}

type reactionRequest struct {
	Emoji string `json:"emoji"`
}

type reactionResult struct {
	Emoji *string `json:"emoji"`
}

func (h *Handler) reactToMessage(w http.ResponseWriter, r *http.Request) {
	messageID, ok := httpx.URLID(w, r, "messageID", "Mensagem não encontrada.")
	if !ok {
		return
	}
	var req reactionRequest
	if !httpx.DecodeJSON(w, r, &req) {
		return
	}
	emoji, err := h.service.React(r.Context(), h.provider, auth.CurrentUser(r.Context()), messageID, req.Emoji)
	if err != nil {
		h.ticketError(w, r, err)
		return
	}
	httpx.WriteJSON(w, http.StatusOK, reactionResult{Emoji: emoji})
}
