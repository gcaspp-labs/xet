package helpdesk

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/core/audit"
	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
)

func MergeRefusal(channel db.TicketChannel, closureType db.ClosureType) error {
	if channel == db.TicketChannelPhone {
		return ErrPhoneNotMergeable
	}
	switch closureType {
	case db.ClosureTypeResolved, db.ClosureTypeCancelled:
		return nil
	case db.ClosureTypeTransferred:
		return ErrTransferred
	case db.ClosureTypeMerged:
		return ErrMerged
	default:
		return ErrNotClosed
	}
}

func (s *Service) MergeClosedIntoPending(ctx context.Context, actor auth.User, ticketID, pendingTicketID int64) (db.Ticket, error) {
	if _, err := s.accessible(ctx, actor, ticketID); err != nil {
		return db.Ticket{}, err
	}

	var closed, merged db.Ticket
	var launch automaticLegacyLaunch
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
		if b.Status != db.TicketStatusClosed {
			return ErrNotClosed
		}
		if err := MergeRefusal(b.Channel, b.ClosureType.ClosureType); err != nil {
			return err
		}
		if !mayCorrect(b, actor) {
			return ErrCannotCorrect
		}
		if a.Status != db.TicketStatusPending {
			return ErrNotPending
		}
		if a.ContactID != b.ContactID || a.SectorID != b.SectorID {
			return ErrPendingMismatch
		}
		if b.EndedAt == nil || b.ClosedAt == nil || b.ClosedByID == nil || b.AssigneeID == nil {
			return fmt.Errorf("closed ticket %d without the closing data", b.ID)
		}
		if a.StartedAt.After(*b.EndedAt) {
			return ErrPendingAfterClosed
		}
		if _, err := q.GetContactForShare(ctx, b.ContactID); err != nil {
			return fmt.Errorf("lock contact: %w", err)
		}

		queued, lookupErr := q.GetLegacyLaunchForUpdate(ctx, b.ID)
		if lookupErr != nil && !errors.Is(lookupErr, pgx.ErrNoRows) {
			return fmt.Errorf("lock legacy launch of the merged ticket: %w", lookupErr)
		}
		if lookupErr == nil && queued.ClaimedAt != nil {
			return ErrLegacyLaunchInProgress
		}
		if _, err := q.DeleteUnlaunchedLegacyLaunch(ctx, b.ID); err != nil {
			return fmt.Errorf("delete unlaunched legacy launch of the merged ticket: %w", err)
		}

		var cancelReason *string
		if b.ClosureType.ClosureType == db.ClosureTypeCancelled {
			cancelReason, err = q.GetTicketCancellationReason(ctx, &b.ID)
			if err != nil && !errors.Is(err, pgx.ErrNoRows) {
				return fmt.Errorf("read cancellation reason: %w", err)
			}
		}

		modules, err := q.ListTicketModuleIDs(ctx, b.ID)
		if err != nil {
			return fmt.Errorf("list ticket modules: %w", err)
		}
		messageIDs, err := q.MoveMessagesToTicket(ctx, db.MoveMessagesToTicketParams{ToTicketID: a.ID, FromTicketID: b.ID})
		if err != nil {
			return fmt.Errorf("move messages: %w", err)
		}
		if err := q.MoveMessageActionsToTicket(ctx, db.MoveMessageActionsToTicketParams{ToTicketID: a.ID, FromTicketID: b.ID}); err != nil {
			return fmt.Errorf("move message actions: %w", err)
		}
		if len(modules) > 0 {
			if err := q.MoveTicketModulesToTicket(ctx, db.MoveTicketModulesToTicketParams{ToTicketID: a.ID, FromTicketID: b.ID}); err != nil {
				return fmt.Errorf("move ticket modules: %w", err)
			}
			if err := q.DeleteTicketModules(ctx, b.ID); err != nil {
				return fmt.Errorf("delete ticket modules: %w", err)
			}
		}

		closed, err = db.AsTicket(q.ClosePendingByMerge(ctx, db.ClosePendingByMergeParams{
			ID:             a.ID,
			ClosureType:    b.ClosureType.ClosureType,
			Subject:        b.Subject,
			Resolution:     b.Resolution,
			OrganizationID: b.OrganizationID,
			EndedAt:        *b.EndedAt,
			ClosedAt:       *b.ClosedAt,
			ClosedByID:     *b.ClosedByID,
			AssigneeID:     *b.AssigneeID,
		}))
		if err != nil {
			return fmt.Errorf("close pending ticket by merge: %w", err)
		}
		merged, err = db.AsTicket(q.MergeClosedTicket(ctx, db.MergeClosedTicketParams{ID: b.ID, MergedIntoTicketID: a.ID}))
		if err != nil {
			return fmt.Errorf("merge ticket: %w", err)
		}

		mergedChanges := audit.Changes{}
		mergedChanges.Set("closure_type", string(b.ClosureType.ClosureType), string(merged.ClosureType.ClosureType))
		mergedChanges.Set("merged_into_ticket_id", nil, a.ID)
		mergedChanges.Set("subject", b.Subject, merged.Subject)
		mergedChanges.Set("resolution", b.Resolution, merged.Resolution)
		if len(modules) > 0 {
			mergedChanges["module_ids"] = audit.Change{From: modules, To: []int64{}}
		}
		mergedChanges.Set("message_ids", nil, messageIDs)
		if err := recordTicket(ctx, q, b.ID, "ticket_merged", actor.ID, mergedChanges); err != nil {
			return err
		}
		closedChanges := audit.Changes{}
		closedChanges.Set("status", string(a.Status), string(closed.Status))
		closedChanges.Set("closure_type", nil, string(closed.ClosureType.ClosureType))
		closedChanges.Set("subject", a.Subject, closed.Subject)
		closedChanges.Set("resolution", a.Resolution, closed.Resolution)
		closedChanges.Set("organization_id", a.OrganizationID, closed.OrganizationID)
		if len(modules) > 0 {
			closedChanges["module_ids"] = audit.Change{From: nil, To: modules}
		}
		closedChanges.Set("ended_at", nil, closed.EndedAt.UTC())
		closedChanges.Set("closed_at", nil, closed.ClosedAt.UTC())
		closedChanges.Set("closed_by_id", nil, closed.ClosedByID)
		closedChanges.Set("assignee_id", a.AssigneeID, closed.AssigneeID)
		closedChanges.Set("merged_ticket_id", nil, b.ID)
		closedChanges.Set("merged_protocol", nil, b.Protocol)
		if err := recordTicketReason(ctx, q, a.ID, "ticket_closed_by_merge", actor.ID, cancelReason, closedChanges); err != nil {
			return err
		}
		return launch.enqueue(ctx, q, closed.ID)
	})
	if err != nil {
		return db.Ticket{}, err
	}
	s.hub.Publish(TicketChanged(closed.SectorID, closed.ID))
	s.hub.Publish(TicketChanged(merged.SectorID, merged.ID))
	launch.wake(s)
	return closed, nil
}
