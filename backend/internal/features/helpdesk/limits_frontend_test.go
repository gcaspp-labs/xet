package helpdesk_test

import (
	"os"
	"regexp"
	"strconv"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
)

// The limit of the resolution and the solution is written in two languages: it
// is helpdesk.MaxTextLength in the backend and MAX_TEXT_LENGTH in
// frontend/src/lib/limits.ts, which is generated from it by
// backend/cmd/frontendlimits. Rewrite the file from backend/ with:
//
//	go generate ./internal/features/helpdesk
const frontendLimitsPath = "../../../../frontend/src/lib/limits.ts"

var frontendLimitsConstant = regexp.MustCompile(`(?m)^export const MAX_TEXT_LENGTH = (\d+)$`)

// The constant of the frontend cannot diverge from the one of the backend: the
// backend is the one that refuses, so it is the source and the frontend file is
// generated from it. Runs with the backend suite, no database.
func TestFrontendLimitsFollowTheBackend(t *testing.T) {
	raw, err := os.ReadFile(frontendLimitsPath)
	if err != nil {
		t.Fatal(err)
	}
	match := frontendLimitsConstant.FindSubmatch(raw)
	if match == nil {
		t.Fatalf("%s has no MAX_TEXT_LENGTH constant: from backend/, run\n"+
			"  go generate ./internal/features/helpdesk\n"+
			"and commit the result", frontendLimitsPath)
	}
	got, err := strconv.Atoi(string(match[1]))
	if err != nil {
		t.Fatal(err)
	}
	if got != helpdesk.MaxTextLength {
		t.Fatalf("%s has MAX_TEXT_LENGTH = %d, helpdesk.MaxTextLength is %d: from backend/, run\n"+
			"  go generate ./internal/features/helpdesk\n"+
			"and commit the result", frontendLimitsPath, got, helpdesk.MaxTextLength)
	}
}
