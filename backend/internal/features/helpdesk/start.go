package helpdesk

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/gcaspp-labs/xet/backend/internal/core/audit"
	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/core/directory"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
)

type TicketAssignee struct {
	ID   int64
	Name string
}

type OpenTicket struct {
	ID       int64
	Assignee *TicketAssignee
}

type Started struct {
	TicketID int64
	Existing bool
	Assignee *TicketAssignee
	Message  *db.Message
}

func openTicketFromRow(row db.GetOpenTicketOfContactInSectorRow) OpenTicket {
	open := OpenTicket{ID: row.ID}
	if row.AssigneeID != nil && row.AssigneeName != nil {
		open.Assignee = &TicketAssignee{ID: *row.AssigneeID, Name: *row.AssigneeName}
	}
	return open
}

func (s *Service) OpenTicket(ctx context.Context, sectorID, contactID int64) (*OpenTicket, error) {
	row, err := s.q.GetOpenTicketOfContactInSector(ctx, db.GetOpenTicketOfContactInSectorParams{SectorID: sectorID, ContactID: contactID})
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("get open ticket: %w", err)
	}
	open := openTicketFromRow(row)
	return &open, nil
}

func (s *Service) Start(ctx context.Context, provider messaging.Provider, actor auth.User, sectorID, contactID int64, requestID pgtype.UUID, body string) (Started, error) {
	if m, err := s.q.GetMessageByClientRequestID(ctx, requestID); err == nil {
		return repeatedStart(m, actor, sectorID, contactID)
	} else if !errors.Is(err, pgx.ErrNoRows) {
		return Started{}, fmt.Errorf("get message by request: %w", err)
	}
	if !actor.CanAccessSector(sectorID) {
		return Started{}, ErrForbidden
	}
	if _, err := s.q.GetSector(ctx, sectorID); errors.Is(err, pgx.ErrNoRows) {
		return Started{}, ErrSectorNotFound
	} else if err != nil {
		return Started{}, fmt.Errorf("get sector: %w", err)
	}
	contact, err := s.q.GetContactWithOrganization(ctx, contactID)
	if errors.Is(err, pgx.ErrNoRows) {
		return Started{}, ErrUnknownContact
	}
	if err != nil {
		return Started{}, fmt.Errorf("get contact: %w", err)
	}
	if contact.Contact.Phone == nil && contact.Contact.ExternalContactID == nil {
		return Started{}, ErrContactWithoutPhone
	}

	var existing OpenTicket
	var msg db.Message
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		if _, err := db.AsTicket(q.GetOpenTicketForUpdate(ctx, db.GetOpenTicketForUpdateParams{SectorID: sectorID, ContactID: contactID})); err == nil {
			row, err := q.GetOpenTicketOfContactInSector(ctx, db.GetOpenTicketOfContactInSectorParams{SectorID: sectorID, ContactID: contactID})
			if err != nil {
				return fmt.Errorf("get open ticket: %w", err)
			}
			existing = openTicketFromRow(row)
			return errOpenTicket
		} else if !errors.Is(err, pgx.ErrNoRows) {
			return fmt.Errorf("get open ticket: %w", err)
		}
		protocol, err := nextProtocol(ctx, q)
		if err != nil {
			return err
		}
		t, err := db.AsTicket(q.CreateStartedTicket(ctx, db.CreateStartedTicketParams{
			Protocol:       protocol,
			SectorID:       sectorID,
			ContactID:      contactID,
			OrganizationID: contact.Contact.OrganizationID,
			AssigneeID:     &actor.ID,
		}))
		if errors.Is(err, pgx.ErrNoRows) {
			row, err := q.GetOpenTicketOfContactInSector(ctx, db.GetOpenTicketOfContactInSectorParams{SectorID: sectorID, ContactID: contactID})
			if err != nil {
				return fmt.Errorf("get open ticket: %w", err)
			}
			existing = openTicketFromRow(row)
			return errOpenTicket
		}
		if err != nil {
			return fmt.Errorf("create ticket: %w", err)
		}
		if err := directory.LinkSector(ctx, q, contactID, sectorID, &actor.ID); err != nil {
			return err
		}
		changes := audit.Changes{}
		changes.Set("status", (*string)(nil), string(t.Status))
		changes.Set("assignee_id", (*int64)(nil), t.AssigneeID)
		if err := recordTicket(ctx, q, t.ID, "ticket_started", actor.ID, changes); err != nil {
			return err
		}
		prefixed, err := withNickname(ctx, q, actor.ID, body)
		if err != nil {
			return err
		}
		msg, err = q.CreateAgentMessage(ctx, db.CreateAgentMessageParams{
			TicketID:        t.ID,
			SectorID:        t.SectorID,
			ContactID:       t.ContactID,
			AuthorID:        &actor.ID,
			Type:            db.MessageTypeText,
			Body:            &prefixed,
			ClientRequestID: requestID,
		})
		if errors.Is(err, pgx.ErrNoRows) {
			return errDuplicate
		}
		if err != nil {
			return fmt.Errorf("create message: %w", err)
		}
		return nil
	})
	switch {
	case errors.Is(err, errOpenTicket):
		if m, err := s.q.GetMessageByClientRequestID(ctx, requestID); err == nil {
			return repeatedStart(m, actor, sectorID, contactID)
		} else if !errors.Is(err, pgx.ErrNoRows) {
			return Started{}, fmt.Errorf("get message by request: %w", err)
		}
		return Started{TicketID: existing.ID, Existing: true, Assignee: existing.Assignee}, nil
	case errors.Is(err, errDuplicate):
		m, err := s.q.GetMessageByClientRequestID(ctx, requestID)
		if err != nil {
			return Started{}, fmt.Errorf("get message by request: %w", err)
		}
		return repeatedStart(m, actor, sectorID, contactID)
	case err != nil:
		return Started{}, err
	}
	s.refreshContactPhoto(sectorID, contactID)
	s.hub.Publish(TicketChanged(msg.SectorID, msg.TicketID))
	sent := s.deliver(ctx, provider, msg)
	return Started{TicketID: sent.TicketID, Message: &sent}, nil
}

func repeatedStart(m db.Message, actor auth.User, sectorID, contactID int64) (Started, error) {
	if m.SectorID != sectorID || m.ContactID != contactID || m.AuthorID == nil || *m.AuthorID != actor.ID {
		return Started{}, ErrRequestReused
	}
	return Started{TicketID: m.TicketID, Message: &m}, nil
}
