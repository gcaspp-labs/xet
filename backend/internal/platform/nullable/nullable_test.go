package nullable_test

import (
	"errors"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/platform/nullable"
)

// Trimmed is the shared rule of the optional legacy texts: empty is absent,
// spaces at the ends are dropped, and only whitespace is refused.
func TestTrimmed(t *testing.T) {
	t.Parallel()
	blank := errors.New("blank")

	value, err := nullable.Trimmed("  GED  ", blank)
	if err != nil || value == nil || *value != "GED" {
		t.Fatalf("Trimmed(\"  GED  \") = %v, %v; want GED", value, err)
	}
	if value, err := nullable.Trimmed("", blank); value != nil || err != nil {
		t.Fatalf("Trimmed(\"\") = %v, %v; want nil, nil", value, err)
	}
	if _, err := nullable.Trimmed("   ", blank); !errors.Is(err, blank) {
		t.Fatalf("Trimmed(\"   \") error = %v; want the caller's blank error", err)
	}
}
