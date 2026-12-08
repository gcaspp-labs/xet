package helpdesk

import (
	"sort"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/testdb"
)

func TestHistoryFoldMatchesUnaccent(t *testing.T) {
	pool := testdb.New(t)
	ctx := t.Context()

	runes := historyFoldRunes()
	for _, r := range runes {
		var folded string
		err := pool.QueryRow(ctx, `select lower(unaccent($1))`, string(r)).Scan(&folded)
		if err != nil {
			t.Fatalf("unaccent %U (%q): %v", r, string(r), err)
		}
		if got := historyFold(r); got != folded {
			t.Errorf("%U (%q): historyFold = %q, lower(unaccent()) = %q", r, string(r), got, folded)
		}
	}
}

func historyFoldRunes() []rune {
	seen := make(map[rune]bool, len(historyFolded)+256)
	for r := range historyFolded {
		seen[r] = true
	}
	for r := rune(0x0080); r <= 0x00FF; r++ {
		seen[r] = true
	}
	for r := rune(0x0100); r <= 0x017F; r++ {
		seen[r] = true
	}
	runes := make([]rune, 0, len(seen))
	for r := range seen {
		runes = append(runes, r)
	}
	sort.Slice(runes, func(i, j int) bool { return runes[i] < runes[j] })
	return runes
}
