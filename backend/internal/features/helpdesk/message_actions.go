package helpdesk

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/gcaspp-labs/xet/backend/internal/core/audit"
	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
	"github.com/gcaspp-labs/xet/backend/internal/platform/nullable"
)

var (
	ErrChangeInProgress = errors.New("another change of the message is in flight")
	ErrEmptyEdit        = errors.New("edited text is blank")
)

type NotChangeableError struct {
	Reason string
}

func (e NotChangeableError) Error() string { return "message cannot be changed: " + e.Reason }

type ChangeNotAppliedError struct {
	Reason    string
	Uncertain bool
}

func (e ChangeNotAppliedError) Error() string { return "message change not applied: " + e.Reason }

const (
	changeNotFromSystem      = "Só é possível alterar mensagens enviadas pelo XET."
	changeSending            = "A mensagem ainda está sendo enviada."
	changeFailedLocalOnly    = "Mensagem com falha só pode ser excluída para mim."
	changeDeleted            = "Esta mensagem já foi excluída."
	changeNotEditable        = "Só é possível editar texto ou legenda. Áudio não tem edição."
	changeContactNotEditable = "Contato não pode ser editado."
	changeEditExpired        = "O prazo para editar esta mensagem terminou."
	changeRevokeExpired      = "O prazo para excluir para todos terminou. Ainda é possível excluir para mim."
	changeEditUnavailable    = "O WhatsApp deste setor não permite editar mensagens."
	changeRevokeUnavail      = "O WhatsApp deste setor não permite excluir para todos. Ainda é possível excluir para mim."
	retryDeleted             = "Esta mensagem foi excluída e não pode ser reenviada."
)

const (
	changeNotConnected    = "Número do setor desconectado. A mensagem não foi alterada."
	changeContactNotFound = "Este telefone não tem WhatsApp. A mensagem não foi alterada."
	changeUnsupported     = "O WhatsApp deste setor não permite esta alteração."
	changeRefused         = "O WhatsApp não aceitou a alteração. Tente novamente."
	changeUncertain       = "Não foi possível confirmar a alteração com o WhatsApp. Confira a conversa antes de tentar de novo."
	changeRestarted       = "O serviço foi reiniciado durante a alteração. Confira a conversa antes de tentar de novo."
)

type MessageChange struct {
	ClientRequestID pgtype.UUID
	Kind            db.MessageActionKind
	Body            string
}

func (s *Service) ChangeMessage(ctx context.Context, provider messaging.Provider, actor auth.User, messageID int64, req MessageChange) (db.Message, error) {
	ref, err := s.q.GetMessage(ctx, messageID)
	if errors.Is(err, pgx.ErrNoRows) {
		return db.Message{}, ErrMessageNotFound
	}
	if err != nil {
		return db.Message{}, fmt.Errorf("get message: %w", err)
	}
	if _, err := s.accessible(ctx, actor, ref.TicketID); err != nil {
		return db.Message{}, err
	}
	if a, err := s.q.GetMessageActionByClientRequestID(ctx, req.ClientRequestID); err == nil {
		return s.repeatedChange(ctx, a, actor, messageID, req.Kind)
	} else if !errors.Is(err, pgx.ErrNoRows) {
		return db.Message{}, fmt.Errorf("get message action by request: %w", err)
	}
	capabilities := provider.Capabilities()

	var action db.MessageAction
	var target db.Message
	local := req.Kind == db.MessageActionKindDeleteLocal
	err = s.withMessageTicket(ctx, messageID, func(q *db.Queries, t db.Ticket) error {
		if err := conducts(t, actor); err != nil {
			return err
		}
		var err error
		if target, err = q.GetMessage(ctx, messageID); err != nil {
			return fmt.Errorf("get message: %w", err)
		}
		if err := changeable(target, req.Kind, capabilities, time.Now()); err != nil {
			return err
		}
		inFlight, err := q.MessageActionInFlight(ctx, target.ID)
		if err != nil {
			return fmt.Errorf("check message action in flight: %w", err)
		}
		if inFlight {
			return ErrChangeInProgress
		}
		var body *string
		if req.Kind == db.MessageActionKindEdit {
			edited, err := editedBody(ctx, q, target, req.Body)
			if err != nil {
				return err
			}
			body = &edited
		}
		status := db.MessageActionStatusPending
		if local {
			status = db.MessageActionStatusAccepted
		}
		action, err = q.CreateMessageAction(ctx, db.CreateMessageActionParams{
			ClientRequestID: req.ClientRequestID, MessageID: target.ID, TicketID: target.TicketID, SectorID: target.SectorID,
			AuthorID: actor.ID, Kind: req.Kind, Body: body, Status: status, CreatedAt: actionTime(target, time.Now(), true),
		})
		switch {
		case errors.Is(err, pgx.ErrNoRows):
			return errDuplicate
		case isConstraint(err, "message_actions_in_flight_key"):
			return ErrChangeInProgress
		case err != nil:
			return fmt.Errorf("create message action: %w", err)
		}
		if local {
			return applyAction(ctx, q, action, nil, action.CreatedAt, true)
		}
		return nil
	})
	if errors.Is(err, errDuplicate) {
		a, err := s.q.GetMessageActionByClientRequestID(ctx, req.ClientRequestID)
		if err != nil {
			return db.Message{}, fmt.Errorf("get message action by request: %w", err)
		}
		return s.repeatedChange(ctx, a, actor, messageID, req.Kind)
	}
	if err != nil {
		return db.Message{}, err
	}
	if local {
		s.hub.Publish(TicketChanged(target.SectorID, target.TicketID))
		return s.actionResult(ctx, action)
	}

	ctx = context.WithoutCancel(ctx)
	sendCtx, cancel := context.WithTimeout(ctx, s.changeTimeout)
	eventID, sendErr := s.sendChange(sendCtx, provider, target, action)
	cancel()
	status, reason := db.MessageActionStatusAccepted, (*string)(nil)
	if sendErr != nil {
		slog.Warn("send message change", "message_id", target.ID, "action_id", action.ID, "error", sendErr)
		var r string
		status, r = changeFailure(sendErr)
		reason = &r
	}

	applied := false
	var ticketID int64
	err = s.withMovedTicketRetry(ctx, func(q *db.Queries) error {
		applied, ticketID = false, 0
		if err := q.LockMessageExternalID(ctx, db.LockMessageExternalIDParams{SectorID: target.SectorID, ExternalMessageID: *target.ExternalMessageID}); err != nil {
			return fmt.Errorf("lock message: %w", err)
		}
		t, err := lockTicketOfMessage(ctx, q, target.ID)
		if err != nil {
			return err
		}
		ticketID = t.ID
		finished, err := q.FinishMessageAction(ctx, db.FinishMessageActionParams{
			ID: action.ID, Status: status, FailureReason: reason, ExternalEventID: nullable.String(eventID),
		})
		if errors.Is(err, pgx.ErrNoRows) {
			return nil
		}
		if err != nil {
			return fmt.Errorf("finish message action: %w", err)
		}
		if status != db.MessageActionStatusAccepted {
			return nil
		}
		applied = true
		return applyAction(ctx, q, finished, finished.ExternalEventID, time.Now(), true)
	})
	if err != nil {
		return db.Message{}, err
	}
	if applied {
		s.hub.Publish(TicketChanged(target.SectorID, ticketID))
	}
	current, err := s.q.GetMessageActionByClientRequestID(ctx, req.ClientRequestID)
	if err != nil {
		return db.Message{}, fmt.Errorf("get message action: %w", err)
	}
	return s.actionResult(ctx, current)
}

func actionTime(m db.Message, at time.Time, afterVersion bool) time.Time {
	at = at.Truncate(time.Microsecond)
	if afterVersion && m.EditedAt != nil && !m.EditedAt.Before(at) {
		return m.EditedAt.Add(time.Microsecond)
	}
	return at
}

func (s *Service) repeatedChange(ctx context.Context, a db.MessageAction, actor auth.User, messageID int64, kind db.MessageActionKind) (db.Message, error) {
	if a.MessageID != messageID || a.AuthorID != actor.ID || a.Kind != kind {
		return db.Message{}, ErrRequestReused
	}
	return s.actionResult(ctx, a)
}

func (s *Service) actionResult(ctx context.Context, a db.MessageAction) (db.Message, error) {
	switch a.Status {
	case db.MessageActionStatusAccepted:
		m, err := s.q.GetMessage(ctx, a.MessageID)
		if err != nil {
			return db.Message{}, fmt.Errorf("get message: %w", err)
		}
		return m, nil
	case db.MessageActionStatusPending:
		return db.Message{}, ErrChangeInProgress
	default:
		reason := changeRefused
		if a.FailureReason != nil {
			reason = *a.FailureReason
		}
		return db.Message{}, ChangeNotAppliedError{Reason: reason, Uncertain: a.Status == db.MessageActionStatusUncertain}
	}
}

func changeable(m db.Message, kind db.MessageActionKind, c messaging.Capabilities, now time.Time) error {
	if m.Origin != db.MessageOriginAgent {
		return NotChangeableError{Reason: changeNotFromSystem}
	}
	if m.DeletedAt != nil {
		return NotChangeableError{Reason: changeDeleted}
	}
	if !m.Status.Valid || m.Status.MessageStatus == db.MessageStatusPending {
		return NotChangeableError{Reason: changeSending}
	}
	if kind == db.MessageActionKindDeleteLocal {
		return nil
	}
	if m.Status.MessageStatus == db.MessageStatusFailed || m.ExternalMessageID == nil {
		return NotChangeableError{Reason: changeFailedLocalOnly}
	}
	age := now.Sub(m.SentAt)
	switch kind {
	case db.MessageActionKindEdit:
		switch m.Type {
		case db.MessageTypeText, db.MessageTypeImage, db.MessageTypeVideo, db.MessageTypeDocument:
		case db.MessageTypeContact:
			return NotChangeableError{Reason: changeContactNotEditable}
		default:
			return NotChangeableError{Reason: changeNotEditable}
		}
		if c.EditWindow <= 0 {
			return NotChangeableError{Reason: changeEditUnavailable}
		}
		if age >= c.EditWindow {
			return NotChangeableError{Reason: changeEditExpired}
		}
	case db.MessageActionKindDeleteEveryone:
		if c.RevokeWindow <= 0 {
			return NotChangeableError{Reason: changeRevokeUnavail}
		}
		if age >= c.RevokeWindow {
			return NotChangeableError{Reason: changeRevokeExpired}
		}
	default:
		return fmt.Errorf("unknown message action %q", kind)
	}
	return nil
}

func editedBody(ctx context.Context, q *db.Queries, m db.Message, text string) (string, error) {
	if m.Type == db.MessageTypeText && strings.TrimSpace(text) == "" {
		return "", ErrEmptyEdit
	}
	original, err := q.GetOriginalMessageBody(ctx, m.ID)
	if err != nil {
		return "", fmt.Errorf("get original body: %w", err)
	}
	prefix := nicknamePrefix(original)
	switch {
	case prefix == "":
		return text, nil
	case strings.TrimSpace(text) == "":
		return prefix, nil
	default:
		return prefix + "\n" + text, nil
	}
}

func nicknamePrefix(body string) string {
	line, _, _ := strings.Cut(body, "\n")
	if len(line) > 3 && strings.HasPrefix(line, "*") && strings.HasSuffix(line, ":*") {
		return line
	}
	return ""
}

func applyAction(ctx context.Context, q *db.Queries, a db.MessageAction, eventID *string, at time.Time, newest bool) error {
	m, err := q.GetMessage(ctx, a.MessageID)
	if err != nil {
		return fmt.Errorf("get message: %w", err)
	}
	at = actionTime(m, at, newest && a.Kind == db.MessageActionKindEdit)
	change := db.CreateMessageChangeParams{
		SectorID: m.SectorID, MessageID: &m.ID, TargetExternalMessageID: m.ExternalMessageID,
		Origin: db.MessageOriginAgent, AuthorID: &a.AuthorID, ExternalEventID: eventID,
	}
	changes := audit.Changes{}
	var auditAction string
	switch a.Kind {
	case db.MessageActionKindEdit:
		if err := q.CreateOriginalVersion(ctx, m.ID); err != nil {
			return fmt.Errorf("keep original version: %w", err)
		}
		change.Kind, change.Body, change.OccurredAt = db.MessageChangeKindEdit, a.Body, at
		auditAction = "message_edited"
		changes.Set("body", m.Body, a.Body)
	default:
		scope := db.MessageDeletionScopeEveryone
		if a.Kind == db.MessageActionKindDeleteLocal {
			scope = db.MessageDeletionScopeLocal
		}
		change.Kind, change.OccurredAt = db.MessageChangeKindDeletion, at
		change.DeletionScope = db.NullMessageDeletionScope{MessageDeletionScope: scope, Valid: true}
		auditAction = "message_deleted"
		changes.Set("deletion_scope", nil, string(scope))
	}
	if _, err := q.CreateMessageChange(ctx, change); err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return fmt.Errorf("create message change: %w", err)
	}
	switch a.Kind {
	case db.MessageActionKindEdit:
		if err := q.RefreshMessageCurrentVersion(ctx, m.ID); err != nil {
			return fmt.Errorf("set message version: %w", err)
		}
	default:
		if _, err := q.MarkMessageDeleted(ctx, db.MarkMessageDeletedParams{
			ID: m.ID, DeletedAt: &at, DeletionScope: change.DeletionScope,
			DeletionOrigin: db.NullMessageOrigin{MessageOrigin: db.MessageOriginAgent, Valid: true},
		}); err != nil {
			return fmt.Errorf("mark message deleted: %w", err)
		}
	}
	raw, err := changes.JSON()
	if err != nil {
		return err
	}
	if err := q.CreateAuditLog(ctx, db.CreateAuditLogParams{
		TicketID: &m.TicketID, EntityType: "message", EntityID: m.ID, Action: auditAction, ActorID: &a.AuthorID, Changes: raw,
	}); err != nil {
		return fmt.Errorf("audit: %w", err)
	}
	return nil
}

func acceptEchoedAction(ctx context.Context, q *db.Queries, messageID int64, c externalChange) (bool, error) {
	kind := db.MessageActionKindEdit
	if c.kind == db.MessageChangeKindDeletion {
		kind = db.MessageActionKindDeleteEveryone
	}
	a, err := q.FindEchoedMessageAction(ctx, db.FindEchoedMessageActionParams{MessageID: messageID, Kind: kind, Body: c.body})
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, fmt.Errorf("find echoed message action: %w", err)
	}
	accepted, err := q.AcceptUncertainMessageAction(ctx, db.AcceptUncertainMessageActionParams{ID: a.ID, ExternalEventID: nullable.String(c.eventID)})
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, fmt.Errorf("accept echoed message action: %w", err)
	}
	return true, applyAction(ctx, q, accepted, accepted.ExternalEventID, accepted.CreatedAt, false)
}

func (s *Service) sendChange(ctx context.Context, provider messaging.Provider, m db.Message, a db.MessageAction) (string, error) {
	to, err := s.recipient(ctx, provider, m.SectorID, m.ContactID)
	if err != nil {
		return "", err
	}
	key := a.ClientRequestID.String()
	if a.Kind == db.MessageActionKindEdit {
		return provider.EditMessage(ctx, messaging.MessageEdit{
			SectorID: m.SectorID, To: to, TargetExternalMessageID: *m.ExternalMessageID,
			Type: messaging.MessageType(m.Type), Body: *a.Body, IdempotencyKey: key,
		})
	}
	return provider.RevokeMessage(ctx, messaging.MessageRevoke{
		SectorID: m.SectorID, To: to, TargetExternalMessageID: *m.ExternalMessageID, IdempotencyKey: key,
	})
}

func changeFailure(err error) (db.MessageActionStatus, string) {
	switch {
	case errors.Is(err, messaging.ErrNotConnected):
		return db.MessageActionStatusRefused, changeNotConnected
	case errors.Is(err, messaging.ErrContactNotFound):
		return db.MessageActionStatusRefused, changeContactNotFound
	case errors.Is(err, messaging.ErrUnsupported):
		return db.MessageActionStatusRefused, changeUnsupported
	case errors.Is(err, messaging.ErrNotAccepted):
		return db.MessageActionStatusRefused, changeRefused
	default:
		return db.MessageActionStatusUncertain, changeUncertain
	}
}

func (s *Service) UncertainPending(ctx context.Context) (int64, error) {
	reason := changeRestarted
	n, err := s.q.UncertainPendingMessageActions(ctx, &reason)
	if err != nil {
		return 0, fmt.Errorf("mark pending message actions uncertain: %w", err)
	}
	return n, nil
}
