package helpdesk

import (
	"context"
	"fmt"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/core/audit"
	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/core/directory"
	"github.com/gcaspp-labs/xet/backend/internal/db"
)

func lockTicketsOfContact(ctx context.Context, q *db.Queries, contactID int64) (open, pending []db.Ticket, err error) {
	open, err = db.AsTickets(q.GetOpenTicketsOfContactForUpdate(ctx, contactID))
	if err != nil {
		return nil, nil, fmt.Errorf("lock open tickets: %w", err)
	}
	pending, err = db.AsTickets(q.GetPendingTicketsOfContactForUpdate(ctx, contactID))
	if err != nil {
		return nil, nil, fmt.Errorf("lock pending tickets: %w", err)
	}
	return open, pending, nil
}

func (s *Service) announceTickets(open, pending []db.Ticket) {
	for _, t := range open {
		s.hub.Publish(TicketChanged(t.SectorID, t.ID))
	}
	for _, t := range pending {
		s.hub.Publish(TicketChanged(t.SectorID, t.ID))
	}
}

func (s *Service) RegisterContact(ctx context.Context, actor auth.User, contactID int64, in directory.ContactInput) (directory.Contact, error) {
	var (
		contact directory.Contact
		open    []db.Ticket
		pending []db.Ticket
	)
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		var err error
		open, pending, err = lockTicketsOfContact(ctx, q, contactID)
		if err != nil {
			return err
		}
		contact, err = directory.UpdateContact(ctx, q, actor, contactID, in)
		if err != nil {
			return err
		}
		for _, t := range open {
			if t.OrganizationID != nil {
				continue
			}
			updated, err := db.AsTicket(q.SetTicketOrganization(ctx, db.SetTicketOrganizationParams{ID: t.ID, OrganizationID: contact.OrganizationID}))
			if err != nil {
				return fmt.Errorf("set ticket organization: %w", err)
			}
			changes := audit.Changes{}
			changes.Set("organization_id", t.OrganizationID, updated.OrganizationID)
			if err := recordTicket(ctx, q, t.ID, "ticket_organization_linked", actor.ID, changes); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return directory.Contact{}, err
	}
	s.announceTickets(open, pending)
	return contact, nil
}

func (s *Service) SaveContactName(ctx context.Context, contactID int64, name string) (directory.Contact, error) {
	var (
		contact directory.Contact
		open    []db.Ticket
		pending []db.Ticket
	)
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		var err error
		open, pending, err = lockTicketsOfContact(ctx, q, contactID)
		if err != nil {
			return err
		}
		contact, err = directory.SetContactName(ctx, q, contactID, name)
		return err
	})
	if err != nil {
		return directory.Contact{}, err
	}
	s.announceTickets(open, pending)
	return contact, nil
}
