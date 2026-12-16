package helpdesk

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/core/audit"
	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
)

type MergeVia string

const (
	MergeViaQueue    MergeVia = "queue"
	MergeViaAssigned MergeVia = "assigned"
)

func mergeTargetKind(pending bool) string {
	if pending {
		return "pending"
	}
	return "closed"
}

func mergeNewTicketStatusError(status db.TicketStatus) error {
	switch status {
	case db.TicketStatusQueued, db.TicketStatusInProgress:
		return nil
	case db.TicketStatusClosed:
		return ErrClosed
	case db.TicketStatusPending:
		return ErrPending
	default:
		return ErrMergeStatusUnsupported
	}
}

func (s *Service) MergeTargets(ctx context.Context, actor auth.User, ticketID int64) ([]db.ListMergeTargetsRow, error) {
	t, err := s.accessible(ctx, actor, ticketID)
	if err != nil {
		return nil, err
	}
	if err := mergeNewTicketStatusError(t.Status); err != nil {
		return nil, err
	}
	switch t.Status {
	case db.TicketStatusQueued:
	case db.TicketStatusInProgress:
		if t.AssigneeID == nil || *t.AssigneeID != actor.ID {
			return nil, ErrNotAssignee
		}
	}

	rows, err := s.q.ListMergeTargets(ctx, db.ListMergeTargetsParams{
		ContactID: t.ContactID, SectorID: t.SectorID,
	})
	if err != nil {
		return nil, fmt.Errorf("list merge targets: %w", err)
	}
	return rows, nil
}

func (s *Service) MergeNewIntoClosed(ctx context.Context, actor auth.User, ticketID, targetTicketID int64, via MergeVia, resolution *string, expectedTargetKind string) (db.Ticket, db.Ticket, error) {
	if _, err := s.accessible(ctx, actor, ticketID); err != nil {
		return db.Ticket{}, db.Ticket{}, err
	}

	var target, merged db.Ticket
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		a, err := db.AsTicket(q.GetTicketForUpdate(ctx, targetTicketID))
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNotFound
		}
		if err != nil {
			return fmt.Errorf("lock merge target: %w", err)
		}
		b, err := db.AsTicket(q.GetTicketForUpdate(ctx, ticketID))
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNotFound
		}
		if err != nil {
			return fmt.Errorf("lock ticket: %w", err)
		}

		if via != MergeViaQueue && via != MergeViaAssigned {
			return ErrMergeViaInvalid
		}
		if err := mergeNewTicketStatusError(b.Status); err != nil {
			return err
		}
		switch via {
		case MergeViaQueue:
			if b.Status == db.TicketStatusInProgress {
				return ErrMergeNotQueued
			}
		case MergeViaAssigned:
			if b.Status == db.TicketStatusQueued {
				return ErrMergeNotInProgress
			}
			if b.AssigneeID == nil || *b.AssigneeID != actor.ID {
				return ErrNotAssignee
			}
		}

		if a.ID == b.ID ||
			a.Channel != db.TicketChannelWhatsapp ||
			a.ContactID != b.ContactID || a.SectorID != b.SectorID {
			return ErrMergeTargetNotEligible
		}
		targetPending := a.Status == db.TicketStatusPending
		if !targetPending && !legacyLaunchable(a) {
			return ErrMergeTargetNotEligible
		}
		if expectedTargetKind != "" && expectedTargetKind != mergeTargetKind(targetPending) {
			return ErrMergeTargetNotEligible
		}
		if targetPending && resolution != nil {
			return ErrResolutionNotAllowed
		}

		if _, err := q.GetContactForShare(ctx, b.ContactID); err != nil {
			return fmt.Errorf("lock contact: %w", err)
		}

		if !targetPending {
			launch, lookupErr := q.GetLegacyLaunchForUpdate(ctx, a.ID)
			if lookupErr != nil && !errors.Is(lookupErr, pgx.ErrNoRows) {
				return fmt.Errorf("lock legacy launch of the merge target: %w", lookupErr)
			}
			if lookupErr == nil && launch.ClaimedAt != nil {
				return ErrLegacyLaunchInProgress
			}

			if resolution != nil {
				edited := strings.TrimSpace(*resolution)
				if edited == "" {
					return ErrResolutionRequired
				}
				if a.Resolution == nil || edited != *a.Resolution {
					if utf8.RuneCountInString(edited) > MaxTextLength {
						return ErrResolutionTooLong
					}
					previous := a.Resolution
					a, err = db.AsTicket(q.SetTicketResolution(ctx, db.SetTicketResolutionParams{ID: a.ID, Resolution: edited}))
					if err != nil {
						return fmt.Errorf("edit resolution of the merge target: %w", err)
					}
					editedChanges := audit.Changes{}
					editedChanges.Set("resolution", previous, &edited)
					reason := "Mesclagem do chamado «" + b.Protocol + "»"
					if err := recordTicketReason(ctx, q, a.ID, "ticket_corrected", actor.ID, &reason, editedChanges); err != nil {
						return err
					}
				}
			}
		}

		messageIDs, err := q.MoveMessagesToTicket(ctx, db.MoveMessagesToTicketParams{ToTicketID: a.ID, FromTicketID: b.ID})
		if err != nil {
			return fmt.Errorf("move messages: %w", err)
		}
		if err := q.MoveMessageActionsToTicket(ctx, db.MoveMessageActionsToTicketParams{ToTicketID: a.ID, FromTicketID: b.ID}); err != nil {
			return fmt.Errorf("move message actions: %w", err)
		}
		if err := q.DeleteTicketModules(ctx, b.ID); err != nil {
			return fmt.Errorf("delete modules of the merged ticket: %w", err)
		}

		if targetPending {
			target = a
		} else {
			target, err = db.AsTicket(q.EndClosedTicketAtMerge(ctx, a.ID))
			if err != nil {
				return fmt.Errorf("move the end of the merge target: %w", err)
			}
		}
		merged, err = db.AsTicket(q.MergeNewTicketIntoClosed(ctx, db.MergeNewTicketIntoClosedParams{
			ID: b.ID, MergedIntoTicketID: a.ID, ClosedByID: actor.ID,
		}))
		if err != nil {
			return fmt.Errorf("merge ticket: %w", err)
		}

		mergedChanges := audit.Changes{}
		mergedChanges.Set("status", string(b.Status), string(merged.Status))
		mergedChanges.Set("closure_type", nil, string(merged.ClosureType.ClosureType))
		mergedChanges.Set("merged_into_ticket_id", nil, a.ID)
		mergedChanges.Set("closed_at", nil, merged.ClosedAt.UTC())
		mergedChanges.Set("ended_at", nil, merged.EndedAt.UTC())
		mergedChanges.Set("closed_by_id", nil, merged.ClosedByID)
		mergedChanges.Set("assignee_id", b.AssigneeID, merged.AssigneeID)
		mergedChanges.Set("message_ids", nil, messageIDs)
		if err := recordTicket(ctx, q, b.ID, "ticket_merged", actor.ID, mergedChanges); err != nil {
			return err
		}
		receivedChanges := audit.Changes{}
		receivedChanges.Set("merged_ticket_id", nil, b.ID)
		receivedChanges.Set("merged_protocol", nil, b.Protocol)
		if targetPending {
			return recordTicket(ctx, q, a.ID, "ticket_received_pending_merge", actor.ID, receivedChanges)
		}
		if a.EndedAt != nil && target.EndedAt != nil {
			receivedChanges.Set("ended_at", a.EndedAt.UTC(), target.EndedAt.UTC())
		}
		return recordTicket(ctx, q, a.ID, "ticket_received_closed_merge", actor.ID, receivedChanges)
	})
	if err != nil {
		return db.Ticket{}, db.Ticket{}, err
	}
	s.hub.Publish(TicketChanged(target.SectorID, target.ID))
	s.hub.Publish(TicketChanged(merged.SectorID, merged.ID))
	return target, merged, nil
}
