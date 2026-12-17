package helpdesk

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/core/audit"
	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
)

type Correction struct {
	Subject          string
	Resolution       string
	ModuleIDs        []int64
	OrganizationID   int64
	ClassificationID *int64 `json:"classificationId"`
	StartedAt        time.Time
	EndedAt          time.Time
	Reason           string
	AddSubject       bool
	SubjectModuleID  *int64 `json:"subjectModuleId"`
	SolutionModuleID *int64 `json:"solutionModuleId"`
	AddSolution      bool
}

func (s *Service) Correct(ctx context.Context, actor auth.User, ticketID int64, in Correction) (db.Ticket, error) {
	if _, err := s.accessible(ctx, actor, ticketID); err != nil {
		return db.Ticket{}, err
	}
	in.Reason = strings.TrimSpace(in.Reason)
	if in.Reason == "" {
		return db.Ticket{}, ErrReasonRequired
	}
	form, err := normalizeClosing(Closing{Subject: in.Subject, Resolution: in.Resolution, ModuleIDs: in.ModuleIDs})
	if err != nil {
		return db.Ticket{}, err
	}
	in.Subject, in.Resolution, in.ModuleIDs = form.Subject, form.Resolution, form.ModuleIDs
	in.StartedAt = in.StartedAt.Truncate(time.Microsecond).UTC()
	in.EndedAt = in.EndedAt.Truncate(time.Microsecond).UTC()
	if in.StartedAt.After(in.EndedAt) || in.EndedAt.After(time.Now()) {
		return db.Ticket{}, ErrInvalidPeriod
	}

	var ticket db.Ticket
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		t, err := db.AsTicket(q.GetTicketForUpdate(ctx, ticketID))
		if err != nil {
			return fmt.Errorf("lock ticket: %w", err)
		}
		if t.Status != db.TicketStatusClosed {
			return ErrNotClosed
		}
		if t.ClosureType.ClosureType == db.ClosureTypeCancelled {
			return ErrCancelled
		}
		if t.ClosureType.ClosureType == db.ClosureTypeTransferred {
			return ErrTransferred
		}
		if t.ClosureType.ClosureType == db.ClosureTypeMerged {
			return ErrMerged
		}
		if !mayCorrect(t, actor) {
			return ErrCannotCorrect
		}
		if _, err := q.GetOrganization(ctx, in.OrganizationID); errors.Is(err, pgx.ErrNoRows) {
			return ErrInvalidOrganization
		} else if err != nil {
			return fmt.Errorf("get organization: %w", err)
		}
		if err := validateCorrectionClassification(ctx, q, t, in.ClassificationID); err != nil {
			return err
		}

		modules, err := q.GetModulesForShare(ctx, in.ModuleIDs)
		if err != nil {
			return fmt.Errorf("lock correction modules: %w", err)
		}
		hasActiveModule := false
		for _, module := range modules {
			if module.SectorID == t.SectorID && module.Active {
				hasActiveModule = true
			}
		}
		if in.AddSubject && !hasActiveModule {
			return ErrInvalidModules
		}

		current, err := q.ListTicketModuleIDs(ctx, t.ID)
		if err != nil {
			return fmt.Errorf("list ticket modules: %w", err)
		}
		var added, removed []int64
		for _, id := range in.ModuleIDs {
			if !slices.Contains(current, id) {
				added = append(added, id)
			}
		}
		for _, id := range current {
			if !slices.Contains(in.ModuleIDs, id) {
				removed = append(removed, id)
			}
		}
		if len(added) > 0 {
			rows, err := q.AddTicketModules(ctx, db.AddTicketModulesParams{TicketID: t.ID, ModuleIds: added, SectorID: t.SectorID})
			if err != nil {
				return fmt.Errorf("add ticket modules: %w", err)
			}
			if len(rows) != len(added) {
				return ErrInvalidModules
			}
		}
		if len(removed) > 0 {
			if err := q.RemoveTicketModules(ctx, db.RemoveTicketModulesParams{TicketID: t.ID, ModuleIds: removed}); err != nil {
				return fmt.Errorf("remove ticket modules: %w", err)
			}
		}

		ticket, err = db.AsTicket(q.CorrectTicket(ctx, db.CorrectTicketParams{
			ID:               t.ID,
			Subject:          &in.Subject,
			Resolution:       &in.Resolution,
			OrganizationID:   &in.OrganizationID,
			StartedAt:        in.StartedAt,
			EndedAt:          &in.EndedAt,
			ClassificationID: in.ClassificationID,
		}))
		if isConstraint(err, "tickets_ended_after_started") {
			return ErrInvalidPeriod
		}
		if err != nil {
			return fmt.Errorf("correct ticket: %w", err)
		}

		changes := audit.Changes{}
		changes.Set("subject", t.Subject, ticket.Subject)
		changes.Set("resolution", t.Resolution, ticket.Resolution)
		changes.Set("organization_id", t.OrganizationID, ticket.OrganizationID)
		if len(added) > 0 || len(removed) > 0 {
			changes["module_ids"] = audit.Change{From: current, To: in.ModuleIDs}
		}
		changes.Set("started_at", t.StartedAt.UTC(), ticket.StartedAt.UTC())
		changes.Set("ended_at", t.EndedAt.UTC(), ticket.EndedAt.UTC())
		changes.Set("classification_id", t.ClassificationID, ticket.ClassificationID)
		if changes.Empty() {
			return ErrNoChanges
		}
		if err := addFormItems(ctx, q, actor.ID, ticket.SectorID, in.Subject, in.Resolution, in.ModuleIDs, in.SubjectModuleID, in.SolutionModuleID, in.AddSubject, in.AddSolution); err != nil {
			return err
		}
		raw, err := changes.JSON()
		if err != nil {
			return err
		}
		err = q.CreateAuditLog(ctx, db.CreateAuditLogParams{
			TicketID:   &ticket.ID,
			EntityType: "ticket",
			EntityID:   ticket.ID,
			Action:     "ticket_corrected",
			ActorID:    &actor.ID,
			Reason:     &in.Reason,
			Changes:    raw,
		})
		if isConstraint(err, "audit_logs_correction_reason") {
			return ErrReasonRequired
		}
		if err != nil {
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

func validateCorrectionClassification(ctx context.Context, q *db.Queries, t db.Ticket, id *int64) error {
	if id == nil {
		return nil
	}
	c, err := q.GetClassificationForShare(ctx, *id)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrInvalidClosingClassification
	}
	if err != nil {
		return fmt.Errorf("get classification: %w", err)
	}
	if c.SectorID != t.SectorID || (!c.Active && (t.ClassificationID == nil || *t.ClassificationID != c.ID)) {
		return ErrInvalidClosingClassification
	}
	return nil
}

type CorrectionLog struct {
	ID        int64
	CreatedAt time.Time
	ActorID   *int64
	ActorName *string
	Reason    string
	Changes   []FieldChange
}

type FieldChange struct {
	Field string
	From  any
	To    any
}

type rawChange struct {
	From json.RawMessage `json:"from"`
	To   json.RawMessage `json:"to"`
}

func (s *Service) Corrections(ctx context.Context, actor auth.User, ticketID int64) ([]CorrectionLog, error) {
	if _, err := s.viewable(ctx, actor, ticketID); err != nil {
		return nil, err
	}
	rows, err := s.q.ListTicketCorrections(ctx, &ticketID)
	if err != nil {
		return nil, fmt.Errorf("list corrections: %w", err)
	}

	parsed := make([]map[string]rawChange, len(rows))
	var orgIDs, moduleIDs, classificationIDs []int64
	for i, r := range rows {
		if err := json.Unmarshal(r.Changes, &parsed[i]); err != nil {
			return nil, fmt.Errorf("decode correction %d: %w", r.ID, err)
		}
		if c, ok := parsed[i]["organization_id"]; ok {
			for _, v := range []json.RawMessage{c.From, c.To} {
				var id *int64
				if err := json.Unmarshal(v, &id); err != nil {
					return nil, fmt.Errorf("decode organization of correction %d: %w", r.ID, err)
				}
				if id != nil {
					orgIDs = append(orgIDs, *id)
				}
			}
		}
		if c, ok := parsed[i]["module_ids"]; ok {
			for _, v := range []json.RawMessage{c.From, c.To} {
				var ids []int64
				if err := json.Unmarshal(v, &ids); err != nil {
					return nil, fmt.Errorf("decode modules of correction %d: %w", r.ID, err)
				}
				moduleIDs = append(moduleIDs, ids...)
			}
		}
		if c, ok := parsed[i]["classification_id"]; ok {
			for _, v := range []json.RawMessage{c.From, c.To} {
				var id *int64
				if err := json.Unmarshal(v, &id); err != nil {
					return nil, fmt.Errorf("decode classification of correction %d: %w", r.ID, err)
				}
				if id != nil {
					classificationIDs = append(classificationIDs, *id)
				}
			}
		}
	}
	orgNames := map[int64]string{}
	if len(orgIDs) > 0 {
		orgs, err := s.q.ListOrganizationNames(ctx, orgIDs)
		if err != nil {
			return nil, fmt.Errorf("list organization names: %w", err)
		}
		for _, o := range orgs {
			orgNames[o.ID] = o.Name + " — " + o.MunicipalityName
		}
	}
	moduleNames := map[int64]string{}
	if len(moduleIDs) > 0 {
		modules, err := s.q.ListModuleNames(ctx, moduleIDs)
		if err != nil {
			return nil, fmt.Errorf("list module names: %w", err)
		}
		for _, m := range modules {
			moduleNames[m.ID] = m.Name
		}
	}
	classificationNames := map[int64]string{}
	if len(classificationIDs) > 0 {
		classifications, err := s.q.ListClassificationNames(ctx, classificationIDs)
		if err != nil {
			return nil, fmt.Errorf("list classification names: %w", err)
		}
		for _, c := range classifications {
			classificationNames[c.ID] = c.Name
		}
	}

	out := make([]CorrectionLog, len(rows))
	for i, r := range rows {
		out[i] = CorrectionLog{ID: r.ID, CreatedAt: r.CreatedAt, ActorID: r.ActorID, ActorName: r.ActorName}
		if r.Reason != nil {
			out[i].Reason = *r.Reason
		}
		for _, f := range []struct{ key, field string }{
			{"subject", "subject"}, {"resolution", "resolution"}, {"organization_id", "organization"},
			{"module_ids", "modules"}, {"started_at", "started_at"}, {"ended_at", "ended_at"},
			{"classification_id", "classification"}, {"spoke_with", "spoke_with"},
		} {
			c, ok := parsed[i][f.key]
			if !ok {
				continue
			}
			from, err := changeValue(f.field, c.From, orgNames, moduleNames, classificationNames)
			if err != nil {
				return nil, fmt.Errorf("decode %s of correction %d: %w", f.key, r.ID, err)
			}
			to, err := changeValue(f.field, c.To, orgNames, moduleNames, classificationNames)
			if err != nil {
				return nil, fmt.Errorf("decode %s of correction %d: %w", f.key, r.ID, err)
			}
			out[i].Changes = append(out[i].Changes, FieldChange{Field: f.field, From: from, To: to})
		}
	}
	return out, nil
}

func changeValue(field string, raw json.RawMessage, orgNames, moduleNames, classificationNames map[int64]string) (any, error) {
	switch field {
	case "classification":
		var id *int64
		if err := json.Unmarshal(raw, &id); err != nil {
			return nil, err
		}
		if id == nil {
			return nil, nil
		}
		return classificationNames[*id], nil
	case "organization":
		var id *int64
		if err := json.Unmarshal(raw, &id); err != nil || id == nil {
			return nil, err
		}
		return orgNames[*id], nil
	case "modules":
		var ids []int64
		if err := json.Unmarshal(raw, &ids); err != nil {
			return nil, err
		}
		names := make([]string, len(ids))
		for i, id := range ids {
			names[i] = moduleNames[id]
		}
		slices.SortFunc(names, func(a, b string) int { return strings.Compare(strings.ToLower(a), strings.ToLower(b)) })
		return names, nil
	case "started_at", "ended_at":
		var t *time.Time
		if err := json.Unmarshal(raw, &t); err != nil || t == nil {
			return nil, err
		}
		return *t, nil
	default:
		var s *string
		if err := json.Unmarshal(raw, &s); err != nil || s == nil {
			return nil, err
		}
		return *s, nil
	}
}
