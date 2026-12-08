package helpdesk

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk/messaging"
)

var (
	ErrInvalidEmoji = errors.New("reaction is not a single emoji")
	ErrNotReactable = errors.New("message cannot get a reaction")
)

type ReactionNotSentError struct {
	Reason string
}

func (e ReactionNotSentError) Error() string { return "reaction not sent: " + e.Reason }

const (
	reactionNotConnected    = "Número do setor desconectado. A reação não foi enviada."
	reactionContactNotFound = "Este telefone não tem WhatsApp. A reação não foi enviada."
	reactionProvider        = "O WhatsApp não aceitou a reação. Tente novamente."
)

func (s *Service) React(ctx context.Context, provider messaging.Provider, actor auth.User, messageID int64, emoji string) (*string, error) {
	if !isSingleEmoji(emoji) {
		return nil, ErrInvalidEmoji
	}
	ref, err := s.q.GetMessage(ctx, messageID)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrMessageNotFound
	}
	if err != nil {
		return nil, fmt.Errorf("get message: %w", err)
	}
	if _, err := s.accessible(ctx, actor, ref.TicketID); err != nil {
		return nil, err
	}

	var target db.Message
	removing := false
	err = s.withMessageTicket(ctx, messageID, func(q *db.Queries, t db.Ticket) error {
		if err := conducts(t, actor); err != nil {
			return err
		}
		var err error
		if target, err = q.GetMessage(ctx, messageID); err != nil {
			return fmt.Errorf("get message: %w", err)
		}
		if !reactable(target) {
			return ErrNotReactable
		}
		current, err := sectorReaction(ctx, q, target.ID)
		if err != nil {
			return err
		}
		removing = current.Emoji != nil && *current.Emoji == emoji
		return nil
	})
	if err != nil {
		return nil, err
	}

	send := emoji
	if removing {
		send = ""
	}
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), sendTimeout)
	defer cancel()
	if err := s.sendReaction(ctx, provider, target, send); err != nil {
		slog.Warn("send reaction", "message_id", target.ID, "error", err)
		return nil, ReactionNotSentError{Reason: reactionFailure(err)}
	}

	changed := false
	var ticketID int64
	err = s.withMessageTicket(ctx, target.ID, func(q *db.Queries, t db.Ticket) error {
		ticketID = t.ID
		current, err := sectorReaction(ctx, q, target.ID)
		if err != nil {
			return err
		}
		at := time.Now().Truncate(time.Microsecond)
		if !current.ReactedAt.Before(at) {
			at = current.ReactedAt.Add(time.Microsecond)
		}
		var n int64
		if removing {
			n, err = q.RemoveMessageReaction(ctx, db.RemoveMessageReactionParams{MessageID: target.ID, Side: db.ReactionSideSector, ReactedAt: at})
			changed = n > 0 && current.Emoji != nil
		} else {
			n, err = q.UpsertMessageReaction(ctx, db.UpsertMessageReactionParams{
				MessageID: target.ID, Side: db.ReactionSideSector, Emoji: &send, AuthorID: &actor.ID, ReactedAt: at,
			})
			changed = n > 0
		}
		if err != nil {
			return fmt.Errorf("save reaction: %w", err)
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	if changed {
		s.hub.Publish(TicketChanged(target.SectorID, ticketID))
	}
	if removing {
		return nil, nil
	}
	return &send, nil
}

func sectorReaction(ctx context.Context, q *db.Queries, messageID int64) (db.GetMessageReactionRow, error) {
	r, err := q.GetMessageReaction(ctx, db.GetMessageReactionParams{MessageID: messageID, Side: db.ReactionSideSector})
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return r, fmt.Errorf("get reaction: %w", err)
	}
	return r, nil
}

func reactable(m db.Message) bool {
	if m.ExternalMessageID == nil || *m.ExternalMessageID == "" {
		return false
	}
	if m.Direction == db.MessageDirectionInbound {
		return true
	}
	if !m.Status.Valid {
		return false
	}
	switch m.Status.MessageStatus {
	case db.MessageStatusSent, db.MessageStatusDelivered, db.MessageStatusRead:
		return true
	default:
		return false
	}
}

func (s *Service) sendReaction(ctx context.Context, provider messaging.Provider, target db.Message, emoji string) error {
	to, err := s.recipient(ctx, provider, target.SectorID, target.ContactID)
	if err != nil {
		return err
	}
	return provider.SendReaction(ctx, messaging.Reaction{
		SectorID:                target.SectorID,
		To:                      to,
		TargetExternalMessageID: *target.ExternalMessageID,
		TargetFromSector:        target.Direction == db.MessageDirectionOutbound,
		Emoji:                   emoji,
	})
}

func reactionFailure(err error) string {
	switch {
	case errors.Is(err, messaging.ErrNotConnected):
		return reactionNotConnected
	case errors.Is(err, messaging.ErrContactNotFound):
		return reactionContactNotFound
	default:
		return reactionProvider
	}
}
