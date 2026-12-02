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

// Room for the multipart headers and the text fields around the file.
const multipartOverhead = 1 << 20

type messageResponse struct {
	ID            int64               `json:"id"`
	TicketID      int64               `json:"ticketId"`
	Direction     db.MessageDirection `json:"direction"`
	Origin        db.MessageOrigin    `json:"origin"`
	Type          db.MessageType      `json:"type"`
	Body          *string             `json:"body"`
	Status        *db.MessageStatus   `json:"status"`
	FailureReason *string             `json:"failureReason"`
	SentAt        time.Time           `json:"sentAt"`
	Author        *httpx.Ref          `json:"author"`
	Media         *mediaResponse      `json:"media"`
	Reactions     reactionsResponse   `json:"reactions"`
	Quote         *quoteResponse      `json:"quote"`
	// EditedAt is the time of the current version, when the message was edited.
	EditedAt *time.Time        `json:"editedAt"`
	Deletion *deletionResponse `json:"deletion"`
	// ContactCards are the cards of a contact message, in order; null in the
	// other types.
	ContactCards []contactCardResponse `json:"contactCards"`
	// Preview is the card of a link of a received message; null in the other
	// messages.
	Preview *previewResponse `json:"preview"`
	// Transcription is the state of the audio transcription for the screen,
	// null when there is nothing to show.
	Transcription *messageTranscriptionResponse `json:"transcription"`
}

// messageTranscriptionResponse is the transcription block of a message of the
// conversation. Status is the state the screen shows (none, pending,
// processing, done, failed or too_long), and Text comes only when done.
type messageTranscriptionResponse struct {
	Status helpdesk.TranscriptionStatus `json:"status"`
	Text   *string                      `json:"text"`
}

// previewResponse is the card of a link of a received message: the title and
// the description come from WhatsApp, and the thumbnail opens at /api/media.
type previewResponse struct {
	URL              string  `json:"url"`
	Title            string  `json:"title"`
	Description      *string `json:"description"`
	ThumbnailMediaID *int64  `json:"thumbnailMediaId"`
}

// quoteResponse is the message a reply cites; null when there is no quote.
// MessageID links to the quoted message only when it is in the same ticket.
// Type and Text are the snippet the provider delivered, and may be null: with
// a link, the panel shows the linked message; without both, "mensagem
// indisponível".
type quoteResponse struct {
	MessageID *int64          `json:"messageId"`
	Type      *db.MessageType `json:"type"`
	Text      *string         `json:"text"`
}

// reactionsResponse holds the current reaction of each side of a message; a
// side without reaction is null.
type reactionsResponse struct {
	Customer *customerReactionResponse `json:"customer"`
	Sector   *sectorReactionResponse   `json:"sector"`
}

type customerReactionResponse struct {
	Emoji string    `json:"emoji"`
	At    time.Time `json:"at"`
}

// sectorReactionResponse tells who reacted for the sector: the agent (by), or
// viaPhone when it came from the phone of the sector. Both are empty when the
// provider does not say, and nothing may depend on either.
type sectorReactionResponse struct {
	Emoji    string     `json:"emoji"`
	At       time.Time  `json:"at"`
	By       *httpx.Ref `json:"by"`
	ViaPhone bool       `json:"viaPhone"`
}

// deletionResponse is the deletion of a message, whose content is kept.
type deletionResponse struct {
	At     time.Time               `json:"at"`
	Scope  db.MessageDeletionScope `json:"scope"`
	Origin db.MessageOrigin        `json:"origin"`
}

// contactCardResponse is a card of a contact message in the API.
type contactCardResponse struct {
	Name         string                 `json:"name"`
	Organization *string                `json:"organization"`
	Phones       []contactPhoneResponse `json:"phones"`
}

type contactPhoneResponse struct {
	Phone      string  `json:"phone"`
	WhatsAppID *string `json:"whatsAppId"`
}

// toContactCardResponses maps the recorded cards to the API shape.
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

// sentMessageResponse is the message right after a send or retry; the panel
// reloads the conversation for the author name and the file details.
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

// sendMessage sends a text (JSON) or a file (multipart, fields
// clientRequestId, file and an optional caption) to the contact. Both take an
// optional quotedMessageId: the message of the ticket it replies to.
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

// sendContact sends a contact of the directory to the contact of the ticket
// as a WhatsApp contact card, with an optional quotedMessageId as the other
// messages. The backend builds the card from the registration.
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
	// A recording to go as a voice message comes in the voice field.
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

// reactionResult is the reaction the sector shows after the request: the
// emoji, or null when the request removed it. The panel reloads the
// conversation for who reacted.
type reactionResult struct {
	Emoji *string `json:"emoji"`
}

// reactToMessage sets the reaction of the sector to the message; the emoji
// the sector already shows removes it.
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
