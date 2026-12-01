package helpdesk

import (
	"context"
	"fmt"
	"strings"
	"unicode/utf8"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/platform/paging"
)

// HistoryEntry is a ticket in the history of a contact or an organization.
type HistoryEntry struct {
	db.ListContactTicketsRow
	// Match tells where the search term appeared, when the history was asked
	// with one; it is nil without a search.
	Match *HistoryMatch
}

// HistoryMatch is where the search term was found in a ticket of the history:
// the field (message, subject or resolution) and a short excerpt of the text
// with the term.
type HistoryMatch struct {
	Field   string
	Excerpt string
}

const (
	// historyExcerptLimit is the most characters an excerpt carries.
	historyExcerptLimit = 120
	// historyExcerptLead is how many characters come before the term, when
	// there is text before it.
	historyExcerptLead = 30
)

// historySector limits a history to the sector of the user; nil for an
// admin, who sees every sector.
func historySector(actor auth.User) *int64 {
	if actor.Role == db.UserRoleAdmin {
		return nil
	}
	return actor.SectorID
}

// HistorySortColumns are the columns shown in the history table.
var HistorySortColumns = []string{"protocol", "arrived", "contact", "sector", "assignee", "status"}

func historyDirection(page paging.Request) string {
	if page.Descending {
		return "desc"
	}
	return "asc"
}

// historySearch is the term of a text search, or nil when there is no search:
// fewer than two characters after trimming the spaces is no search at all.
func historySearch(search string) *string {
	term := strings.TrimSpace(search)
	if utf8.RuneCountInString(term) < 2 {
		return nil
	}
	return &term
}

// historyExcerpt returns the piece of the text around the term, at most
// historyExcerptLimit characters, with an ellipsis where the text was cut.
// The position is the first character of the term, counted from one, in the
// text without accents, which keeps the same length for the letters of the
// Portuguese alphabet.
func historyExcerpt(text string, position int) string {
	runes := []rune(text)
	if len(runes) <= historyExcerptLimit {
		return text
	}
	start := max(0, position-1-historyExcerptLead)
	size := historyExcerptLimit
	if start > 0 {
		size-- // room for the opening ellipsis
	}
	end := min(start+size, len(runes))
	if end < len(runes) {
		size-- // room for the closing ellipsis
		end = min(start+size, len(runes))
	}
	out := string(runes[start:end])
	if start > 0 {
		out = "…" + out
	}
	if end < len(runes) {
		out += "…"
	}
	return out
}

func (s *Service) ContactHistory(ctx context.Context, actor auth.User, contactID int64, search string, page paging.Request) ([]HistoryEntry, int64, paging.Request, error) {
	sector := historySector(actor)
	term := historySearch(search)
	total, err := s.q.CountContactTickets(ctx, db.CountContactTicketsParams{ContactID: contactID, SectorID: sector, Search: term})
	if err != nil {
		return nil, 0, page, fmt.Errorf("count contact tickets: %w", err)
	}
	page = page.Clamp(total)
	rows, err := s.q.ListContactTickets(ctx, db.ListContactTicketsParams{ContactID: contactID, SectorID: sector, Search: term, Sort: page.Sort, Direction: historyDirection(page), PageOffset: page.Offset()})
	if err != nil {
		return nil, 0, page, fmt.Errorf("list contact tickets: %w", err)
	}
	out := make([]HistoryEntry, len(rows))
	for i, r := range rows {
		out[i] = HistoryEntry{ListContactTicketsRow: r}
		if r.MatchField != "" {
			out[i].Match = &HistoryMatch{Field: r.MatchField, Excerpt: historyExcerpt(r.MatchText, int(r.MatchPosition))}
		}
	}
	return out, total, page, nil
}

func (s *Service) OrganizationHistory(ctx context.Context, actor auth.User, organizationID int64, page paging.Request) ([]HistoryEntry, int64, paging.Request, error) {
	sector := historySector(actor)
	total, err := s.q.CountOrganizationTickets(ctx, db.CountOrganizationTicketsParams{OrganizationID: &organizationID, SectorID: sector})
	if err != nil {
		return nil, 0, page, fmt.Errorf("count organization tickets: %w", err)
	}
	page = page.Clamp(total)
	rows, err := s.q.ListOrganizationTickets(ctx, db.ListOrganizationTicketsParams{OrganizationID: &organizationID, SectorID: sector, Sort: page.Sort, Direction: historyDirection(page), PageOffset: page.Offset()})
	if err != nil {
		return nil, 0, page, fmt.Errorf("list organization tickets: %w", err)
	}
	out := make([]HistoryEntry, len(rows))
	for i, r := range rows {
		out[i] = HistoryEntry{ListContactTicketsRow: db.ListContactTicketsRow{
			ID: r.ID, Protocol: r.Protocol, Status: r.Status, ClosureType: r.ClosureType, Channel: r.Channel,
			SectorName: r.SectorName, ArrivedAt: r.ArrivedAt, ClosedAt: r.ClosedAt, Subject: r.Subject,
			ContactName: r.ContactName, OrganizationName: r.OrganizationName, MunicipalityName: r.MunicipalityName,
			AssigneeName: r.AssigneeName,
		}}
	}
	return out, total, page, nil
}
