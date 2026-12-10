package helpdesk

import (
	"context"
	"fmt"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/platform/paging"
)

var ClosedTicketSortColumns = []string{"protocol", "date", "contact", "organization", "sector", "assignee", "subject", "situation"}

type ClosedTicketsFilter struct {
	Search                  string
	ClosedFrom, ClosedUntil *time.Time
	SectorID                *int64
	AssigneeID              *int64
	Channel                 *db.TicketChannel
	Module                  string
	Subject                 string
	LegacyStatus            []LegacyLaunchState
}

var phoneSearch = regexp.MustCompile(`^[\d\s()+.-]+$`)

const closedTicketsContentMin = 3

type ClosedTicketEntry struct {
	db.ListClosedTicketsPageRow
	Match        *HistoryMatch
	LegacyLaunch *ClosedTicketLegacyLaunch
}

type LegacyLaunchState string

const (
	LegacyLaunchStateNotSent       LegacyLaunchState = "notSent"
	LegacyLaunchStateQueued        LegacyLaunchState = "queued"
	LegacyLaunchStateSending       LegacyLaunchState = "sending"
	LegacyLaunchStateLaunched      LegacyLaunchState = "launched"
	LegacyLaunchStateManual        LegacyLaunchState = "manual"
	LegacyLaunchStateFailed        LegacyLaunchState = "failed"
	LegacyLaunchStateNotApplicable LegacyLaunchState = "notApplicable"
)

type ClosedTicketLegacyLaunch struct {
	State        LegacyLaunchState
	LegacyNumber *string
	LaunchedAt   *time.Time
	ErrorReason  *string
	MarkedByID   *int64
	MarkedByName *string
	MarkedAt     *time.Time
}

func closedTicketLegacyLaunch(row db.ListClosedTicketsPageRow) *ClosedTicketLegacyLaunch {
	launch := &ClosedTicketLegacyLaunch{State: LegacyLaunchState(row.LegacyState)}
	switch launch.State {
	case LegacyLaunchStateLaunched:
		launch.LegacyNumber, launch.LaunchedAt = row.LegacyNumber, row.LegacyLaunchedAt
	case LegacyLaunchStateManual:
		launch.LegacyNumber, launch.MarkedByID = row.LegacyNumber, row.LegacyMarkedByID
		launch.MarkedByName, launch.MarkedAt = row.LegacyMarkedByName, row.LegacyMarkedAt
	case LegacyLaunchStateFailed:
		launch.ErrorReason = row.LegacyErrorReason
	}
	return launch
}

func closedTicketsContent(search *string) *string {
	if search == nil || utf8.RuneCountInString(*search) < closedTicketsContentMin {
		return nil
	}
	pattern := searchPattern(*search)
	return &pattern
}

func nonEmpty(text string) *string {
	if text = strings.TrimSpace(text); text != "" {
		return &text
	}
	return nil
}

func searchDigits(search string) *string {
	if !phoneSearch.MatchString(search) {
		return nil
	}
	var digits strings.Builder
	for _, r := range search {
		if r >= '0' && r <= '9' {
			digits.WriteRune(r)
		}
	}
	return nonEmpty(digits.String())
}

func (s *Service) ClosedTickets(ctx context.Context, actor auth.User, filter ClosedTicketsFilter, page paging.Request) ([]ClosedTicketEntry, int64, paging.Request, error) {
	scope, err := s.CheckDashboardFilter(ctx, actor, DashboardFilter{SectorID: filter.SectorID, AssigneeID: filter.AssigneeID})
	if err != nil {
		return nil, 0, page, err
	}
	module := nonEmpty(filter.Module)
	if module != nil && scope.SectorID == nil {
		return nil, 0, page, ErrInvalidDashboardFilter
	}
	search := nonEmpty(filter.Search)
	content := closedTicketsContent(search)
	seesAll, legacySectorID := legacyLaunchVisibility(actor)
	var digits *string
	if search != nil {
		digits = searchDigits(*search)
	}
	total, err := s.q.CountClosedTicketsPage(ctx, db.CountClosedTicketsPageParams{
		SectorID: scope.SectorID, AssigneeID: scope.AssigneeID, Channel: dashboardChannel(filter.Channel), Module: module,
		ClosedFrom: filter.ClosedFrom, ClosedUntil: filter.ClosedUntil,
		Subject: nonEmpty(filter.Subject), Search: search, SearchDigits: digits, ContentPattern: content,
		LegacyStatus: legacyStatusValues(filter.LegacyStatus), LegacySeesAll: seesAll, LegacySectorID: legacySectorID,
		LegacyActorID: actor.ID,
	})
	if err != nil {
		return nil, 0, page, fmt.Errorf("count closed tickets: %w", err)
	}
	page = page.Clamp(total)
	rows, err := s.q.ListClosedTicketsPage(ctx, db.ListClosedTicketsPageParams{
		SectorID: scope.SectorID, AssigneeID: scope.AssigneeID, Channel: dashboardChannel(filter.Channel), Module: module,
		ClosedFrom: filter.ClosedFrom, ClosedUntil: filter.ClosedUntil,
		Subject: nonEmpty(filter.Subject), Search: search, SearchDigits: digits, ContentPattern: content,
		LegacyStatus: legacyStatusValues(filter.LegacyStatus), LegacySeesAll: seesAll, LegacySectorID: legacySectorID,
		LegacyActorID: actor.ID,
		Sort:          page.Sort, Direction: historyDirection(page), PageOffset: page.Offset(),
	})
	if err != nil {
		return nil, 0, page, fmt.Errorf("list closed tickets: %w", err)
	}
	out := make([]ClosedTicketEntry, len(rows))
	for i, r := range rows {
		out[i] = ClosedTicketEntry{ListClosedTicketsPageRow: r}
		if r.MatchField != "" {
			out[i].Match = &HistoryMatch{Field: r.MatchField, Excerpt: historyExcerpt(r.MatchText, *search)}
		}
		if seesLegacyLaunch(actor, r) {
			out[i].LegacyLaunch = closedTicketLegacyLaunch(r)
		}
	}
	return out, total, page, nil
}

// legacyLaunchVisibility describes, for the query, the tickets whose legacy
// status the actor may see: the administrator sees every ticket, the
// supervisor the tickets of his sector, and the attendant only the ones he
// closed (handled by the actor id in the query).
func legacyLaunchVisibility(actor auth.User) (seesAll bool, sectorID *int64) {
	if actor.HasRole(db.UserRoleAdmin) {
		return true, nil
	}
	if actor.HasRole(db.UserRoleSupervisor) {
		return false, actor.SectorID
	}
	return false, nil
}

func legacyStatusValues(states []LegacyLaunchState) []string {
	if len(states) == 0 {
		return nil
	}
	out := make([]string, len(states))
	for i, state := range states {
		out[i] = string(state)
	}
	return out
}

// seesLegacyLaunch is the server-side permission of the legacy launch column:
// the supervisor of the ticket's sector and the administrator see every ticket
// they reach, and the attendant only the tickets he closed.
func seesLegacyLaunch(actor auth.User, row db.ListClosedTicketsPageRow) bool {
	if actor.HasRole(db.UserRoleSupervisor, db.UserRoleAdmin) {
		return actor.CanAccessSector(row.SectorID)
	}
	return row.ClosedByID != nil && *row.ClosedByID == actor.ID
}

type ClosedTicketOptions struct {
	Assignees []db.ListDashboardAssigneesRow
	Modules   []db.Module
}

func (s *Service) ClosedTicketFilterOptions(ctx context.Context, actor auth.User, sectorID *int64) (ClosedTicketOptions, error) {
	scope, err := s.CheckDashboardFilter(ctx, actor, DashboardFilter{SectorID: sectorID})
	if err != nil || scope.SectorID == nil {
		return ClosedTicketOptions{}, err
	}
	assignees, err := s.q.ListDashboardAssignees(ctx, *scope.SectorID)
	if err != nil {
		return ClosedTicketOptions{}, fmt.Errorf("list assignees: %w", err)
	}
	modules, err := s.q.ListModules(ctx, *scope.SectorID)
	if err != nil {
		return ClosedTicketOptions{}, fmt.Errorf("list modules: %w", err)
	}
	return ClosedTicketOptions{Assignees: assignees, Modules: modules}, nil
}

func (s *Service) ClosedTicketSubjects(ctx context.Context, actor auth.User, sectorID *int64, search string) ([]string, error) {
	scope, err := s.CheckDashboardFilter(ctx, actor, DashboardFilter{SectorID: sectorID})
	if err != nil {
		return nil, err
	}
	subjects, err := s.q.ListClosedTicketSubjects(ctx, db.ListClosedTicketSubjectsParams{SectorID: scope.SectorID, Search: nonEmpty(search)})
	if err != nil {
		return nil, fmt.Errorf("list closed ticket subjects: %w", err)
	}
	return subjects, nil
}
