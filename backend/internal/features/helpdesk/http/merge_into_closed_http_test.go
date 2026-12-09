package helpdeskhttp

import "testing"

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
