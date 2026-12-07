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

// MergeVia is where the merge of a new ticket into a closed attendance comes
// from: the queue's × or the action after assuming the ticket (#682, spec
// #681).
type MergeVia string

// MaxResolutionLength is the longest resolution the merge window accepts,
// counted in characters as the field of the app does (#685). The refusal text
// and the field of the screen are built from it, so a request that bypasses the
// form is refused with the same limit the form shows.
const MaxResolutionLength = 10000

const (
	MergeViaQueue    MergeVia = "queue"
	MergeViaAssigned MergeVia = "assigned"
)

// mergeNewTicketStatusError tells why the new ticket cannot be merged into a
// closed attendance because of its own status: queued and in progress may be
// merged, closed → ErrClosed, pending → ErrPending, and a status this code does
// not know is refused instead of passing silently (#689). The two paths,
// listing the destinations and merging, start from it, so they refuse the same
// statuses for the same reason.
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

// MergeTargets lists the closed attendances that may receive the new ticket:
// resolved, of the same contact and sector, on WhatsApp, the most recent
// closing first, each with the situation of its legacy launch (#682, spec
// #681). From the queue, whoever may cancel the ticket reads them, without
// assuming it; in progress, only the assignee. Supervisors and admins are no
// exception. The reading is by accessible, not viewable: a later sector in the
// chain of transfers does not see the destinations.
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
		// Anyone of the sector cancels from the queue (cancellation.md, rule 2).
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

// MergeNewIntoClosed merges the new ticket B into the already closed
// attendance A of the same contact and sector (#682, spec #681). The messages
// of B pass to A, with their attachments, reactions, versions, deletions,
// transcriptions and times, and B becomes merged into A. A keeps everything it
// had — subject, resolution, modules, organization, responsible, who closed and
// the real closing moment — and only its end moves to the moment of the merge.
// B is left without subject, resolution or modules, with the person who merged
// as responsible, and nothing goes to the legacy or to the customer.
//
// B is refused when it is no longer in the queue and the merge comes from the
// queue, or when it is not in progress with the actor as responsible and the
// merge comes from the attendance. A is refused when it stopped being an
// eligible destination, or while the robot has its launch reserved: the check
// and the movement share the transaction, so the robot cannot reserve it in
// between.
//
// The window may also edit the resolution of A before merging (#685, spec
// #681): resolution is the new text, or nil for a merge without editing. An
// absent or equal text leaves A and the audit alone; a new one is trimmed and
// required as in the closing, saved with A and audited as a correction with
// the reason of the merge, all in the same transaction. Only the resolution
// changes — subject, modules, organization and times stay — and the launch of A
// is untouched: a pending or failed one goes out with the new text next time,
// a launched one is not updated nor resent.
//
// A is locked first and B after it, the order of resuming a pending ticket from
// a new one (#335) and of merging a closed one into a pending (#341), and the
// contact at the end, as in the closing. So the merge never crosses the
// reception of a message: a message that arrives meanwhile falls in a single
// ticket, before or after the merge, never in two.
func (s *Service) MergeNewIntoClosed(ctx context.Context, actor auth.User, ticketID, targetTicketID int64, via MergeVia, resolution *string) (db.Ticket, db.Ticket, error) {
	if _, err := s.accessible(ctx, actor, ticketID); err != nil {
		return db.Ticket{}, db.Ticket{}, err
	}

	var target, merged db.Ticket
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		// A first, then B, always in this order: the other two-ticket actions
		// (resume from a new ticket and merge into a pending one) lock the
		// receiver first and the source after it.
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

		// An unknown origin has precedence over everything else and is refused
		// first; then the status of B, the same from the queue or the
		// attendance; then where it has to be for the chosen origin.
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

		// A still has to be a resolved WhatsApp attendance of the same contact
		// and sector; anything else is refused without changing a thing.
		if a.ID == b.ID || a.Status != db.TicketStatusClosed ||
			!a.ClosureType.Valid || a.ClosureType.ClosureType != db.ClosureTypeResolved ||
			a.Channel != db.TicketChannelWhatsapp ||
			a.ContactID != b.ContactID || a.SectorID != b.SectorID {
			return ErrMergeTargetNotEligible
		}

		// The contact is locked after the tickets, in the order of the closing,
		// so the registration of the contact never waits on this one.
		if _, err := q.GetContactForShare(ctx, b.ContactID); err != nil {
			return fmt.Errorf("lock contact: %w", err)
		}

		// The launch of A is locked until the commit: the robot cannot reserve
		// it between the check and the movement. A reserved launch may already
		// be reaching the legacy, and the merge would send both tickets.
		launch, lookupErr := q.GetLegacyLaunchForUpdate(ctx, a.ID)
		if lookupErr != nil && !errors.Is(lookupErr, pgx.ErrNoRows) {
			return fmt.Errorf("lock legacy launch of the merge target: %w", lookupErr)
		}
		if lookupErr == nil && launch.ClaimedAt != nil {
			return ErrLegacyLaunchInProgress
		}

		// The resolution comes before the movement, so a refused text leaves
		// the merge undone with it. Nothing touches the launch: a pending or
		// failed one reads the new text at the next Prepare, and a launched one
		// stays as it reached the legacy.
		if resolution != nil {
			edited := strings.TrimSpace(*resolution)
			if edited == "" {
				return ErrResolutionRequired
			}
			// The limit applies to the new text: the same one of the current
			// resolution counts as no edition, as in the field of the app (#685).
			if a.Resolution == nil || edited != *a.Resolution {
				if utf8.RuneCountInString(edited) > MaxResolutionLength {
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

		target, err = db.AsTicket(q.EndClosedTicketAtMerge(ctx, a.ID))
		if err != nil {
			return fmt.Errorf("move the end of the merge target: %w", err)
		}
		merged, err = db.AsTicket(q.MergeNewTicketIntoClosed(ctx, db.MergeNewTicketIntoClosedParams{
			ID: b.ID, MergedIntoTicketID: a.ID, ClosedByID: actor.ID,
		}))
		if err != nil {
			return fmt.Errorf("merge ticket: %w", err)
		}

		// B tells how it went: the destination, the closing data and the
		// messages that passed (#336 reads them here).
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
		// A tells who merged which ticket into it, and the new end: the
		// conversation names B's protocol.
		receivedChanges := audit.Changes{}
		receivedChanges.Set("merged_ticket_id", nil, b.ID)
		receivedChanges.Set("merged_protocol", nil, b.Protocol)
		if a.EndedAt != nil && target.EndedAt != nil {
			receivedChanges.Set("ended_at", a.EndedAt.UTC(), target.EndedAt.UTC())
		}
		return recordTicket(ctx, q, a.ID, "ticket_received_closed_merge", actor.ID, receivedChanges)
	})
	if err != nil {
		return db.Ticket{}, db.Ticket{}, err
	}
	// Both lists change: B leaves the queue or the attendance, A stays closed
	// with a new end.
	s.hub.Publish(TicketChanged(target.SectorID, target.ID))
	s.hub.Publish(TicketChanged(merged.SectorID, merged.ID))
	return target, merged, nil
}
