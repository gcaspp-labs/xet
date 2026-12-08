package helpdesk

import (
	"context"
	"fmt"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
)

func (s *Service) MarkRead(ctx context.Context, actor auth.User, ticketID int64) error {
	ticket, err := s.accessible(ctx, actor, ticketID)
	if err != nil {
		return err
	}
	if ticket.Status != db.TicketStatusInProgress || ticket.AssigneeID == nil || *ticket.AssigneeID != actor.ID {
		return nil
	}
	changed, err := s.q.MarkTicketRead(ctx, db.MarkTicketReadParams{ID: ticketID, AssigneeID: &actor.ID})
	if err != nil {
		return fmt.Errorf("mark ticket read: %w", err)
	}
	if changed > 0 {
		s.hub.Publish(TicketChanged(ticket.SectorID, ticket.ID))
	}
	return nil
}
