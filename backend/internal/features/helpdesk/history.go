package helpdesk

import (
	"context"
	"fmt"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/gcaspp-labs/xet/backend/internal/core/auth"
	"github.com/gcaspp-labs/xet/backend/internal/db"
	"github.com/gcaspp-labs/xet/backend/internal/platform/paging"
)

type HistoryEntry struct {
	db.ListContactTicketsRow
	Match *HistoryMatch
}

type HistoryMatch struct {
	Field   string
	Excerpt string
}

const (
	historyExcerptLimit = 120
	historyExcerptLead  = 30
)

func historySector(actor auth.User) *int64 {
	if actor.Role == db.UserRoleAdmin {
		return nil
	}
	return actor.SectorID
}

var HistorySortColumns = []string{"protocol", "arrived", "contact", "sector", "assignee", "status"}

func historyDirection(page paging.Request) string {
	if page.Descending {
		return "desc"
	}
	return "asc"
}

func historySearch(search string) *string {
	term := strings.TrimSpace(search)
	if utf8.RuneCountInString(term) < 2 {
		return nil
	}
	return &term
}

var historyFolded = map[rune]string{
	'á': "a", 'à': "a", 'â': "a", 'ã': "a", 'ä': "a", 'å': "a", 'ā': "a", 'ă': "a", 'ą': "a",
	'ç': "c", 'ć': "c", 'ĉ': "c", 'ċ': "c", 'č': "c",
	'ď': "d", 'đ': "d",
	'é': "e", 'è': "e", 'ê': "e", 'ë': "e", 'ē': "e", 'ĕ': "e", 'ė': "e", 'ę': "e", 'ě': "e",
	'ğ': "g", 'ĝ': "g", 'ġ': "g", 'ģ': "g",
	'ĥ': "h", 'ħ': "h",
	'í': "i", 'ì': "i", 'î': "i", 'ï': "i", 'ī': "i", 'ĭ': "i", 'į': "i", 'ı': "i",
	'ĵ': "j", 'ķ': "k",
	'ĺ': "l", 'ļ': "l", 'ľ': "l", 'ł': "l",
	'ñ': "n", 'ń': "n", 'ņ': "n", 'ň': "n",
	'ó': "o", 'ò': "o", 'ô': "o", 'õ': "o", 'ö': "o", 'ø': "o", 'ō': "o", 'ŏ': "o", 'ő': "o",
	'ŕ': "r", 'ŗ': "r", 'ř': "r",
	'ś': "s", 'ŝ': "s", 'ş': "s", 'š': "s",
	'ţ': "t", 'ť': "t", 'ŧ': "t",
	'ú': "u", 'ù': "u", 'û': "u", 'ü': "u", 'ū': "u", 'ŭ': "u", 'ů': "u", 'ű': "u", 'ų': "u",
	'ŵ': "w", 'ý': "y", 'ÿ': "y", 'ŷ': "y",
	'ź': "z", 'ż': "z", 'ž': "z",
	'æ': "ae", 'œ': "oe", 'ß': "ss", '½': " 1/2", '¼': " 1/4", '¾': " 3/4", '©': "(c)", '®': "(r)", '…': "...",
	'¡': "!", '«': "<<", '»': ">>", '±': "+/-", '×': "*", '÷': "/", '¿': "?", '\u00ad': "-",
	'ð': "d", 'þ': "th", 'ĩ': "i", 'ĳ': "ij", 'ĸ': "q", 'ŀ': "l", 'ŉ': "'n", 'ŋ': "n", 'ũ': "u", 'ſ': "s",
}

func historyFold(r rune) string {
	r = unicode.ToLower(r)
	if folded, ok := historyFolded[r]; ok {
		return folded
	}
	return string(r)
}

func historyPosition(text, term string) int {
	folded := make([]rune, 0, len(text))
	origin := make([]int, 0, len(text))
	for i, r := range []rune(text) {
		for _, f := range historyFold(r) {
			folded = append(folded, f)
			origin = append(origin, i)
		}
	}
	wanted := make([]rune, 0, len(term))
	for _, r := range term {
		wanted = append(wanted, []rune(historyFold(r))...)
	}
	if len(wanted) == 0 || len(wanted) > len(folded) {
		return 0
	}
	for i := 0; i+len(wanted) <= len(folded); i++ {
		found := true
		for j, w := range wanted {
			if folded[i+j] != w {
				found = false
				break
			}
		}
		if found {
			return origin[i] + 1
		}
	}
	return 0
}

func historyExcerpt(text, term string) string {
	runes := []rune(text)
	if len(runes) <= historyExcerptLimit {
		return text
	}
	position := historyPosition(text, term)
	if position < 1 {
		position = 1
	}
	start := max(0, position-1-historyExcerptLead)
	size := historyExcerptLimit
	if start > 0 {
		size--
	}
	end := min(start+size, len(runes))
	if end < len(runes) {
		size--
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

func (s *Service) ContactHistory(ctx context.Context, actor auth.User, contactID int64, search string, resolvedOnly bool, excludeTicketID *int64, page paging.Request) ([]HistoryEntry, int64, paging.Request, error) {
	sector := historySector(actor)
	term := historySearch(search)
	total, err := s.q.CountContactTickets(ctx, db.CountContactTicketsParams{ContactID: contactID, SectorID: sector, Search: term, ResolvedOnly: resolvedOnly, ExcludeTicketID: excludeTicketID})
	if err != nil {
		return nil, 0, page, fmt.Errorf("count contact tickets: %w", err)
	}
	page = page.Clamp(total)
	rows, err := s.q.ListContactTickets(ctx, db.ListContactTicketsParams{ContactID: contactID, SectorID: sector, Search: term, ResolvedOnly: resolvedOnly, ExcludeTicketID: excludeTicketID, Sort: page.Sort, Direction: historyDirection(page), PageOffset: page.Offset()})
	if err != nil {
		return nil, 0, page, fmt.Errorf("list contact tickets: %w", err)
	}
	out := make([]HistoryEntry, len(rows))
	for i, r := range rows {
		out[i] = HistoryEntry{ListContactTicketsRow: r}
		if r.MatchField != "" {
			out[i].Match = &HistoryMatch{Field: r.MatchField, Excerpt: historyExcerpt(r.MatchText, *term)}
		}
	}
	return out, total, page, nil
}

func (s *Service) OrganizationHistory(ctx context.Context, actor auth.User, organizationID int64, resolvedOnly bool, excludeTicketID *int64, page paging.Request) ([]HistoryEntry, int64, paging.Request, error) {
	sector := historySector(actor)
	total, err := s.q.CountOrganizationTickets(ctx, db.CountOrganizationTicketsParams{OrganizationID: &organizationID, SectorID: sector, ResolvedOnly: resolvedOnly, ExcludeTicketID: excludeTicketID})
	if err != nil {
		return nil, 0, page, fmt.Errorf("count organization tickets: %w", err)
	}
	page = page.Clamp(total)
	rows, err := s.q.ListOrganizationTickets(ctx, db.ListOrganizationTicketsParams{OrganizationID: &organizationID, SectorID: sector, ResolvedOnly: resolvedOnly, ExcludeTicketID: excludeTicketID, Sort: page.Sort, Direction: historyDirection(page), PageOffset: page.Offset()})
	if err != nil {
		return nil, 0, page, fmt.Errorf("list organization tickets: %w", err)
	}
	out := make([]HistoryEntry, len(rows))
	for i, r := range rows {
		out[i] = HistoryEntry{ListContactTicketsRow: db.ListContactTicketsRow(r)}
	}
	return out, total, page, nil
}
