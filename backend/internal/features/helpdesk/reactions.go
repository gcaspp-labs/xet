package helpdesk

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
)

func (s *Service) HandleReaction(ctx context.Context, ev messaging.ReactionReceived) error {
	if ev.Group {
		return nil
	}
	if ev.TargetExternalMessageID == "" {
		return errors.New("reaction without target message id")
	}
	target, err := s.q.GetMessageRefByExternalID(ctx, db.GetMessageRefByExternalIDParams{
		SectorID: ev.SectorID, ExternalMessageID: &ev.TargetExternalMessageID,
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return nil
	}
	if err != nil {
		return fmt.Errorf("get reaction target: %w", err)
	}

	at := ev.At
	if at.IsZero() {
		at = time.Now()
	}
	side, viaPhone := db.ReactionSideCustomer, false
	if ev.FromSectorPhone {
		side, viaPhone = db.ReactionSideSector, true
	}
	emoji := strings.TrimSpace(ev.Emoji)

	changed := false
	var ticketID int64
	err = s.withMessageTicket(ctx, target.ID, func(q *db.Queries, ticket db.Ticket) error {
		ticketID = ticket.ID
		if ticket.Status == db.TicketStatusClosed {
			return nil
		}
		shown := false
		if cur, err := q.GetMessageReactionEmoji(ctx, db.GetMessageReactionEmojiParams{MessageID: target.ID, Side: side}); err == nil {
			shown = cur != nil
		} else if !errors.Is(err, pgx.ErrNoRows) {
			return fmt.Errorf("get reaction: %w", err)
		}
		var n int64
		if emoji == "" {
			n, err = q.RemoveMessageReaction(ctx, db.RemoveMessageReactionParams{MessageID: target.ID, Side: side, ReactedAt: at})
			changed = n > 0 && shown
		} else {
			n, err = q.UpsertMessageReaction(ctx, db.UpsertMessageReactionParams{
				MessageID: target.ID, Side: side, Emoji: &emoji, ViaPhone: viaPhone, ReactedAt: at,
			})
			changed = n > 0
		}
		if err != nil {
			return fmt.Errorf("save reaction: %w", err)
		}
		return nil
	})
	if err != nil {
		return err
	}
	if changed {
		s.hub.Publish(TicketChanged(ev.SectorID, ticketID))
	}
	return nil
}
