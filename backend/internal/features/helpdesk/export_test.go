package helpdesk

import (
	"context"
	"time"
)

func SetChangeTimeout(s *Service, d time.Duration) { s.changeTimeout = d }

func LookupContactPhoto(s *Service, ctx context.Context, sectorID, contactID int64) error {
	return s.lookupContactPhoto(ctx, sectorID, contactID)
}

func OpenTicketOfContact(s *Service, ctx context.Context, ticketID int64) error {
	return s.openTicketOfContact(ctx, ticketID)
}
