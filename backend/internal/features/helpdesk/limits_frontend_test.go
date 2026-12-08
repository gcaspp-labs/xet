package helpdesk_test

import (
	"flag"
	"os"
	"path/filepath"
	"strconv"
	"testing"

	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
)

// The limit of the resolution and the solution is written in two languages: it
// is helpdesk.MaxTextLength in the backend and MAX_TEXT_LENGTH in
// frontend/src/lib/limits.ts, which is generated from it. Rewrite the file with:
//
//	go test ./internal/features/helpdesk -run TestFrontendLimitsFollowTheBackend -update-frontend-limits
var updateFrontendLimits = flag.Bool("update-frontend-limits", false, "rewrite frontend/src/lib/limits.ts from helpdesk.MaxTextLength")

const frontendLimitsPath = "../../../../frontend/src/lib/limits.ts"

// frontendLimitsFile is the whole content of frontend/src/lib/limits.ts: the
// header that says where the value comes from and the constant with the value
// of helpdesk.MaxTextLength.
func frontendLimitsFile() string {
	return "// Gerado a partir de helpdesk.MaxTextLength, em backend/internal/features/helpdesk/limits.go:\n" +
		"// não edite à mão. Para mudar o limite, mude a constante de lá e rode, de backend/:\n" +
		"//\n" +
		"//   go test ./internal/features/helpdesk -run TestFrontendLimitsFollowTheBackend -update-frontend-limits\n" +
		"//\n" +
		"// O mesmo teste falha quando este arquivo diverge da constante.\n" +
		"export const MAX_TEXT_LENGTH = " + strconv.Itoa(helpdesk.MaxTextLength) + "\n"
}

// The constant of the frontend cannot diverge from the one of the backend: the
// backend is the one that refuses, so it is the source and the frontend file is
// generated from it. Runs with the backend suite, no database.
func TestFrontendLimitsFollowTheBackend(t *testing.T) {
	want := frontendLimitsFile()
	if *updateFrontendLimits {
		if err := os.WriteFile(frontendLimitsPath, []byte(want), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	got, err := os.ReadFile(frontendLimitsPath)
	if err != nil {
		t.Fatal(err)
	}
	if string(got) != want {
		t.Fatalf("%s is out of date with helpdesk.MaxTextLength: from backend/, run\n"+
			"  go test ./internal/features/helpdesk -run TestFrontendLimitsFollowTheBackend -update-frontend-limits\n"+
			"and commit the result", filepath.Clean(frontendLimitsPath))
	}
}
