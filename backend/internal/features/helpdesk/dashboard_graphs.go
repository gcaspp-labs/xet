package helpdesk

import (
	"context"
	"fmt"
	"sort"
	"strings"
	"time"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
)

type DashboardGraphUnit string

const (
	DashboardGraphHour DashboardGraphUnit = "hour"
	DashboardGraphDay  DashboardGraphUnit = "day"
)

type DashboardVolumePoint struct {
	At      time.Time
	Arrived int64
	Left    int64
}

type DashboardVolumeSeries struct {
	Applicable bool
	Unit       DashboardGraphUnit
	Points     []DashboardVolumePoint
}

type DashboardRingSliceKind string

const (
	DashboardRingAssignee   DashboardRingSliceKind = "assignee"
	DashboardRingUnfinished DashboardRingSliceKind = "unfinished"
	DashboardRingOthers     DashboardRingSliceKind = "others"
)

type DashboardRingSlice struct {
	Kind       DashboardRingSliceKind
	UserID     int64
	UserName   string
	SectorID   int64
	SectorName string
	Count      int64
	Percent    int
}

type DashboardRing struct {
	Applicable bool
	Total      int64
	Slices     []DashboardRingSlice
}

type DashboardGraphs struct {
	Filter DashboardFilter
	Volume DashboardVolumeSeries
	Ring   DashboardRing
}

const dashboardRingSize = 8

func (s *Service) DashboardGraphs(ctx context.Context, actor auth.User, filter DashboardFilter, unit DashboardGraphUnit) (DashboardGraphs, error) {
	filter, err := s.CheckDashboardFilter(ctx, actor, filter)
	if err != nil {
		return DashboardGraphs{}, err
	}
	graphs := DashboardGraphs{
		Filter: filter,
		Volume: DashboardVolumeSeries{Unit: unit, Points: []DashboardVolumePoint{}},
		Ring:   DashboardRing{Slices: []DashboardRingSlice{}},
	}
	if filter.AssigneeID != nil || filter.ModuleID != nil || filter.Channel != nil {
		return graphs, nil
	}

	start, end := filter.From, filter.To.AddDate(0, 0, 1)
	arrivals, err := s.q.DashboardVolumeArrivals(ctx, db.DashboardVolumeArrivalsParams{
		Zone: protocolZone.String(), Unit: string(unit),
		PeriodStart: start, PeriodEnd: end,
		SectorID: filter.SectorID, OrganizationID: filter.OrganizationID,
	})
	if err != nil {
		return DashboardGraphs{}, fmt.Errorf("dashboard volume arrivals: %w", err)
	}
	closures, err := s.q.DashboardVolumeClosures(ctx, db.DashboardVolumeClosuresParams{
		Zone: protocolZone.String(), Unit: string(unit),
		PeriodStart: start, PeriodEnd: end,
		SectorID: filter.SectorID, OrganizationID: filter.OrganizationID,
	})
	if err != nil {
		return DashboardGraphs{}, fmt.Errorf("dashboard volume closures: %w", err)
	}
	assignees, err := s.q.DashboardByAssignee(ctx, db.DashboardByAssigneeParams{
		PeriodStart: start, PeriodEnd: end,
		SectorID: filter.SectorID, OrganizationID: filter.OrganizationID,
	})
	if err != nil {
		return DashboardGraphs{}, fmt.Errorf("dashboard by assignee: %w", err)
	}
	unfinished, err := s.q.DashboardUnfinished(ctx, db.DashboardUnfinishedParams{
		PeriodStart: start, PeriodEnd: end,
		SectorID: filter.SectorID, OrganizationID: filter.OrganizationID,
	})
	if err != nil {
		return DashboardGraphs{}, fmt.Errorf("dashboard unfinished: %w", err)
	}

	graphs.Volume.Applicable = true
	graphs.Volume.Points = dashboardVolumePoints(filter.From, filter.To, unit, arrivals, closures)
	graphs.Ring = dashboardRing(assignees, unfinished)
	graphs.Ring.Applicable = true
	return graphs, nil
}

type dashboardVolumeCount struct {
	arrived, left int64
}

func dashboardVolumePoints(from, to time.Time, unit DashboardGraphUnit, arrivals []db.DashboardVolumeArrivalsRow, closures []db.DashboardVolumeClosuresRow) []DashboardVolumePoint {
	counts := make(map[int64]*dashboardVolumeCount, len(arrivals)+len(closures))
	count := func(at time.Time) *dashboardVolumeCount {
		key := at.In(protocolZone).Unix()
		if counts[key] == nil {
			counts[key] = &dashboardVolumeCount{}
		}
		return counts[key]
	}
	for _, a := range arrivals {
		count(a.Bucket).arrived += a.Arrived + a.Started
	}
	for _, c := range closures {
		count(c.Bucket).left += c.Resolved + c.Transferred + c.Cancelled
	}
	if len(counts) == 0 {
		return []DashboardVolumePoint{}
	}

	buckets := dashboardBuckets(from, to, unit)
	points := make([]DashboardVolumePoint, len(buckets))
	for i, at := range buckets {
		points[i] = DashboardVolumePoint{At: at}
		if c := counts[at.In(protocolZone).Unix()]; c != nil {
			points[i].Arrived, points[i].Left = c.arrived, c.left
		}
	}
	return points
}

func dashboardBuckets(from, to time.Time, unit DashboardGraphUnit) []time.Time {
	if unit == DashboardGraphHour {
		buckets := make([]time.Time, 24)
		for hour := range buckets {
			buckets[hour] = time.Date(from.Year(), from.Month(), from.Day(), hour, 0, 0, 0, protocolZone)
		}
		return buckets
	}
	var buckets []time.Time
	for day := from; !day.After(to); day = day.AddDate(0, 0, 1) {
		buckets = append(buckets, day)
	}
	return buckets
}

func dashboardRing(assignees []db.DashboardByAssigneeRow, unfinished int64) DashboardRing {
	ring := DashboardRing{Slices: []DashboardRingSlice{}}
	for _, a := range assignees {
		if a.Resolved == 0 {
			continue
		}
		ring.Slices = append(ring.Slices, DashboardRingSlice{
			Kind: DashboardRingAssignee, UserID: a.UserID, UserName: a.UserName,
			SectorID: a.SectorID, SectorName: a.SectorName, Count: a.Resolved,
		})
	}
	sort.SliceStable(ring.Slices, func(i, j int) bool {
		left, right := ring.Slices[i], ring.Slices[j]
		if left.Count != right.Count {
			return left.Count > right.Count
		}
		if name := strings.Compare(strings.ToLower(left.UserName), strings.ToLower(right.UserName)); name != 0 {
			return name < 0
		}
		if left.SectorName != right.SectorName {
			return left.SectorName < right.SectorName
		}
		return left.UserID < right.UserID
	})

	var others int64
	if len(ring.Slices) > dashboardRingSize {
		for _, slice := range ring.Slices[dashboardRingSize:] {
			others += slice.Count
		}
		ring.Slices = ring.Slices[:dashboardRingSize]
	}
	if others > 0 {
		ring.Slices = append(ring.Slices, DashboardRingSlice{Kind: DashboardRingOthers, Count: others})
	}
	if unfinished > 0 {
		ring.Slices = append(ring.Slices, DashboardRingSlice{Kind: DashboardRingUnfinished, Count: unfinished})
	}
	for _, slice := range ring.Slices {
		ring.Total += slice.Count
	}
	dashboardPercents(ring.Slices, ring.Total)
	return ring
}

func dashboardPercents(slices []DashboardRingSlice, total int64) {
	if total <= 0 {
		return
	}
	type remainder struct {
		index int
		rest  int64
	}
	remainders := make([]remainder, len(slices))
	var assigned int64
	for i := range slices {
		slices[i].Percent = int(slices[i].Count * 100 / total)
		assigned += int64(slices[i].Percent)
		remainders[i] = remainder{index: i, rest: slices[i].Count * 100 % total}
	}
	sort.SliceStable(remainders, func(i, j int) bool {
		if remainders[i].rest != remainders[j].rest {
			return remainders[i].rest > remainders[j].rest
		}
		return slices[remainders[i].index].Count > slices[remainders[j].index].Count
	})
	for i := 0; i < int(100-assigned) && i < len(remainders); i++ {
		slices[remainders[i].index].Percent++
	}
}
