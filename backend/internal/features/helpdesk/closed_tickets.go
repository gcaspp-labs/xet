package helpdesk

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/platform/paging"
)

var ClosedTicketSortColumns = []string{"protocol", "date", "contact", "organization", "sector", "assignee", "subject", "classification", "situation"}

var ClosedTicketPageSizes = []int{10, 20, 50, 100}

type ClosedTicketsFilter struct {
	Search                  string
	Protocol, Contact       string
	ClosedFrom, ClosedUntil *time.Time
	SectorIDs               []int64
	AssigneeIDs             []int64
	OrganizationIDs         []int64
	ModuleNames             []string
	Subjects                []string
	ClassificationIDs       []int64
	Unclassified            bool
	Situations              []db.ClosureType
	LegacyStatus            []LegacyLaunchState
}

var phoneSearch = regexp.MustCompile(`^[\d\s()+.-]+$`)

// unclassifiedClassificationID filters tickets without a classification; real IDs are always positive.
const unclassifiedClassificationID int64 = 0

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
	CanRetry     bool
}

func closedTicketLegacyLaunch(row db.ListClosedTicketsPageRow, actor auth.User) *ClosedTicketLegacyLaunch {
	launch := &ClosedTicketLegacyLaunch{State: LegacyLaunchState(row.LegacyState)}
	launch.CanRetry = launch.State == LegacyLaunchStateFailed && legacyLaunchRetryAllowed(actor, row.ClosedByID)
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

func legacyLaunchRetryAllowed(actor auth.User, closedByID *int64) bool {
	if actor.HasRole(db.UserRoleSupervisor, db.UserRoleAdmin) {
		return true
	}
	return closedByID != nil && *closedByID == actor.ID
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
	sectorIDs, err := s.closedTicketsSectors(ctx, actor, filter.SectorIDs)
	if err != nil {
		return nil, 0, page, err
	}
	modules := filter.ModuleNames
	if len(modules) > 0 && len(sectorIDs) == 0 {
		return nil, 0, page, ErrInvalidDashboardFilter
	}
	assignees, err := s.closedTicketsAssignees(ctx, sectorIDs, filter.AssigneeIDs)
	if err != nil {
		return nil, 0, page, err
	}
	organizations, err := s.closedTicketsOrganizations(ctx, filter.OrganizationIDs)
	if err != nil {
		return nil, 0, page, err
	}
	classifications, err := s.closedTicketClassifications(ctx, actor, filter.ClassificationIDs, filter.Unclassified)
	if err != nil {
		return nil, 0, page, err
	}
	subjects := filter.Subjects
	search := nonEmpty(filter.Search)
	content := closedTicketsContent(search)
	seesAll, legacySectorID := legacyLaunchVisibility(actor)
	var digits *string
	if search != nil {
		digits = searchDigits(*search)
	}
	total, err := s.q.CountClosedTicketsPage(ctx, db.CountClosedTicketsPageParams{
		SectorIds: sectorIDs, AssigneeIds: assignees, OrganizationIds: organizations,
		ModuleNames: modules, Subjects: subjects, Situations: closureTypeValues(filter.Situations),
		ClassificationIds: classifications,
		Protocol:          nonEmpty(filter.Protocol), Contact: nonEmpty(filter.Contact),
		ClosedFrom: filter.ClosedFrom, ClosedUntil: filter.ClosedUntil,
		Search: search, SearchDigits: digits, ContentPattern: content,
		LegacyStatus: legacyStatusValues(filter.LegacyStatus), LegacySeesAll: seesAll, LegacySectorID: legacySectorID,
		LegacyActorID: actor.ID,
	})
	if err != nil {
		return nil, 0, page, fmt.Errorf("count closed tickets: %w", err)
	}
	page = page.Clamp(total)
	rows, err := s.q.ListClosedTicketsPage(ctx, db.ListClosedTicketsPageParams{
		SectorIds: sectorIDs, AssigneeIds: assignees, OrganizationIds: organizations,
		ModuleNames: modules, Subjects: subjects, Situations: closureTypeValues(filter.Situations),
		ClassificationIds: classifications,
		Protocol:          nonEmpty(filter.Protocol), Contact: nonEmpty(filter.Contact),
		ClosedFrom: filter.ClosedFrom, ClosedUntil: filter.ClosedUntil,
		Search: search, SearchDigits: digits, ContentPattern: content,
		LegacyStatus: legacyStatusValues(filter.LegacyStatus), LegacySeesAll: seesAll, LegacySectorID: legacySectorID,
		LegacyActorID: actor.ID,
		Sort:          page.Sort, Direction: historyDirection(page), PageOffset: page.Offset(), PageSize: int32(page.Size()),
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
		if r.LegacyVisible {
			out[i].LegacyLaunch = closedTicketLegacyLaunch(r, actor)
		}
	}
	return out, total, page, nil
}

func (s *Service) closedTicketsSectors(ctx context.Context, actor auth.User, sectors []int64) ([]int64, error) {
	if !actor.HasRole(db.UserRoleAdmin) {
		for _, id := range sectors {
			if !actor.CanAccessSector(id) {
				return nil, ErrForbidden
			}
		}
		if actor.SectorID == nil {
			return nil, ErrForbidden
		}
		return []int64{*actor.SectorID}, nil
	}
	for _, id := range sectors {
		if _, err := s.q.GetSector(ctx, id); errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrInvalidDashboardFilter
		} else if err != nil {
			return nil, fmt.Errorf("get sector: %w", err)
		}
	}
	return sectors, nil
}

func (s *Service) closedTicketsAssignees(ctx context.Context, sectorIDs, assignees []int64) ([]int64, error) {
	if len(assignees) == 0 {
		return nil, nil
	}
	if len(sectorIDs) == 0 {
		return nil, ErrInvalidDashboardFilter
	}
	allowed := map[int64]bool{}
	for _, sectorID := range sectorIDs {
		rows, err := s.q.ListDashboardAssignees(ctx, sectorID)
		if err != nil {
			return nil, fmt.Errorf("list dashboard assignees: %w", err)
		}
		for _, row := range rows {
			allowed[row.ID] = true
		}
	}
	for _, id := range assignees {
		if !allowed[id] {
			return nil, ErrInvalidDashboardFilter
		}
	}
	return assignees, nil
}

func (s *Service) closedTicketsOrganizations(ctx context.Context, organizations []int64) ([]int64, error) {
	for _, id := range organizations {
		if _, err := s.q.GetOrganization(ctx, id); errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrInvalidDashboardFilter
		} else if err != nil {
			return nil, fmt.Errorf("get organization: %w", err)
		}
	}
	return organizations, nil
}

func (s *Service) closedTicketClassifications(ctx context.Context, actor auth.User, classificationIDs []int64, unclassified bool) ([]int64, error) {
	if len(classificationIDs) == 0 && !unclassified {
		return nil, nil
	}
	if len(classificationIDs) > 0 {
		var sectorID *int64
		if !actor.HasRole(db.UserRoleAdmin) {
			if actor.SectorID == nil {
				return nil, ErrForbidden
			}
			sectorID = actor.SectorID
		}
		rows, err := s.q.ListClosedTicketClassifications(ctx, sectorID)
		if err != nil {
			return nil, fmt.Errorf("list closed ticket classifications: %w", err)
		}
		allowed := make(map[int64]bool, len(rows))
		for _, row := range rows {
			allowed[row.ID] = true
		}
		for _, id := range classificationIDs {
			if !allowed[id] {
				return nil, ErrInvalidDashboardFilter
			}
		}
	}
	out := slices.Clone(classificationIDs)
	if unclassified {
		out = append(out, unclassifiedClassificationID)
	}
	return out, nil
}

func closureTypeValues(situations []db.ClosureType) []string {
	if len(situations) == 0 {
		return nil
	}
	out := make([]string, len(situations))
	for i, situation := range situations {
		out[i] = string(situation)
	}
	return out
}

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

func (s *Service) ClosedTicketClassifications(ctx context.Context, actor auth.User, sectorID *int64) ([]db.ListClosedTicketClassificationsRow, error) {
	scope, err := s.CheckDashboardFilter(ctx, actor, DashboardFilter{SectorID: sectorID})
	if err != nil {
		return nil, err
	}
	rows, err := s.q.ListClosedTicketClassifications(ctx, scope.SectorID)
	if err != nil {
		return nil, fmt.Errorf("list closed ticket classifications: %w", err)
	}
	return rows, nil
}
