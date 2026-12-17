package helpdesk

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/gcaspp-labs/xet/backend/internal/core/audit"
	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
)

type PhoneRegistration struct {
	ContactID        int64
	OrganizationID   int64
	ModuleIDs        []int64
	Subject          string
	Resolution       string
	ClassificationID *int64
	StartedAt        time.Time
	EndedAt          time.Time
	AddSubject       bool
	SubjectModuleID  *int64
	SolutionModuleID *int64
	AddSolution      bool
}

func (s *Service) PhoneForm(ctx context.Context, actor auth.User, sectorID, contactID int64) (ClosingForm, error) {
	if !actor.CanAccessSector(sectorID) {
		return ClosingForm{}, ErrForbidden
	}
	sector, err := s.q.GetSector(ctx, sectorID)
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && !sector.Active) {
		return ClosingForm{}, ErrSectorNotFound
	} else if err != nil {
		return ClosingForm{}, fmt.Errorf("get sector: %w", err)
	}
	contact, err := s.q.GetContactWithOrganization(ctx, contactID)
	if errors.Is(err, pgx.ErrNoRows) {
		return ClosingForm{}, ErrUnknownContact
	} else if err != nil {
		return ClosingForm{}, fmt.Errorf("get contact: %w", err)
	}
	form, err := s.closingFormData(ctx, sectorID, contactID, time.Now())
	if err != nil {
		return ClosingForm{}, err
	}
	if contact.Contact.OrganizationID != nil {
		org, err := s.q.GetOrganization(ctx, *contact.Contact.OrganizationID)
		if err != nil {
			return ClosingForm{}, fmt.Errorf("get organization: %w", err)
		}
		form.Organization = &org
	}
	return form, nil
}

func (s *Service) RegisterPhone(ctx context.Context, actor auth.User, sectorID int64, requestID pgtype.UUID, in PhoneRegistration) (db.Ticket, error) {
	if t, err := s.q.GetTicketByClientRequestID(ctx, requestID); err == nil {
		return repeatedPhone(t, actor, sectorID)
	} else if !errors.Is(err, pgx.ErrNoRows) {
		return db.Ticket{}, fmt.Errorf("get ticket by request: %w", err)
	}
	if !actor.CanAccessSector(sectorID) {
		return db.Ticket{}, ErrForbidden
	}
	sector, err := s.q.GetSector(ctx, sectorID)
	if errors.Is(err, pgx.ErrNoRows) || (err == nil && !sector.Active) {
		return db.Ticket{}, ErrSectorNotFound
	} else if err != nil {
		return db.Ticket{}, fmt.Errorf("get sector: %w", err)
	}
	form, err := normalizeClosing(Closing{Subject: in.Subject, Resolution: in.Resolution, ModuleIDs: in.ModuleIDs, ClassificationID: in.ClassificationID})
	if err != nil {
		return db.Ticket{}, err
	}
	in.Subject, in.Resolution, in.ModuleIDs, in.ClassificationID = form.Subject, form.Resolution, form.ModuleIDs, form.ClassificationID
	in.StartedAt = in.StartedAt.Truncate(time.Microsecond).UTC()
	in.EndedAt = in.EndedAt.Truncate(time.Microsecond).UTC()
	if in.StartedAt.IsZero() || in.EndedAt.IsZero() || in.StartedAt.After(in.EndedAt) || in.EndedAt.After(time.Now()) {
		return db.Ticket{}, ErrInvalidPeriod
	}

	var ticket db.Ticket
	var launch automaticLegacyLaunch
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		if err := lockClosingContact(ctx, q, in.ContactID, in.OrganizationID); errors.Is(err, pgx.ErrNoRows) {
			return ErrUnknownContact
		} else if err != nil {
			return err
		}
		if err := validateClosingClassification(ctx, q, sectorID, in.ClassificationID); err != nil {
			return err
		}
		protocol, err := nextProtocol(ctx, q)
		if err != nil {
			return err
		}
		ticket, err = db.AsTicket(q.CreatePhoneTicket(ctx, db.CreatePhoneTicketParams{
			Protocol:         protocol,
			SectorID:         sectorID,
			ContactID:        in.ContactID,
			OrganizationID:   &in.OrganizationID,
			ClientRequestID:  requestID,
			ActorID:          &actor.ID,
			Subject:          &in.Subject,
			Resolution:       &in.Resolution,
			ClassificationID: in.ClassificationID,
			StartedAt:        in.StartedAt,
			EndedAt:          &in.EndedAt,
		}))
		if errors.Is(err, pgx.ErrNoRows) {
			return errDuplicate
		}
		if isConstraint(err, "tickets_classification_sector_fkey") {
			return ErrInvalidClosingClassification
		}
		if err != nil {
			return fmt.Errorf("create phone ticket: %w", err)
		}
		added, err := q.AddTicketModules(ctx, db.AddTicketModulesParams{TicketID: ticket.ID, ModuleIds: in.ModuleIDs, SectorID: sectorID})
		if err != nil {
			return fmt.Errorf("add ticket modules: %w", err)
		}
		if len(added) != len(in.ModuleIDs) {
			return ErrInvalidModules
		}
		if err := addFormItems(ctx, q, actor.ID, sectorID, in.Subject, in.Resolution, in.ModuleIDs, in.SubjectModuleID, in.SolutionModuleID, in.AddSubject, in.AddSolution); err != nil {
			return err
		}
		changes := audit.Changes{}
		changes.Set("status", (*string)(nil), string(ticket.Status))
		changes.Set("channel", (*string)(nil), string(ticket.Channel))
		changes.Set("assignee_id", (*int64)(nil), ticket.AssigneeID)
		changes.Set("subject", (*string)(nil), ticket.Subject)
		changes.Set("resolution", (*string)(nil), ticket.Resolution)
		changes.Set("organization_id", (*int64)(nil), ticket.OrganizationID)
		changes.Set("classification_id", (*int64)(nil), ticket.ClassificationID)
		changes["module_ids"] = audit.Change{From: []int64{}, To: in.ModuleIDs}
		changes["started_at"] = audit.Change{From: nil, To: ticket.StartedAt.UTC()}
		changes["ended_at"] = audit.Change{From: nil, To: ticket.EndedAt.UTC()}
		if err := recordTicket(ctx, q, ticket.ID, "ticket_phone_registered", actor.ID, changes); err != nil {
			return err
		}
		return launch.enqueue(ctx, q, ticket.ID)
	})
	if errors.Is(err, errDuplicate) {
		t, err := s.q.GetTicketByClientRequestID(ctx, requestID)
		if err != nil {
			return db.Ticket{}, fmt.Errorf("get ticket by request: %w", err)
		}
		return repeatedPhone(t, actor, sectorID)
	}
	if err != nil {
		return db.Ticket{}, err
	}
	s.hub.Publish(TicketChanged(ticket.SectorID, ticket.ID))
	launch.wake(s)
	return ticket, nil
}

func repeatedPhone(t db.Ticket, actor auth.User, sectorID int64) (db.Ticket, error) {
	if t.Channel != db.TicketChannelPhone || t.SectorID != sectorID || t.ClosedByID == nil || *t.ClosedByID != actor.ID {
		return db.Ticket{}, ErrRequestReused
	}
	return t, nil
}
