package helpdeskhttp

import "testing"

// TestWithThousandsSeparator covers the number of the refusal text (#685): the
// limit reads like the other texts of the app, with a dot every three digits,
// so the message follows the constant of the rule.
func TestWithThousandsSeparator(t *testing.T) {
	t.Parallel()

	for number, want := range map[int]string{
		0:       "0",
		999:     "999",
		1000:    "1.000",
		10000:   "10.000",
		1234567: "1.234.567",
	} {
		if got := withThousandsSeparator(number); got != want {
			t.Errorf("withThousandsSeparator(%d) = %q, want %q", number, got, want)
		}
	}
}
