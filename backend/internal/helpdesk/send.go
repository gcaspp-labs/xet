package helpdesk

import (
	"context"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/core/realtime"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/helpdesk/audio"
	"github.com/gcaspp-labs/xet/backend/internal/helpdesk/messaging"
)

// MaxFileSize is the largest attachment sent through the panel (spec.md, Conversa).
const MaxFileSize = 16 << 20

// sendTimeout bounds a delivery to the provider, which goes on even if the
// request that started it is cancelled.
const sendTimeout = 2 * time.Minute

// Failure reasons shown to the agent next to a failed message.
const (
	reasonNotConnected    = "Número do setor desconectado."
	reasonContactNotFound = "Este telefone não tem WhatsApp."
	reasonProvider        = "O WhatsApp não aceitou a mensagem."
	reasonRestarted       = "O serviço foi reiniciado durante o envio."
)

// Outgoing is a message an agent sends from the panel: a text, a file with
// an optional caption, audio recorded in the browser to go as a voice
// message (Voice), without caption, or the card of a registered contact
// (CardContactID), without caption either. QuotedMessageID, when set, is the
// message of the same ticket it replies to.
type Outgoing struct {
	ClientRequestID pgtype.UUID
	Body            string
	File            *messaging.Media
	Voice           bool
	CardContactID   *int64
	QuotedMessageID *int64
}

// fileType picks how an attachment goes to WhatsApp: JPEG and PNG as image,
// MP4 as video, anything else as a document with its file name.
func fileType(mimeType string) messaging.MessageType {
	switch strings.ToLower(strings.TrimSpace(strings.Split(mimeType, ";")[0])) {
	case "image/jpeg", "image/png":
		return messaging.TypeImage
	case "video/mp4":
		return messaging.TypeVideo
	default:
		return messaging.TypeDocument
	}
}

// Messages returns the conversation of the ticket in the order it happened.
func (s *Service) Messages(ctx context.Context, actor auth.User, ticketID int64) ([]db.ListTicketMessagesRow, error) {
	if _, err := s.viewable(ctx, actor, ticketID); err != nil {
		return nil, err
	}
	rows, err := s.q.ListTicketMessages(ctx, ticketID)
	if err != nil {
		return nil, fmt.Errorf("list messages: %w", err)
	}
	return rows, nil
}

// Send records a message of the assignee as pending, commits, and only then
// hands it to the provider, updating its status with the result. The
// client_request_id makes a repeated request return the recorded message
// without sending it again.
func (s *Service) Send(ctx context.Context, provider messaging.Provider, actor auth.User, ticketID int64, out Outgoing) (db.Message, error) {
	if m, err := s.q.GetMessageByClientRequestID(ctx, out.ClientRequestID); err == nil {
		return repeated(m, actor, ticketID)
	} else if !errors.Is(err, pgx.ErrNoRows) {
		return db.Message{}, fmt.Errorf("get message by request: %w", err)
	}
	if _, err := s.accessible(ctx, actor, ticketID); err != nil {
		return db.Message{}, err
	}

	msgType := messaging.TypeText
	var cards []byte
	if out.CardContactID != nil {
		var err error
		if cards, err = s.cardOf(ctx, *out.CardContactID); err != nil {
			return db.Message{}, err
		}
		msgType, out.Body = messaging.TypeContact, ""
	}
	var media *db.CreateMediaFileParams
	if out.File != nil {
		file := *out.File
		msgType = fileType(file.MimeType)
		if out.Voice {
			data, seconds, err := audio.ToVoice(ctx, file.Data)
			if errors.Is(err, audio.ErrInvalid) {
				slog.Warn("convert recorded audio", "ticket_id", ticketID, "error", err)
				return db.Message{}, ErrInvalidAudio
			}
			if err != nil {
				return db.Message{}, fmt.Errorf("convert recorded audio: %w", err)
			}
			msgType, out.Body = messaging.TypeAudio, ""
			file = messaging.Media{Data: data, MimeType: audio.VoiceMimeType, DurationSeconds: seconds}
		}
		var err error
		media, err = s.storeMedia(ctx, file, time.Now())
		if err != nil {
			return db.Message{}, err
		}
	}

	var msg db.Message
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		t, err := db.AsTicket(q.GetTicketForUpdate(ctx, ticketID))
		if err != nil {
			return fmt.Errorf("lock ticket: %w", err)
		}
		if err := conducts(t, actor); err != nil {
			return err
		}
		// Checked with the ticket locked: the quoted message may have been
		// sent or failed since the request started.
		quote, err := quoteFor(ctx, q, t.ID, out.QuotedMessageID)
		if err != nil {
			return err
		}
		var mediaID *int64
		if media != nil {
			m, err := q.CreateMediaFile(ctx, *media)
			if err != nil {
				return fmt.Errorf("create media file: %w", err)
			}
			mediaID = &m.ID
		}
		// The voice message and the card go without caption, so they have
		// no prefix.
		body := optional(out.Body)
		if msgType != messaging.TypeAudio && msgType != messaging.TypeContact {
			prefixed, err := withNickname(ctx, q, actor.ID, out.Body)
			if err != nil {
				return err
			}
			body = &prefixed
		}
		msg, err = q.CreateAgentMessage(ctx, db.CreateAgentMessageParams{
			TicketID:        t.ID,
			SectorID:        t.SectorID,
			ContactID:       t.ContactID,
			AuthorID:        &actor.ID,
			Type:            db.MessageType(msgType),
			Body:            body,
			MediaID:         mediaID,
			ClientRequestID: out.ClientRequestID,
			ContactCards:    cards,

			QuotedExternalMessageID: quote.QuotedExternalMessageID,
			QuotedMessageID:         quote.QuotedMessageID,
			QuotedType:              quote.QuotedType,
			QuotedBody:              quote.QuotedBody,
		})
		if errors.Is(err, pgx.ErrNoRows) {
			return errDuplicate
		}
		if err != nil {
			return fmt.Errorf("create message: %w", err)
		}
		return nil
	})
	if errors.Is(err, errDuplicate) {
		// A concurrent request with the same client_request_id won.
		m, err := s.q.GetMessageByClientRequestID(ctx, out.ClientRequestID)
		if err != nil {
			return db.Message{}, fmt.Errorf("get message by request: %w", err)
		}
		return repeated(m, actor, ticketID)
	}
	if err != nil {
		return db.Message{}, err
	}
	s.hub.Publish(realtime.TicketChanged(msg.SectorID, msg.TicketID))
	return s.deliver(ctx, provider, msg), nil
}

// recordedQuote is the quote of a message as it is recorded: the link to the
// quoted message and the snippet of it that the client sees.
type recordedQuote struct {
	QuotedExternalMessageID *string
	QuotedMessageID         *int64
	QuotedType              db.NullMessageType
	QuotedBody              *string
}

// quoteFor checks the message the agent quotes and returns what to record of
// it; the zero value when there is no quote. Only a message of the same
// ticket that WhatsApp knows (received, or sent with its ID) is quoted, and
// not one shown as unsupported (locations, old reaction notices). Any other
// is refused the same way, without telling whether it exists.
func quoteFor(ctx context.Context, q *db.Queries, ticketID int64, quotedID *int64) (recordedQuote, error) {
	if quotedID == nil {
		return recordedQuote{}, nil
	}
	m, err := q.GetMessage(ctx, *quotedID)
	if errors.Is(err, pgx.ErrNoRows) {
		return recordedQuote{}, ErrNotQuotable
	}
	if err != nil {
		return recordedQuote{}, fmt.Errorf("get quoted message: %w", err)
	}
	if m.TicketID != ticketID || !reactable(m) || m.Type == db.MessageTypeUnsupported {
		return recordedQuote{}, ErrNotQuotable
	}
	// The snippet follows the rule of received quotes: the text, the caption
	// of an image or video, the name of a document (its caption without a
	// name), nothing for audio and stickers, the name of the first card of a
	// contact; media_unavailable keeps its caption or name.
	text := m.Body
	switch m.Type {
	case db.MessageTypeAudio, db.MessageTypeSticker:
		text = nil
	case db.MessageTypeContact:
		name, err := firstCardName(m.ContactCards)
		if err != nil {
			return recordedQuote{}, err
		}
		text = &name
	case db.MessageTypeDocument:
		if m.MediaID != nil {
			f, err := q.GetMediaFile(ctx, *m.MediaID)
			if err != nil {
				return recordedQuote{}, fmt.Errorf("get quoted file: %w", err)
			}
			if f.FileName != nil && *f.FileName != "" {
				text = f.FileName
			}
		}
	}
	if text != nil && *text == "" {
		text = nil
	}
	return recordedQuote{
		QuotedExternalMessageID: m.ExternalMessageID,
		QuotedMessageID:         &m.ID,
		QuotedType:              db.NullMessageType{MessageType: m.Type, Valid: true},
		QuotedBody:              text,
	}, nil
}

// withNickname puts the current nickname of the sender before the text, as the
// client sees it. A blank text is an attachment without caption, since an empty
// text message was refused before getting here. The result is what gets
// recorded: retries and repeated requests never prefix it again.
func withNickname(ctx context.Context, q *db.Queries, userID int64, body string) (string, error) {
	nickname, err := q.GetUserNickname(ctx, userID)
	if err != nil {
		return "", fmt.Errorf("get nickname: %w", err)
	}
	return formatNickname(nickname, body), nil
}

func formatNickname(nickname, body string) string {
	if strings.TrimSpace(body) == "" {
		return "*" + nickname + ":*"
	}
	return "*" + nickname + ":*\n" + body
}

// repeated returns the message of a repeated request, refusing a request ID
// that belongs to another ticket or author.
func repeated(m db.Message, actor auth.User, ticketID int64) (db.Message, error) {
	if m.TicketID != ticketID || m.AuthorID == nil || *m.AuthorID != actor.ID {
		return db.Message{}, ErrRequestReused
	}
	return m, nil
}

// Retry sends again a failed message of the ticket, with the same
// idempotency key, so the provider does not duplicate a message that went
// out before the failure was recorded. Only the assignee retries.
func (s *Service) Retry(ctx context.Context, provider messaging.Provider, actor auth.User, messageID int64) (db.Message, error) {
	current, err := s.q.GetMessage(ctx, messageID)
	if errors.Is(err, pgx.ErrNoRows) {
		return db.Message{}, ErrMessageNotFound
	}
	if err != nil {
		return db.Message{}, fmt.Errorf("get message: %w", err)
	}
	if _, err := s.accessible(ctx, actor, current.TicketID); err != nil {
		return db.Message{}, err
	}
	if current.Origin != db.MessageOriginAgent {
		return db.Message{}, ErrNotFailed
	}
	// A deleted message is never sent again; the query checks it once more
	// with the ticket locked.
	if current.DeletedAt != nil {
		return db.Message{}, NotChangeableError{Reason: retryDeleted}
	}

	var msg db.Message
	err = s.withMessageTicket(ctx, messageID, func(q *db.Queries, t db.Ticket) error {
		if err := conducts(t, actor); err != nil {
			return err
		}
		var err error
		msg, err = q.RetryMessage(ctx, messageID)
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNotFailed
		}
		if err != nil {
			return fmt.Errorf("retry message: %w", err)
		}
		return nil
	})
	if err != nil {
		return db.Message{}, err
	}
	s.hub.Publish(realtime.TicketChanged(msg.SectorID, msg.TicketID))
	return s.deliver(ctx, provider, msg), nil
}

// deliver hands a pending message to the provider, outside any transaction,
// and records the result. A failure is recorded on the message, which the
// agent may retry; it is not an error of the request.
func (s *Service) deliver(ctx context.Context, provider messaging.Provider, msg db.Message) db.Message {
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), sendTimeout)
	defer cancel()

	externalID, err := s.send(ctx, provider, msg)
	var updated db.Message
	if err == nil {
		updated, err = s.markSent(ctx, msg, externalID)
	} else {
		slog.Warn("send message", "message_id", msg.ID, "error", err)
		reason := failureReason(err)
		updated, err = s.q.MarkMessageFailed(ctx, db.MarkMessageFailedParams{ID: msg.ID, FailureReason: &reason})
	}
	if err != nil {
		// Marked failed by a restart meanwhile, or the database is gone: the
		// message stays as it is and the panel shows its current status.
		slog.Error("record send result", "message_id", msg.ID, "error", err)
		if m, getErr := s.q.GetMessage(ctx, msg.ID); getErr == nil {
			updated = m
		} else {
			updated = msg
		}
	}
	s.hub.Publish(realtime.TicketChanged(msg.SectorID, ticketIDOf(msg, updated)))
	return updated
}

// ticketIDOf is the ticket the message is in after recording: a merge may have
// moved it while the answer of the provider was on its way, and the panels of
// the current ticket are the ones to notify.
func ticketIDOf(before, after db.Message) int64 {
	if after.TicketID != 0 {
		return after.TicketID
	}
	return before.TicketID
}

func (s *Service) send(ctx context.Context, provider messaging.Provider, msg db.Message) (string, error) {
	to, err := s.recipient(ctx, provider, msg.SectorID, msg.ContactID)
	if err != nil {
		return "", err
	}
	key := msg.ClientRequestID.String()
	body := ""
	if msg.Body != nil {
		body = *msg.Body
	}

	quote, err := s.sentQuote(ctx, msg)
	if err != nil {
		return "", err
	}

	if msg.Type == db.MessageTypeContact {
		card, err := sentCard(msg.ContactCards)
		if err != nil {
			return "", err
		}
		return provider.SendContact(ctx, messaging.ContactMessage{SectorID: msg.SectorID, To: to, Card: card, IdempotencyKey: key, Quote: quote})
	}
	if msg.MediaID == nil {
		return provider.SendText(ctx, messaging.TextMessage{SectorID: msg.SectorID, To: to, Body: body, IdempotencyKey: key, Quote: quote})
	}
	file, err := s.q.GetMediaFile(ctx, *msg.MediaID)
	if err != nil {
		return "", fmt.Errorf("get media file: %w", err)
	}
	data, err := s.readFile(ctx, file.StorageKey)
	if err != nil {
		return "", err
	}
	media := messaging.Media{Data: data, MimeType: file.MimeType}
	if file.FileName != nil {
		media.FileName = *file.FileName
	}
	if file.DurationSeconds != nil {
		media.DurationSeconds = int(*file.DurationSeconds)
	}
	if messaging.MessageType(msg.Type) == messaging.TypeAudio {
		// The drawing describes the bytes that go, so it is read from the
		// stored file, as on every send and retry. Without it the note still
		// plays: it is cosmetic.
		waveform, err := audio.Waveform(ctx, data)
		if err != nil {
			slog.Warn("voice note waveform", "message_id", msg.ID, "error", err)
		}
		media.Waveform = waveform
	}
	return provider.SendMedia(ctx, messaging.MediaMessage{
		SectorID: msg.SectorID, To: to, Type: messaging.MessageType(msg.Type), Media: media, Caption: body, IdempotencyKey: key, Quote: quote,
	})
}

// sentQuote is the recorded quote of a message, as the provider takes it. It
// is read from the message, so a retry repeats the same quote.
func (s *Service) sentQuote(ctx context.Context, msg db.Message) (*messaging.Quote, error) {
	if msg.QuotedExternalMessageID == nil {
		return nil, nil
	}
	quote := &messaging.Quote{ExternalMessageID: *msg.QuotedExternalMessageID}
	if msg.QuotedMessageID != nil {
		quoted, err := s.q.GetMessage(ctx, *msg.QuotedMessageID)
		if err != nil {
			return nil, fmt.Errorf("get quoted message: %w", err)
		}
		quote.FromSector = quoted.Direction == db.MessageDirectionOutbound
	}
	if msg.QuotedType.Valid {
		quote.Snippet = &messaging.QuoteSnippet{Type: messaging.MessageType(msg.QuotedType.MessageType)}
		if msg.QuotedBody != nil {
			quote.Snippet.Text = *msg.QuotedBody
		}
	}
	return quote, nil
}

// recipient returns the provider contact ID of the contact, resolving the
// phone when the provider ID is not known yet.
func (s *Service) recipient(ctx context.Context, provider messaging.Provider, sectorID, contactID int64) (string, error) {
	contact, err := s.q.GetContactWithOrganization(ctx, contactID)
	if err != nil {
		return "", fmt.Errorf("get contact: %w", err)
	}
	switch {
	case contact.Contact.ExternalContactID != nil:
		return *contact.Contact.ExternalContactID, nil
	case contact.Contact.Phone != nil:
		return provider.ResolveContact(ctx, sectorID, *contact.Contact.Phone)
	default:
		return "", messaging.ErrContactNotFound
	}
}

func (s *Service) readFile(ctx context.Context, key string) ([]byte, error) {
	r, err := s.storage.Open(ctx, key)
	if err != nil {
		return nil, fmt.Errorf("open media: %w", err)
	}
	defer func() { _ = r.Close() }()
	data, err := io.ReadAll(r)
	if err != nil {
		return nil, fmt.Errorf("read media: %w", err)
	}
	return data, nil
}

func failureReason(err error) string {
	switch {
	case errors.Is(err, messaging.ErrNotConnected):
		return reasonNotConnected
	case errors.Is(err, messaging.ErrContactNotFound):
		return reasonContactNotFound
	default:
		return reasonProvider
	}
}

// FailPending marks the messages left pending by a previous run as failed,
// for the agents to retry. It runs when the service starts, before the API
// accepts requests.
func (s *Service) FailPending(ctx context.Context) (int64, error) {
	reason := reasonRestarted
	n, err := s.q.FailPendingMessages(ctx, &reason)
	if err != nil {
		return 0, fmt.Errorf("fail pending messages: %w", err)
	}
	return n, nil
}

// HandleStatus records the delivery progress reported by the provider.
func (s *Service) HandleStatus(ctx context.Context, ev messaging.StatusUpdated) error {
	if len(ev.ExternalMessageIDs) == 0 {
		return nil
	}
	var tickets []int64
	var err error
	switch ev.Status {
	case messaging.DeliveryFailed:
		reason := reasonProvider
		tickets, err = s.q.FailSentMessages(ctx, db.FailSentMessagesParams{
			FailureReason: &reason, SectorID: ev.SectorID, ExternalMessageIds: ev.ExternalMessageIDs,
		})
	case messaging.DeliverySent, messaging.DeliveryDelivered, messaging.DeliveryRead:
		tickets, err = s.q.AdvanceMessageStatus(ctx, db.AdvanceMessageStatusParams{
			Status:             db.NullMessageStatus{MessageStatus: db.MessageStatus(ev.Status), Valid: true},
			SectorID:           ev.SectorID,
			ExternalMessageIds: ev.ExternalMessageIDs,
		})
	default:
		return fmt.Errorf("unknown delivery status %q", ev.Status)
	}
	if err != nil {
		return fmt.Errorf("update message status: %w", err)
	}
	seen := map[int64]bool{}
	for _, id := range tickets {
		if !seen[id] {
			seen[id] = true
			s.hub.Publish(realtime.TicketChanged(ev.SectorID, id))
		}
	}
	return nil
}
