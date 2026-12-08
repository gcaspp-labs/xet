package helpdesk

import (
	"context"
	"errors"
	"fmt"
	"slices"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/core/directory"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
	"github.com/gcaspp-labs/xet/backend/internal/platform/nullable"
)

type externalChange struct {
	sectorID   int64
	target     string
	eventID    string
	contactID  string
	phone      string
	fromSector bool
	group      bool
	kind       db.MessageChangeKind
	body       *string
	at         time.Time
}

func (s *Service) HandleMessageEdited(ctx context.Context, ev messaging.MessageEdited) error {
	body := ev.Body
	return s.recordChange(ctx, externalChange{
		sectorID: ev.SectorID, target: ev.TargetExternalMessageID, eventID: ev.ExternalEventID,
		contactID: ev.ExternalContactID, phone: ev.Phone, fromSector: ev.FromSector, group: ev.Group,
		kind: db.MessageChangeKindEdit, body: &body, at: ev.At,
	})
}

func (s *Service) HandleMessageRevoked(ctx context.Context, ev messaging.MessageRevoked) error {
	return s.recordChange(ctx, externalChange{
		sectorID: ev.SectorID, target: ev.TargetExternalMessageID, eventID: ev.ExternalEventID,
		contactID: ev.ExternalContactID, phone: ev.Phone, fromSector: ev.FromSector, group: ev.Group,
		kind: db.MessageChangeKindDeletion, at: ev.At,
	})
}

func (s *Service) recordChange(ctx context.Context, c externalChange) error {
	if c.group {
		return nil
	}
	if c.target == "" {
		return errors.New("message change without target message id")
	}
	if c.at.IsZero() {
		c.at = time.Now()
	}

	var (
		ticketID int64
		changed  bool
		err      error
	)
	err = s.withMovedTicketRetry(ctx, func(q *db.Queries) error {
		ticketID, changed = 0, false
		if err := q.LockMessageExternalID(ctx, db.LockMessageExternalIDParams{SectorID: c.sectorID, ExternalMessageID: c.target}); err != nil {
			return fmt.Errorf("lock message: %w", err)
		}
		seen := false
		if c.eventID != "" {
			var err error
			seen, err = q.MessageChangeEventExists(ctx, db.MessageChangeEventExistsParams{SectorID: c.sectorID, ExternalEventID: &c.eventID})
			if err != nil {
				return fmt.Errorf("check message change: %w", err)
			}
		}

		msg, err := q.GetMessageForChange(ctx, db.GetMessageForChangeParams{SectorID: c.sectorID, ExternalMessageID: &c.target})
		if errors.Is(err, pgx.ErrNoRows) {
			if seen {
				return nil
			}
			return savePendingChange(ctx, q, c)
		}
		if err != nil {
			return fmt.Errorf("get changed message: %w", err)
		}
		ticket, err := lockTicketOfMessage(ctx, q, msg.ID)
		if err != nil {
			return err
		}
		ticketID = ticket.ID
		if changed, err = linkPendingChanges(ctx, q, c.sectorID, &msg, c.target); err != nil {
			return err
		}
		if seen || !changeAllowed(msg.Origin, c.origin(), msg.ContactExternalID, msg.ContactPhone, c.contactID, c.phone) {
			return nil
		}
		if c.fromSector && msg.Origin == db.MessageOriginAgent {
			echoed, err := acceptEchoedAction(ctx, q, msg.ID, c)
			if err != nil || echoed {
				changed = changed || echoed
				return err
			}
		}
		recorded, err := recordKnownChange(ctx, q, &msg, c)
		changed = changed || recorded
		return err
	})
	if err != nil {
		return err
	}
	if changed {
		s.hub.Publish(TicketChanged(c.sectorID, ticketID))
	}
	return nil
}

func (c externalChange) origin() db.MessageOrigin {
	if c.fromSector {
		return db.MessageOriginPhone
	}
	return db.MessageOriginCustomer
}

func changeAllowed(msgOrigin, changeOrigin db.MessageOrigin, contactID, contactPhone *string, eventContactID, eventPhone string) bool {
	if (changeOrigin == db.MessageOriginCustomer) != (msgOrigin == db.MessageOriginCustomer) {
		return false
	}
	if eventContactID != "" && contactID != nil && *contactID == eventContactID {
		return true
	}
	return eventPhone != "" && contactPhone != nil && slices.Contains(directory.PhoneVariants(eventPhone), *contactPhone)
}

func savePendingChange(ctx context.Context, q *db.Queries, c externalChange) error {
	dup, err := changeRecorded(ctx, q, c, nil)
	if err != nil || dup {
		return err
	}
	_, err = createChange(ctx, q, c, nil)
	return err
}

func recordKnownChange(ctx context.Context, q *db.Queries, msg *db.GetMessageForChangeRow, c externalChange) (bool, error) {
	if !changeApplies(msg, c.kind) {
		return false, nil
	}
	dup, err := changeRecorded(ctx, q, c, &msg.ID)
	if err != nil || dup {
		return false, err
	}
	created, err := createChange(ctx, q, c, &msg.ID)
	if err != nil || !created {
		return false, err
	}
	return true, applyMessageChange(ctx, q, msg, c.kind, c.origin(), c.at)
}

func changeApplies(msg *db.GetMessageForChangeRow, kind db.MessageChangeKind) bool {
	if kind != db.MessageChangeKindDeletion {
		return true
	}
	return msg.DeletedAt == nil ||
		(msg.DeletionScope.Valid && msg.DeletionScope.MessageDeletionScope == db.MessageDeletionScopeLocal)
}

func applyMessageChange(ctx context.Context, q *db.Queries, msg *db.GetMessageForChangeRow, kind db.MessageChangeKind, origin db.MessageOrigin, at time.Time) error {
	switch kind {
	case db.MessageChangeKindEdit:
		if err := q.CreateOriginalVersion(ctx, msg.ID); err != nil {
			return fmt.Errorf("keep original version: %w", err)
		}
		if err := q.RefreshMessageCurrentVersion(ctx, msg.ID); err != nil {
			return fmt.Errorf("set message version: %w", err)
		}
	case db.MessageChangeKindDeletion:
		scope := db.NullMessageDeletionScope{MessageDeletionScope: db.MessageDeletionScopeEveryone, Valid: true}
		_, err := q.MarkMessageDeleted(ctx, db.MarkMessageDeletedParams{
			ID: msg.ID, DeletedAt: &at, DeletionScope: scope,
			DeletionOrigin: db.NullMessageOrigin{MessageOrigin: origin, Valid: true},
		})
		if err != nil {
			return fmt.Errorf("mark message deleted: %w", err)
		}
		if msg.DeletedAt == nil {
			msg.DeletedAt = &at
		}
		msg.DeletionScope = scope
	}
	return nil
}

func changeRecorded(ctx context.Context, q *db.Queries, c externalChange, messageID *int64) (bool, error) {
	dup, err := q.MessageChangeRecorded(ctx, db.MessageChangeRecordedParams{
		SectorID: c.sectorID, Kind: c.kind, OccurredAt: c.at, Body: c.body, Origin: c.origin(),
		MessageID: messageID, TargetExternalMessageID: &c.target,
	})
	if err != nil {
		return false, fmt.Errorf("check message change: %w", err)
	}
	return dup, nil
}

func createChange(ctx context.Context, q *db.Queries, c externalChange, messageID *int64) (bool, error) {
	params := db.CreateMessageChangeParams{
		SectorID: c.sectorID, MessageID: messageID, TargetExternalMessageID: &c.target,
		Kind: c.kind, Origin: c.origin(), ExternalContactID: nullable.String(c.contactID), Phone: nullable.String(c.phone),
		Body: c.body, ExternalEventID: nullable.String(c.eventID), OccurredAt: c.at,
	}
	if c.kind == db.MessageChangeKindDeletion {
		params.DeletionScope = db.NullMessageDeletionScope{MessageDeletionScope: db.MessageDeletionScopeEveryone, Valid: true}
	}
	_, err := q.CreateMessageChange(ctx, params)
	if errors.Is(err, pgx.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, fmt.Errorf("create message change: %w", err)
	}
	return true, nil
}

func linkPendingChanges(ctx context.Context, q *db.Queries, sectorID int64, msg *db.GetMessageForChangeRow, externalID string) (bool, error) {
	pending, err := q.ListPendingMessageChanges(ctx, db.ListPendingMessageChangesParams{SectorID: sectorID, TargetExternalMessageID: &externalID})
	if err != nil {
		return false, fmt.Errorf("list pending message changes: %w", err)
	}
	linked := false
	for _, p := range pending {
		if !changeAllowed(msg.Origin, p.Origin, msg.ContactExternalID, msg.ContactPhone, deref(p.ExternalContactID), deref(p.Phone)) {
			continue
		}
		if !changeApplies(msg, p.Kind) {
			continue
		}
		if err := q.LinkMessageChange(ctx, db.LinkMessageChangeParams{ID: p.ID, MessageID: &msg.ID}); err != nil {
			return false, fmt.Errorf("link message change: %w", err)
		}
		if err := applyMessageChange(ctx, q, msg, p.Kind, p.Origin, p.OccurredAt); err != nil {
			return false, err
		}
		linked = true
	}
	return linked, nil
}

func deref(s *string) string {
	if s == nil {
		return ""
	}
	return *s
}

func (s *Service) markSent(ctx context.Context, msg db.Message, externalID string) (db.Message, error) {
	var updated db.Message
	err := s.withMovedTicketRetry(ctx, func(q *db.Queries) error {
		if err := q.LockMessageExternalID(ctx, db.LockMessageExternalIDParams{SectorID: msg.SectorID, ExternalMessageID: externalID}); err != nil {
			return fmt.Errorf("lock message: %w", err)
		}
		pending, err := q.ListPendingMessageChanges(ctx, db.ListPendingMessageChangesParams{SectorID: msg.SectorID, TargetExternalMessageID: &externalID})
		if err != nil {
			return fmt.Errorf("list pending message changes: %w", err)
		}
		if len(pending) > 0 {
			if _, err := lockTicketOfMessage(ctx, q, msg.ID); err != nil {
				return err
			}
		}
		updated, err = q.MarkMessageSent(ctx, db.MarkMessageSentParams{ID: msg.ID, ExternalMessageID: &externalID})
		if err != nil || len(pending) == 0 {
			return err
		}
		target, err := q.GetMessageForChange(ctx, db.GetMessageForChangeParams{SectorID: msg.SectorID, ExternalMessageID: &externalID})
		if err != nil {
			return fmt.Errorf("get sent message: %w", err)
		}
		linked, err := linkPendingChanges(ctx, q, msg.SectorID, &target, externalID)
		if err != nil || !linked {
			return err
		}
		updated, err = q.GetMessage(ctx, msg.ID)
		return err
	})
	return updated, err
}
