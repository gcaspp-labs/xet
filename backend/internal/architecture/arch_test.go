package architecture_test

import (
	"fmt"
	"go/parser"
	"go/token"
	"io/fs"
	"os"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"testing"
)

func TestImportRules(t *testing.T) {
	module, root := moduleInfo(t)

	for _, file := range goFiles(t, root) {
		rel := filepath.ToSlash(strings.TrimPrefix(file, root+string(filepath.Separator)))
		layer, feature := classify(rel)
		if layer == "" {
			continue
		}
		for _, imp := range internalImports(t, module, file) {
			if problem := brokenRule(module, layer, feature, imp); problem != "" {
				t.Errorf("%s: %s", rel, problem)
			}
		}
	}
}

func moduleInfo(t *testing.T) (module, root string) {
	t.Helper()

	_, file, _, ok := runtime.Caller(0)
	if !ok {
		t.Fatal("não consegui localizar o arquivo do teste")
	}
	root = filepath.Clean(filepath.Join(filepath.Dir(file), "..", ".."))

	data, err := os.ReadFile(filepath.Join(root, "go.mod"))
	if err != nil {
		t.Fatalf("ler go.mod: %v", err)
	}
	for _, line := range strings.Split(string(data), "\n") {
		if rest, ok := strings.CutPrefix(line, "module "); ok {
			return strings.TrimSpace(rest), root
		}
	}
	t.Fatal("go.mod sem a linha module")
	return "", ""
}

func goFiles(t *testing.T, root string) []string {
	t.Helper()

	var files []string
	err := filepath.WalkDir(root, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if d.IsDir() {
			name := d.Name()
			if path != root && (name == "vendor" || name == "testdata" ||
				strings.HasPrefix(name, ".") || strings.HasPrefix(name, "_")) {
				return fs.SkipDir
			}
			return nil
		}
		if strings.HasSuffix(path, ".go") {
			files = append(files, path)
		}
		return nil
	})
	if err != nil {
		t.Fatalf("listar os arquivos .go: %v", err)
	}
	return files
}

func internalImports(t *testing.T, module, file string) []string {
	t.Helper()

	parsed, err := parser.ParseFile(token.NewFileSet(), file, nil, parser.ImportsOnly)
	if err != nil {
		t.Fatalf("ler os imports de %s: %v", file, err)
	}
	var imports []string
	for _, spec := range parsed.Imports {
		path, err := strconv.Unquote(spec.Path.Value)
		if err != nil {
			t.Fatalf("ler o import %s em %s: %v", spec.Path.Value, file, err)
		}
		if strings.HasPrefix(path, module+"/") {
			imports = append(imports, path)
		}
	}
	return imports
}

func classify(rel string) (layer, feature string) {
	parts := strings.Split(rel, "/")
	if len(parts) < 3 || parts[0] != "internal" {
		return "", ""
	}
	switch parts[1] {
	case "platform", "core":
		return parts[1], ""
	case "features":
		if len(parts) < 4 {
			return "", ""
		}
		return "features", parts[2]
	}
	return "", ""
}

func brokenRule(module, layer, feature, imp string) string {
	rest, ok := strings.CutPrefix(imp, module+"/internal/")
	if !ok {
		return ""
	}
	if within(rest, "server") {
		if layer == "features" {
			return fmt.Sprintf("a feature %s não importa o server: importa %q", feature, imp)
		}
		return fmt.Sprintf("%s não importa o server: importa %q", layer, imp)
	}
	switch layer {
	case "platform":
		if within(rest, "core") || within(rest, "features") {
			return fmt.Sprintf("platform não importa core nem features: importa %q", imp)
		}
	case "core":
		if within(rest, "features") {
			return fmt.Sprintf("core não importa features: importa %q", imp)
		}
	case "features":
		if other := importedFeature(rest); other != "" && other != feature {
			return fmt.Sprintf("a feature %s não importa outra feature: importa %q", feature, imp)
		}
	}
	return ""
}

func within(rest, layer string) bool {
	return rest == layer || strings.HasPrefix(rest, layer+"/")
}

func importedFeature(rest string) string {
	if !within(rest, "features") {
		return ""
	}
	rest = strings.TrimPrefix(rest, "features/")
	return strings.SplitN(rest, "/", 2)[0]
}
