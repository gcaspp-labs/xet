// Package architecture_test confere a regra de importação entre as camadas do
// backend (docs/architecture.md, "Monólito modular"): o platform não importa o
// core nem as features, o core não importa as features, uma feature não importa
// outra feature e nenhuma das três camadas importa o server.
//
// O teste lê os imports direto dos arquivos, com a biblioteca padrão, então roda
// no mesmo job "Testes do backend" do CI, sem ferramenta externa.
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

// moduleInfo devolve o caminho do módulo e a raiz do backend, lidos do go.mod
// acima do arquivo deste teste.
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

// goFiles lista os arquivos .go do módulo, sem vendor nem testdata.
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

// internalImports devolve os imports do próprio módulo (stdlib e dependências
// externas ficam de fora da regra).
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

// classify diz a camada de um arquivo pelo caminho relativo à raiz do módulo e,
// nas features, o nome da feature (internal/features/<feature>/...).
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

// brokenRule devolve o problema quando o import quebra a regra da camada, ou
// string vazia quando é permitido.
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

// within diz se o caminho (já sem o módulo e o internal/) está na camada.
func within(rest, layer string) bool {
	return rest == layer || strings.HasPrefix(rest, layer+"/")
}

// importedFeature devolve a feature alcançada pelo import, se ele entra em
// internal/features/<feature>.
func importedFeature(rest string) string {
	if !within(rest, "features") {
		return ""
	}
	rest = strings.TrimPrefix(rest, "features/")
	return strings.SplitN(rest, "/", 2)[0]
}
