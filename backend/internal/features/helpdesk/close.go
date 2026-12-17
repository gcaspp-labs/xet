package helpdesk

import (
	"context"
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/core/audit"
	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
)

type Closing struct {
	Subject          string
	Resolution       string
	ModuleIDs        []int64
	OrganizationID   int64
	ClassificationID *int64 `json:"classificationId"`
	StartedAt        *time.Time
	EndedAt          *time.Time
	AddSubject       bool
	SubjectModuleID  *int64 `json:"subjectModuleId"`
	SolutionModuleID *int64 `json:"solutionModuleId"`
	AddSolution      bool
}

type ClosingForm struct {
	Modules          []db.Module
	Subjects         []Subject
	Classifications  []db.Classification
	ContactModuleIDs []int64
	Organization     *db.GetOrganizationRow
	StartedAt        time.Time
}

func (s *Service) closingFormData(ctx context.Context, sectorID, contactID int64, startedAt time.Time) (ClosingForm, error) {
	modules, err := s.q.ListActiveModules(ctx, sectorID)
	if err != nil {
		return ClosingForm{}, fmt.Errorf("list active modules: %w", err)
	}
	contactModules, err := s.q.ListContactActiveModuleIDs(ctx, db.ListContactActiveModuleIDsParams{ContactID: contactID, SectorID: sectorID})
	if err != nil {
		return ClosingForm{}, fmt.Errorf("list contact modules: %w", err)
	}
	subjects, err := s.Subjects(ctx, sectorID)
	if err != nil {
		return ClosingForm{}, err
	}
	classifications, err := s.ActiveClassifications(ctx, sectorID)
	if err != nil {
		return ClosingForm{}, err
	}
	return ClosingForm{
		Modules: modules, Subjects: subjects, Classifications: classifications,
		ContactModuleIDs: contactModules, StartedAt: startedAt,
	}, nil
}

func (s *Service) ClosingForm(ctx context.Context, actor auth.User, ticketID int64) (ClosingForm, error) {
	t, err := s.accessible(ctx, actor, ticketID)
	if err != nil {
		return ClosingForm{}, err
	}
	form, err := s.closingFormData(ctx, t.SectorID, t.ContactID, t.StartedAt)
	if err != nil {
		return ClosingForm{}, err
	}
	orgID := t.OrganizationID
	if orgID == nil {
		c, err := s.q.GetContactWithOrganization(ctx, t.ContactID)
		if err != nil {
			return ClosingForm{}, fmt.Errorf("get contact: %w", err)
		}
		orgID = c.Contact.OrganizationID
	}
	if orgID != nil {
		org, err := s.q.GetOrganization(ctx, *orgID)
		if err != nil {
			return ClosingForm{}, fmt.Errorf("get organization: %w", err)
		}
		form.Organization = &org
	}
	return form, nil
}

func (s *Service) Close(ctx context.Context, actor auth.User, ticketID int64, in Closing) (db.Ticket, error) {
	if _, err := s.accessible(ctx, actor, ticketID); err != nil {
		return db.Ticket{}, err
	}
	in, err := normalizeClosing(in)
	if err != nil {
		return db.Ticket{}, err
	}

	var ticket db.Ticket
	var launch automaticLegacyLaunch
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		var changes audit.Changes
		ticket, changes, err = closeLocked(ctx, q, actor, ticketID, in)
		if err != nil {
			return err
		}
		if err := addFormItems(ctx, q, actor.ID, ticket.SectorID, in.Subject, in.Resolution, in.ModuleIDs, in.SubjectModuleID, in.SolutionModuleID, in.AddSubject, in.AddSolution); err != nil {
			return err
		}
		if err := recordTicket(ctx, q, ticket.ID, "ticket_closed", actor.ID, changes); err != nil {
			return err
		}
		return launch.enqueue(ctx, q, ticket.ID)
	})
	if err != nil {
		return db.Ticket{}, err
	}
	s.hub.Publish(TicketChanged(ticket.SectorID, ticket.ID))
	launch.wake(s)
	return ticket, nil
}

func normalizeClosing(in Closing) (Closing, error) {
	in.Subject, in.Resolution = strings.TrimSpace(in.Subject), strings.TrimSpace(in.Resolution)
	in.ModuleIDs = slices.Clone(in.ModuleIDs)
	slices.Sort(in.ModuleIDs)
	in.ModuleIDs = slices.Compact(in.ModuleIDs)
	if in.Subject == "" || in.Resolution == "" || len(in.ModuleIDs) == 0 {
		return in, ErrIncompleteClosing
	}
	return in, nil
}

func closeLocked(ctx context.Context, q *db.Queries, actor auth.User, ticketID int64, in Closing) (db.Ticket, audit.Changes, error) {
	t, err := db.AsTicket(q.GetTicketForUpdate(ctx, ticketID))
	if err != nil {
		return db.Ticket{}, nil, fmt.Errorf("lock ticket: %w", err)
	}
	if t.Status == db.TicketStatusQueued {
		return db.Ticket{}, nil, ErrNotInProgress
	}
	if err := conducts(t, actor); err != nil {
		return db.Ticket{}, nil, err
	}
	if err := lockClosingContact(ctx, q, t.ContactID, in.OrganizationID); err != nil {
		return db.Ticket{}, nil, err
	}
	if err := validateClosingClassification(ctx, q, t.SectorID, in.ClassificationID); err != nil {
		return db.Ticket{}, nil, err
	}

	startedAt := t.StartedAt
	if in.StartedAt != nil {
		startedAt = *in.StartedAt
	}
	end := time.Now()
	if in.EndedAt != nil {
		if in.EndedAt.After(end) {
			return db.Ticket{}, nil, ErrInvalidPeriod
		}
		end = *in.EndedAt
	}
	if startedAt.After(end) {
		return db.Ticket{}, nil, ErrInvalidPeriod
	}

	ticket, err := db.AsTicket(q.CloseTicket(ctx, db.CloseTicketParams{
		ID:               t.ID,
		ClosureType:      db.ClosureTypeResolved,
		Subject:          &in.Subject,
		Resolution:       &in.Resolution,
		OrganizationID:   &in.OrganizationID,
		ClassificationID: in.ClassificationID,
		StartedAt:        startedAt,
		EndedAt:          in.EndedAt,
	}))
	if isConstraint(err, "tickets_ended_after_started") {
		return db.Ticket{}, nil, ErrInvalidPeriod
	}
	if isConstraint(err, "tickets_classification_sector_fkey") {
		return db.Ticket{}, nil, ErrInvalidClosingClassification
	}
	if err != nil {
		return db.Ticket{}, nil, fmt.Errorf("close ticket: %w", err)
	}
	added, err := q.AddTicketModules(ctx, db.AddTicketModulesParams{TicketID: t.ID, ModuleIds: in.ModuleIDs, SectorID: t.SectorID})
	if err != nil {
		return db.Ticket{}, nil, fmt.Errorf("add ticket modules: %w", err)
	}
	if len(added) != len(in.ModuleIDs) {
		return db.Ticket{}, nil, ErrInvalidModules
	}

	changes := audit.Changes{}
	changes.Set("status", string(t.Status), string(ticket.Status))
	changes.Set("subject", t.Subject, ticket.Subject)
	changes.Set("resolution", t.Resolution, ticket.Resolution)
	changes.Set("organization_id", t.OrganizationID, ticket.OrganizationID)
	changes.Set("classification_id", t.ClassificationID, ticket.ClassificationID)
	changes["module_ids"] = audit.Change{From: []int64{}, To: in.ModuleIDs}
	changes.Set("started_at", t.StartedAt.UTC(), ticket.StartedAt.UTC())
	changes["ended_at"] = audit.Change{From: nil, To: ticket.EndedAt.UTC()}
	return ticket, changes, nil
}

func (s *Service) Modules(ctx context.Context, actor auth.User, ticketID int64) ([]db.ListTicketModulesRow, error) {
	if _, err := s.viewable(ctx, actor, ticketID); err != nil {
		return nil, err
	}
	rows, err := s.q.ListTicketModules(ctx, ticketID)
	if err != nil {
		return nil, fmt.Errorf("list ticket modules: %w", err)
	}
	return rows, nil
}
