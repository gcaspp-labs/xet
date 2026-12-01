package helpdesk

import (
	"strings"
	"testing"
	"unicode/utf8"
)

// O trecho mostra o texto em volta do termo, com até 120 caracteres e
// reticências onde foi cortado.
func TestHistoryExcerpt(t *testing.T) {
	t.Parallel()

	long := strings.Repeat("á", 60) + "termo" + strings.Repeat("b", 100)
	got := historyExcerpt(long, 61)
	if n := utf8.RuneCountInString(got); n > historyExcerptLimit {
		t.Errorf("%d caracteres: %q", n, got)
	}
	if !strings.Contains(got, "termo") {
		t.Errorf("sem o termo: %q", got)
	}
	if !strings.HasPrefix(got, "…") || !strings.HasSuffix(got, "…") {
		t.Errorf("sem as reticências dos dois lados: %q", got)
	}

	// Termo no começo: nada foi cortado antes dele.
	got = historyExcerpt("termo"+strings.Repeat("b", 200), 1)
	if strings.HasPrefix(got, "…") || !strings.HasSuffix(got, "…") || !strings.Contains(got, "termo") {
		t.Errorf("termo no começo: %q", got)
	}

	// Termo no fim: nada foi cortado depois dele.
	got = historyExcerpt(strings.Repeat("b", 200)+"termo", 201)
	if !strings.HasPrefix(got, "…") || strings.HasSuffix(got, "…") || !strings.Contains(got, "termo") {
		t.Errorf("termo no fim: %q", got)
	}

	// Texto que cabe inteiro volta como está, sem reticências.
	short := strings.Repeat("a", historyExcerptLimit)
	if got := historyExcerpt(short, 1); got != short {
		t.Errorf("texto curto mudou: %q", got)
	}
	for _, position := range []int{0, -1, 1} {
		if got := historyExcerpt("texto curto", position); got != "texto curto" {
			t.Errorf("posição %d: %q", position, got)
		}
	}
}

// Menos de dois caracteres, depois de aparar os espaços, não é busca.
func TestHistorySearchTerm(t *testing.T) {
	t.Parallel()
	for _, tc := range []struct {
		search string
		term   string // vazio: sem busca
	}{
		{"", ""},
		{"   ", ""},
		{"\t\n", ""},
		{"a", ""},
		{" á ", ""},
		{" no ", "no"},
		{"  nota fiscal  ", "nota fiscal"},
	} {
		got := historySearch(tc.search)
		switch {
		case tc.term == "" && got != nil:
			t.Errorf("%q: esperado sem busca, veio %q", tc.search, *got)
		case tc.term != "" && (got == nil || *got != tc.term):
			t.Errorf("%q: esperado %q, veio %v", tc.search, tc.term, got)
		}
	}
}
