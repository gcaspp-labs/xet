package helpdesk

import "context"

// CountInProgressTicketsOfAssignee answers the users service of the core: how
// many tickets in progress the user has, which prevents deactivating them or
// changing their sectors. The home of the tickets answers; the core only asks
// (#538).
func (s *Service) CountInProgressTicketsOfAssignee(ctx context.Context, assigneeID int64) (int32, error) {
	return s.q.CountInProgressTicketsOfAssignee(ctx, &assigneeID)
}
