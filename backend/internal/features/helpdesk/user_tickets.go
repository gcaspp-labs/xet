package helpdesk

import (
	"context"

	"github.com/gcaspp-labs/xet/backend/internal/db"
)

func (s *Service) CountBlockers(ctx context.Context, tx db.DBTX, userID int64) (int32, error) {
	return db.New(tx).CountInProgressTicketsOfAssignee(ctx, &userID)
}
