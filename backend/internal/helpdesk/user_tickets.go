package helpdesk

import (
	"context"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

// CountInProgressTicketsOfAssignee answers the users service of the core: how
// many tickets in progress the user has, which prevents deactivating them or
// changing their sectors. The home of the tickets answers; the core only asks
// (#538). The count runs on the transaction the core passes in, so it stays
// inside the same transaction that locks the user.
func (s *Service) CountInProgressTicketsOfAssignee(ctx context.Context, tx db.DBTX, assigneeID int64) (int32, error) {
	return db.New(tx).CountInProgressTicketsOfAssignee(ctx, &assigneeID)
}
