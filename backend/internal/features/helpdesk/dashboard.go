package helpdesk

import (
	"context"
	"errors"
	"fmt"
	"math"
	"time"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
)

type DashboardPeriod string

const (
	DashboardToday  DashboardPeriod = "today"
	Dashboard7Days  DashboardPeriod = "7d"
	Dashboard30Days DashboardPeriod = "30d"
)

func (p DashboardPeriod) Days() (int, bool) {
	switch p {
	case DashboardToday:
		return 1, true
	case Dashboard7Days:
		return 7, true
	case Dashboard30Days:
		return 30, true
	}
	return 0, false
}

type DashboardFilter struct {
	From, To       time.Time
	SectorID       *int64
	AssigneeID     *int64
	ModuleID       *int64
	OrganizationID *int64
	Channel        *db.TicketChannel
}

type DashboardListFilter struct {
	SectorIDs       []int64
	AssigneeIDs     []int64
	OrganizationIDs []int64
}

func DashboardDays(period DashboardPeriod) (from, to time.Time, ok bool) {
	days, ok := period.Days()
	if !ok {
		return time.Time{}, time.Time{}, false
	}
	now := time.Now().In(protocolZone)
	to = time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, protocolZone)
	return to.AddDate(0, 0, 1-days), to, true
}

func ParseDashboardDay(raw string) (time.Time, error) {
	day, err := time.ParseInLocation(time.DateOnly, raw, protocolZone)
	if err != nil {
		return time.Time{}, fmt.Errorf("parse day: %w", err)
	}
	return day, nil
}

type DashboardNumber struct {
	Applicable bool
	Value      *int64
}

func dashboardCount(applicable bool, value int64) DashboardNumber {
	if !applicable {
		return DashboardNumber{}
	}
	return DashboardNumber{Applicable: true, Value: &value}
}

func dashboardAverage(applicable bool, count int64, seconds float64) DashboardNumber {
	if !applicable {
		return DashboardNumber{}
	}
	if count == 0 {
		return DashboardNumber{Applicable: true}
	}
	average := int64(math.Round(seconds / float64(count)))
	return DashboardNumber{Applicable: true, Value: &average}
}

type DashboardNumbers struct {
	Queued, InProgress, Received, Started, Resolved, Transferred, Cancelled DashboardNumber
	AverageWait, AverageHandling                                            DashboardNumber
}

type DashboardAssigneeRow struct {
	SectorID                                              int64
	SectorName                                            string
	UserID                                                int64
	UserName                                              string
	InProgress, Started, Resolved, Transferred, Cancelled DashboardNumber
	AverageHandling                                       DashboardNumber
}

type DashboardResult struct {
	Filter    DashboardFilter
	Numbers   DashboardNumbers
	Assignees []DashboardAssigneeRow
}

type dashboardScope struct {
	filter DashboardFilter
	end    time.Time
}

func dashboardScopeOf(filter DashboardFilter) dashboardScope {
	return dashboardScope{filter: filter, end: filter.To.AddDate(0, 0, 1)}
}

func (s dashboardScope) arrivals() db.DashboardArrivalsParams {
	return db.DashboardArrivalsParams{
		PeriodStart: s.filter.From, PeriodEnd: s.end,
		SectorID: s.filter.SectorID, AssigneeID: s.filter.AssigneeID, OrganizationID: s.filter.OrganizationID,
	}
}

func (s dashboardScope) wait() db.DashboardWaitParams {
	return db.DashboardWaitParams{
		PeriodStart: s.filter.From, PeriodEnd: s.end,
		SectorID: s.filter.SectorID, OrganizationID: s.filter.OrganizationID,
	}
}

func (s dashboardScope) closures() db.DashboardClosuresParams {
	return db.DashboardClosuresParams{
		PeriodStart: s.filter.From, PeriodEnd: s.end,
		SectorID: s.filter.SectorID, AssigneeID: s.filter.AssigneeID,
		OrganizationID: s.filter.OrganizationID, ModuleID: s.filter.ModuleID,
		Channel: dashboardChannel(s.filter.Channel),
	}
}

func (s dashboardScope) byAssignee() db.DashboardByAssigneeParams {
	return db.DashboardByAssigneeParams{
		PeriodStart: s.filter.From, PeriodEnd: s.end,
		SectorID: s.filter.SectorID, AssigneeID: s.filter.AssigneeID,
		OrganizationID: s.filter.OrganizationID, ModuleID: s.filter.ModuleID,
		Channel: dashboardChannel(s.filter.Channel),
	}
}

func (s dashboardScope) unfinished() db.DashboardUnfinishedParams {
	return db.DashboardUnfinishedParams{
		PeriodStart: s.filter.From, PeriodEnd: s.end,
		SectorID: s.filter.SectorID, OrganizationID: s.filter.OrganizationID,
	}
}

func (s dashboardScope) volumeArrivals(unit DashboardGraphUnit) db.DashboardVolumeArrivalsParams {
	return db.DashboardVolumeArrivalsParams{
		Zone: protocolZone.String(), Unit: string(unit),
		PeriodStart: s.filter.From, PeriodEnd: s.end,
		SectorID: s.filter.SectorID, OrganizationID: s.filter.OrganizationID,
	}
}

func (s dashboardScope) volumeClosures(unit DashboardGraphUnit) db.DashboardVolumeClosuresParams {
	return db.DashboardVolumeClosuresParams{
		Zone: protocolZone.String(), Unit: string(unit),
		PeriodStart: s.filter.From, PeriodEnd: s.end,
		SectorID: s.filter.SectorID, OrganizationID: s.filter.OrganizationID,
	}
}

func (s *Service) Dashboard(ctx context.Context, actor auth.User, filter DashboardFilter) (DashboardResult, error) {
	filter, err := s.CheckDashboardFilter(ctx, actor, filter)
	if err != nil {
		return DashboardResult{}, err
	}
	scope := dashboardScopeOf(filter)

	current, err := s.q.DashboardCurrent(ctx, db.DashboardCurrentParams{
		SectorID: filter.SectorID, AssigneeID: filter.AssigneeID, OrganizationID: filter.OrganizationID,
	})
	if err != nil {
		return DashboardResult{}, fmt.Errorf("dashboard current: %w", err)
	}
	arrivals, err := s.q.DashboardArrivals(ctx, scope.arrivals())
	if err != nil {
		return DashboardResult{}, fmt.Errorf("dashboard arrivals: %w", err)
	}
	wait, err := s.q.DashboardWait(ctx, scope.wait())
	if err != nil {
		return DashboardResult{}, fmt.Errorf("dashboard wait: %w", err)
	}
	closures, err := s.q.DashboardClosures(ctx, scope.closures())
	if err != nil {
		return DashboardResult{}, fmt.Errorf("dashboard closures: %w", err)
	}
	rows, err := s.q.DashboardByAssignee(ctx, scope.byAssignee())
	if err != nil {
		return DashboardResult{}, fmt.Errorf("dashboard by assignee: %w", err)
	}

	noAssignee, noModule := filter.AssigneeID == nil, filter.ModuleID == nil
	noChannel := filter.Channel == nil
	result := DashboardResult{
		Filter: filter,
		Numbers: DashboardNumbers{
			Queued:          dashboardCount(noAssignee && noModule && noChannel, current.Queued),
			InProgress:      dashboardCount(noModule && noChannel, current.InProgress),
			Received:        dashboardCount(noAssignee && noModule && noChannel, arrivals.Received),
			Started:         dashboardCount(noModule && noChannel, arrivals.Started),
			Resolved:        dashboardCount(true, closures.Resolved),
			Transferred:     dashboardCount(true, closures.Transferred),
			Cancelled:       dashboardCount(noModule, closures.Cancelled),
			AverageWait:     dashboardAverage(noAssignee && noModule && noChannel, wait.Waited, wait.WaitSeconds),
			AverageHandling: dashboardAverage(true, closures.Handled, closures.HandlingSeconds),
		},
		Assignees: make([]DashboardAssigneeRow, len(rows)),
	}
	for i, r := range rows {
		result.Assignees[i] = DashboardAssigneeRow{
			SectorID: r.SectorID, SectorName: r.SectorName, UserID: r.UserID, UserName: r.UserName,
			InProgress:      dashboardCount(noModule && noChannel, r.InProgress),
			Started:         dashboardCount(noModule && noChannel, r.Started),
			Resolved:        dashboardCount(true, r.Resolved),
			Transferred:     dashboardCount(true, r.Transferred),
			Cancelled:       dashboardCount(noModule, r.Cancelled),
			AverageHandling: dashboardAverage(true, r.Handled, r.HandlingSeconds),
		}
	}
	return result, nil
}

func dashboardChannel(channel *db.TicketChannel) db.NullTicketChannel {
	if channel == nil {
		return db.NullTicketChannel{}
	}
	return db.NullTicketChannel{TicketChannel: *channel, Valid: true}
}

func (s *Service) checkDashboardSectors(ctx context.Context, actor auth.User, sectorIDs []int64) ([]int64, error) {
	if !actor.HasRole(db.UserRoleAdmin) {
		for _, sectorID := range sectorIDs {
			if !actor.CanAccessSector(sectorID) {
				return nil, ErrForbidden
			}
		}
		if actor.SectorID == nil {
			return nil, ErrForbidden
		}
		sectorIDs = []int64{*actor.SectorID}
	}
	for _, sectorID := range sectorIDs {
		if _, err := s.q.GetSector(ctx, sectorID); errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrInvalidDashboardFilter
		} else if err != nil {
			return nil, fmt.Errorf("get sector: %w", err)
		}
	}
	return sectorIDs, nil
}

func (s *Service) checkDashboardAssignees(ctx context.Context, sectorIDs, assigneeIDs []int64) error {
	if len(assigneeIDs) == 0 {
		return nil
	}
	if len(sectorIDs) == 0 {
		return ErrInvalidDashboardFilter
	}
	allowed := make(map[int64]bool)
	for _, sectorID := range sectorIDs {
		assignees, err := s.q.ListDashboardAssignees(ctx, sectorID)
		if err != nil {
			return fmt.Errorf("list dashboard assignees: %w", err)
		}
		for _, a := range assignees {
			allowed[a.ID] = true
		}
	}
	for _, assigneeID := range assigneeIDs {
		if !allowed[assigneeID] {
			return ErrInvalidDashboardFilter
		}
	}
	return nil
}

func (s *Service) checkDashboardOrganizations(ctx context.Context, organizationIDs []int64) error {
	for _, organizationID := range organizationIDs {
		if _, err := s.q.GetOrganization(ctx, organizationID); errors.Is(err, pgx.ErrNoRows) {
			return ErrInvalidDashboardFilter
		} else if err != nil {
			return fmt.Errorf("get organization: %w", err)
		}
	}
	return nil
}

func (s *Service) CheckDashboardFilter(ctx context.Context, actor auth.User, filter DashboardFilter) (DashboardFilter, error) {
	var sectorIDs []int64
	if filter.SectorID != nil {
		sectorIDs = []int64{*filter.SectorID}
	}
	sectorIDs, err := s.checkDashboardSectors(ctx, actor, sectorIDs)
	if err != nil {
		return filter, err
	}
	if len(sectorIDs) == 0 {
		filter.SectorID = nil
		if filter.AssigneeID != nil || filter.ModuleID != nil {
			return filter, ErrInvalidDashboardFilter
		}
	} else {
		filter.SectorID = &sectorIDs[0]
	}
	var assigneeIDs []int64
	if filter.AssigneeID != nil {
		assigneeIDs = []int64{*filter.AssigneeID}
	}
	if err := s.checkDashboardAssignees(ctx, sectorIDs, assigneeIDs); err != nil {
		return filter, err
	}
	if filter.ModuleID != nil {
		found, err := s.q.DashboardModuleInSector(ctx, db.DashboardModuleInSectorParams{ID: *filter.ModuleID, SectorID: *filter.SectorID})
		if err != nil {
			return filter, fmt.Errorf("check module: %w", err)
		}
		if !found {
			return filter, ErrInvalidDashboardFilter
		}
	}
	var organizationIDs []int64
	if filter.OrganizationID != nil {
		organizationIDs = []int64{*filter.OrganizationID}
	}
	if err := s.checkDashboardOrganizations(ctx, organizationIDs); err != nil {
		return filter, err
	}
	return filter, nil
}

func (s *Service) DashboardAssignees(ctx context.Context, sectorID int64) ([]db.ListDashboardAssigneesRow, error) {
	if _, err := s.q.GetSector(ctx, sectorID); errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrSectorNotFound
	} else if err != nil {
		return nil, fmt.Errorf("get sector: %w", err)
	}
	rows, err := s.q.ListDashboardAssignees(ctx, sectorID)
	if err != nil {
		return nil, fmt.Errorf("list dashboard assignees: %w", err)
	}
	return rows, nil
}

func (s *Service) CheckDashboardListFilter(ctx context.Context, actor auth.User, filter DashboardListFilter) (DashboardListFilter, error) {
	sectorIDs, err := s.checkDashboardSectors(ctx, actor, filter.SectorIDs)
	if err != nil {
		return filter, err
	}
	filter.SectorIDs = sectorIDs
	if err := s.checkDashboardAssignees(ctx, filter.SectorIDs, filter.AssigneeIDs); err != nil {
		return filter, err
	}
	if err := s.checkDashboardOrganizations(ctx, filter.OrganizationIDs); err != nil {
		return filter, err
	}
	return filter, nil
}

func (s *Service) DashboardTickets(ctx context.Context, filter DashboardListFilter) ([]db.ListDashboardTicketsRow, error) {
	rows, err := s.q.ListDashboardTickets(ctx, db.ListDashboardTicketsParams{
		SectorIds:       filter.SectorIDs,
		AssigneeIds:     filter.AssigneeIDs,
		OrganizationIds: filter.OrganizationIDs,
	})
	if err != nil {
		return nil, fmt.Errorf("list dashboard tickets: %w", err)
	}
	return rows, nil
}

func (s *Service) DashboardPendingTickets(ctx context.Context, sectorIDs []int64) (int64, []db.ListDashboardPendingTicketsRow, error) {
	count, err := s.q.CountDashboardPendingTickets(ctx, sectorIDs)
	if err != nil {
		return 0, nil, fmt.Errorf("count dashboard pending tickets: %w", err)
	}
	rows, err := s.q.ListDashboardPendingTickets(ctx, sectorIDs)
	if err != nil {
		return 0, nil, fmt.Errorf("list dashboard pending tickets: %w", err)
	}
	return count, rows, nil
}
