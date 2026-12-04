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

// MergeRefusal tells why a closed ticket with this situation is not merged into
// a pending one, or nil when it may be (#341, spec #332): only a resolved or a
// cancelled one, and never a ticket registered by phone (#440) — it is born
// closed and resolved, and the merge would write it as merged, which the
// constraint `tickets_phone_closed` refuses. A transferred ticket — including
// the old transfer made with the closing form (#243) — and an already merged
// one are refused. The detail of the ticket and the merge both ask here, so a
// new situation never shows the action and refuses the merge, or the other way
// around.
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

// MergeClosedIntoPending merges the closed ticket B into the pending ticket A
// (#341, spec #332): the messages of B pass to A, A takes the situation and the
// closing data of B, and B becomes merged into A. Whoever may correct B does it
// — whoever closed it, supervisors and admins — and only a ticket closed as
// resolved or cancelled: a transferred one (with or without the old form) or an
// already merged one is refused. A must be pending, of the same contact and
// sector as B, and must have started before B ended (#440): B continues in A,
// so a pending opened after B ended is not its continuation. A ticket
// registered by phone is refused too (#440). No reason is asked: the merge has
// its own audit.
//
// A is locked first and B after it, the order of resuming a pending ticket from
// a new one (#335), and the contact at the end, as in the closing. So a merge
// never crosses the resume of A from the list (one of them wins, the other finds
// A taken) nor the correction of B.
func (s *Service) MergeClosedIntoPending(ctx context.Context, actor auth.User, ticketID, pendingTicketID int64) (db.Ticket, error) {
	if _, err := s.accessible(ctx, actor, ticketID); err != nil {
		return db.Ticket{}, err
	}

	var closed, merged db.Ticket
	var launch automaticLegacyLaunch
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		q := s.q.WithTx(tx)
		// A first, then B, always in this order: the merge of a new ticket into
		// a pending one (#335) is the only other two-ticket action.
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
		// B continues in A: a pending that only started after B ended is not
		// its continuation (#440), and its closing would end before it started.
		if a.StartedAt.After(*b.EndedAt) {
			return ErrPendingAfterClosed
		}
		// The contact is locked after the tickets, in the order of the closing,
		// so the registration of the contact never waits on this one.
		if _, err := q.GetContactForShare(ctx, b.ContactID); err != nil {
			return fmt.Errorf("lock contact: %w", err)
		}

		// B deixa de ser lançável: se ele já tinha entrado na fila do legado
		// (chave do automático ligada quando foi encerrado), o lançamento que
		// ainda não chegou ao legado sai dela. O já lançado fica registrado,
		// porque o legado o recebeu; A, que recebe a mesclagem, é quem entra.
		// A linha é travada até o fim da transação: a conferência da reserva e o
		// apagamento não podem ter uma janela em que o robô reserve B.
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

		// O motivo do cancelamento ficou só na auditoria de B, que passa a ser
		// mesclado: A o herda como dado de cancelamento (spec #332).
		var cancelReason *string
		if b.ClosureType.ClosureType == db.ClosureTypeCancelled {
			cancelReason, err = q.GetTicketCancellationReason(ctx, &b.ID)
			if err != nil && !errors.Is(err, pgx.ErrNoRows) {
				return fmt.Errorf("read cancellation reason: %w", err)
			}
		}

		// Os módulos são lidos antes de mudar: a auditoria de B guarda os que
		// ele deixou, e a de A os que ela herdou.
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

		// B tells how it went: A, the messages that passed and the closing data
		// it left (#336 reads them here).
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
		// A tells what it inherited, and from which ticket: the notice of the
		// conversation names B's protocol.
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
		// A, que recebeu a mesclagem, entra na fila do legado na mesma
		// transação, quando a chave do automático está ligada (#418). B, o
		// mesclado, nunca é lançável.
		return launch.enqueue(ctx, q, closed.ID)
	})
	if err != nil {
		return db.Ticket{}, err
	}
	// Both lists change: B leaves the attendance and A leaves the pending ones.
	s.hub.Publish(TicketChanged(closed.SectorID, closed.ID))
	s.hub.Publish(TicketChanged(merged.SectorID, merged.ID))
	launch.wake(s)
	return closed, nil
}
