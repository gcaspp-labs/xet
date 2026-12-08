// Command frontendlimits writes frontend/src/lib/limits.ts from
// helpdesk.MaxTextLength, the single source of the limit of a resolution and a
// solution. Run it from backend/ with `go generate ./internal/features/helpdesk`
// or `make generate-frontend-limits`; `make check-generated` runs it and fails
// when the committed file changes.
package main

import (
	"flag"
	"fmt"
	"os"
	"path/filepath"
	"strconv"

	"github.com/gcaspp-labs/xet/backend/internal/features/helpdesk"
)

func main() {
	out := flag.String("out", "", "file to write (default: frontend/src/lib/limits.ts under the repository root)")
	flag.Parse()
	if err := run(*out); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run(out string) error {
	path := out
	if path == "" {
		root, err := repoRoot()
		if err != nil {
			return err
		}
		path = filepath.Join(root, "frontend", "src", "lib", "limits.ts")
	}
	if err := os.WriteFile(path, []byte(fileContent(helpdesk.MaxTextLength)), 0o644); err != nil {
		return fmt.Errorf("write %s: %w", path, err)
	}
	return nil
}

// fileContent is the whole content of limits.ts: the header that says where the
// value comes from and the constant with the limit of the backend.
func fileContent(maxTextLength int) string {
	return "// Gerado a partir de helpdesk.MaxTextLength, em backend/internal/features/helpdesk/limits.go:\n" +
		"// não edite à mão. Para mudar o limite, mude a constante de lá e rode, de backend/:\n" +
		"//\n" +
		"//   go generate ./internal/features/helpdesk\n" +
		"//\n" +
		"// O teste TestFrontendLimitsFollowTheBackend e o job Código gerado do CI falham\n" +
		"// quando este arquivo diverge da constante.\n" +
		"export const MAX_TEXT_LENGTH = " + strconv.Itoa(maxTextLength) + "\n"
}

// repoRoot walks up from the working directory to the folder that has the
// frontend, so the command works from backend/ and from the generated package.
func repoRoot() (string, error) {
	dir, err := os.Getwd()
	if err != nil {
		return "", fmt.Errorf("working directory: %w", err)
	}
	for {
		if _, err := os.Stat(filepath.Join(dir, "frontend", "src", "lib")); err == nil {
			return dir, nil
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			return "", fmt.Errorf("frontend/src/lib not found above the working directory")
		}
		dir = parent
	}
}
