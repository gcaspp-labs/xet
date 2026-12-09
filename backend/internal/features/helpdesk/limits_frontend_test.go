package helpdesk_test

import (
	"os"
	"regexp"
	"strconv"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
)

const frontendLimitsPath = "../../../../frontend/src/lib/limits.ts"

var frontendLimitsConstant = regexp.MustCompile(`(?m)^export const MAX_TEXT_LENGTH = (\d+)$`)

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
