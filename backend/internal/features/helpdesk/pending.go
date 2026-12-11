package helpdesk

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/core/audit"
	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
)

func (s *Service) MarkPending(ctx context.Context, actor auth.User, ticketID int64, reason string) (db.Ticket, error) {
	if _, err := s.accessible(ctx, actor, ticketID); err != nil {
		return db.Ticket{}, err
	}
	reason = strings.TrimSpace(reason)
	if reason == "" {
		return db.Ticket{}, ErrReasonRequired
	}

	var ticket db.Ticket
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		t, err := db.AsTicket(q.GetTicketForUpdate(ctx, ticketID))
		if err != nil {
			return fmt.Errorf("lock ticket: %w", err)
		}
		if t.Status == db.TicketStatusQueued {
			return ErrNotInProgress
		}
		if err := conducts(t, actor); err != nil {
			return err
		}
		if _, err := lockContact(ctx, q, t.ContactID); err != nil {
			return err
		}

		ticket, err = db.AsTicket(q.MarkTicketPending(ctx, db.MarkTicketPendingParams{
			ID: t.ID, PendingReason: &reason, PendingByID: &actor.ID,
		}))
		if err != nil {
			return fmt.Errorf("mark ticket pending: %w", err)
		}
		changes := audit.Changes{}
		changes.Set("status", string(t.Status), string(ticket.Status))
		changes.Set("assignee_id", t.AssigneeID, ticket.AssigneeID)
		raw, err := changes.JSON()
		if err != nil {
			return err
		}
		if err := q.CreateAuditLog(ctx, db.CreateAuditLogParams{
			TicketID:   &ticket.ID,
			EntityType: "ticket",
			EntityID:   ticket.ID,
			Action:     "ticket_pending",
			ActorID:    &actor.ID,
			Reason:     &reason,
			Changes:    raw,
		}); err != nil {
			return fmt.Errorf("audit: %w", err)
		}
		return nil
	})
	if err != nil {
		return db.Ticket{}, err
	}
	s.hub.Publish(TicketChanged(ticket.SectorID, ticket.ID))
	return ticket, nil
}

func (s *Service) ListPending(ctx context.Context, sectorID int64) ([]db.ListPendingTicketsRow, error) {
	return s.listPending(ctx, &sectorID)
}

func (s *Service) ListPendingVisible(ctx context.Context, actor auth.User) ([]db.ListPendingTicketsRow, error) {
	sectorID, ok := visibleSector(actor)
	if !ok {
		return []db.ListPendingTicketsRow{}, nil
	}
	return s.listPending(ctx, sectorID)
}

func (s *Service) listPending(ctx context.Context, sectorID *int64) ([]db.ListPendingTicketsRow, error) {
	rows, err := s.q.ListPendingTickets(ctx, sectorID)
	if err != nil {
		return nil, fmt.Errorf("list pending tickets: %w", err)
	}
	return rows, nil
}

func (s *Service) Resume(ctx context.Context, actor auth.User, ticketID int64) (db.Ticket, error) {
	if _, err := s.accessible(ctx, actor, ticketID); err != nil {
		return db.Ticket{}, err
	}

	var ticket db.Ticket
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		t, err := db.AsTicket(q.GetTicketForUpdate(ctx, ticketID))
		if err != nil {
			return fmt.Errorf("lock ticket: %w", err)
		}
		switch t.Status {
		case db.TicketStatusClosed:
			return ErrClosed
		case db.TicketStatusQueued:
			return ErrNotPending
		case db.TicketStatusInProgress:
			if t.AssigneeID != nil && *t.AssigneeID == actor.ID {
				ticket = t
				return nil
			}
			return ErrAlreadyAssigned
		}

		contact, err := q.GetContactForShare(ctx, t.ContactID)
		if err != nil {
			return fmt.Errorf("lock contact: %w", err)
		}
		open, err := q.GetOpenTicketOfContactInSector(ctx, db.GetOpenTicketOfContactInSectorParams{
			SectorID: t.SectorID, ContactID: t.ContactID,
		})
		if err == nil {
			return &OpenTicketError{Protocol: open.Protocol, AssigneeName: open.AssigneeName}
		}
		if !errors.Is(err, pgx.ErrNoRows) {
			return fmt.Errorf("get open ticket of the contact: %w", err)
		}

		ticket, err = db.AsTicket(q.ResumeTicket(ctx, db.ResumeTicketParams{ID: t.ID, AssigneeID: &actor.ID}))
		if err != nil {
			return fmt.Errorf("resume ticket: %w", err)
		}
		changes := audit.Changes{}
		changes.Set("status", string(t.Status), string(ticket.Status))
		changes.Set("assignee_id", t.AssigneeID, ticket.AssigneeID)
		if err := recordTicket(ctx, q, ticket.ID, "ticket_resumed", actor.ID, changes); err != nil {
			return err
		}
		if t.OrganizationID != nil || contact.OrganizationID == nil {
			return nil
		}
		updated, err := db.AsTicket(q.SetTicketOrganization(ctx, db.SetTicketOrganizationParams{
			ID: t.ID, OrganizationID: contact.OrganizationID,
		}))
		if err != nil {
			return fmt.Errorf("set ticket organization: %w", err)
		}
		ticket = updated
		linked := audit.Changes{}
		linked.Set("organization_id", t.OrganizationID, updated.OrganizationID)
		return recordTicket(ctx, q, ticket.ID, "ticket_organization_linked", actor.ID, linked)
	})
	if isConstraint(err, "tickets_open_contact_key") {
		return db.Ticket{}, s.openTicketOfContact(ctx, ticketID)
	}
	if err != nil {
		return db.Ticket{}, err
	}
	s.hub.Publish(TicketChanged(ticket.SectorID, ticket.ID))
	return ticket, nil
}

func (s *Service) openTicketOfContact(ctx context.Context, ticketID int64) error {
	t, err := db.AsTicket(s.q.GetTicket(ctx, ticketID))
	if err != nil {
		return fmt.Errorf("get ticket: %w", err)
	}
	open, err := s.q.GetOpenTicketOfContactInSector(ctx, db.GetOpenTicketOfContactInSectorParams{
		SectorID: t.SectorID, ContactID: t.ContactID,
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrResumeRaced
	}
	if err != nil {
		return fmt.Errorf("get open ticket of the contact: %w", err)
	}
	return &OpenTicketError{Protocol: open.Protocol, AssigneeName: open.AssigneeName}
}

func (s *Service) PendingOfContact(ctx context.Context, contactID, sectorID int64, startedUntil *time.Time) ([]db.ListPendingTicketsOfContactInSectorRow, error) {
	rows, err := s.q.ListPendingTicketsOfContactInSector(ctx, db.ListPendingTicketsOfContactInSectorParams{
		ContactID: contactID, SectorID: sectorID, StartedUntil: startedUntil,
	})
	if err != nil {
		return nil, fmt.Errorf("list pending tickets of the contact: %w", err)
	}
	return rows, nil
}

func (s *Service) ResumePending(ctx context.Context, actor auth.User, ticketID, pendingTicketID int64) (db.Ticket, error) {
	if _, err := s.accessible(ctx, actor, ticketID); err != nil {
		return db.Ticket{}, err
	}

	var resumed, merged db.Ticket
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		a, err := db.AsTicket(q.GetTicketForUpdate(ctx, pendingTicketID))
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNotFound
		}
		if err != nil {
			return fmt.Errorf("lock pending ticket: %w", err)
		}
		b, err := db.AsTicket(q.GetTicketForUpdate(ctx, ticketID))
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNotFound
		}
		if err != nil {
			return fmt.Errorf("lock ticket: %w", err)
		}
		switch b.Status {
		case db.TicketStatusClosed:
			return ErrClosed
		case db.TicketStatusPending:
			return ErrPending
		case db.TicketStatusQueued:
			return ErrNotInProgress
		}
		if err := conducts(b, actor); err != nil {
			return err
		}
		if a.Status != db.TicketStatusPending {
			return ErrNotPending
		}
		if a.ContactID != b.ContactID || a.SectorID != b.SectorID {
			return ErrPendingMismatch
		}
		if _, err := q.GetContactForShare(ctx, b.ContactID); err != nil {
			return fmt.Errorf("lock contact: %w", err)
		}

		messageIDs, err := q.MoveMessagesToTicket(ctx, db.MoveMessagesToTicketParams{ToTicketID: a.ID, FromTicketID: b.ID})
		if err != nil {
			return fmt.Errorf("move messages: %w", err)
		}
		if err := q.MoveMessageActionsToTicket(ctx, db.MoveMessageActionsToTicketParams{ToTicketID: a.ID, FromTicketID: b.ID}); err != nil {
			return fmt.Errorf("move message actions: %w", err)
		}

		merged, err = db.AsTicket(q.MergeTicketIntoPending(ctx, db.MergeTicketIntoPendingParams{
			ID: b.ID, MergedIntoTicketID: &a.ID, ClosedByID: actor.ID,
		}))
		if err != nil {
			return fmt.Errorf("merge ticket: %w", err)
		}
		resumed, err = db.AsTicket(q.ResumeTicket(ctx, db.ResumeTicketParams{ID: a.ID, AssigneeID: &actor.ID}))
		if err != nil {
			return fmt.Errorf("resume pending ticket: %w", err)
		}

		mergedChanges := audit.Changes{}
		mergedChanges.Set("status", string(b.Status), string(merged.Status))
		mergedChanges.Set("closure_type", nil, string(merged.ClosureType.ClosureType))
		mergedChanges.Set("merged_into_ticket_id", nil, a.ID)
		mergedChanges.Set("ended_at", nil, merged.EndedAt.UTC())
		mergedChanges.Set("message_ids", nil, messageIDs)
		if err := recordTicket(ctx, q, b.ID, "ticket_merged", actor.ID, mergedChanges); err != nil {
			return err
		}
		resumedChanges := audit.Changes{}
		resumedChanges.Set("status", string(a.Status), string(resumed.Status))
		resumedChanges.Set("assignee_id", a.AssigneeID, resumed.AssigneeID)
		resumedChanges.Set("merged_ticket_id", nil, b.ID)
		resumedChanges.Set("merged_protocol", nil, b.Protocol)
		return recordTicket(ctx, q, a.ID, "ticket_resumed_by_merge", actor.ID, resumedChanges)
	})
	if err != nil {
		return db.Ticket{}, err
	}
	s.hub.Publish(TicketChanged(resumed.SectorID, resumed.ID))
	s.hub.Publish(TicketChanged(merged.SectorID, merged.ID))
	return resumed, nil
}
