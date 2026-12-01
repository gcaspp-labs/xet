#!/usr/bin/env bash
# Falha quando uma expressão do bloco sensitive-paths de docs/agents/merge-gate.md
# não casa com nenhum arquivo versionado. Roda no `make lint` (job "Lint" do CI),
# para uma mudança que move pastas não deixar uma área sensível sem proteção.
set -euo pipefail

root=$(git rev-parse --show-toplevel)
config="$root/docs/agents/merge-gate.md"

[[ -f "$config" ]] || {
  echo "A checagem dos caminhos sensíveis não achou $config." >&2
  exit 1
}

# Linhas do bloco ```sensitive-paths, sem linhas em branco — a mesma leitura que
# o script da merge-gate faz.
mapfile -t patterns < <(
  awk '
    $0 ~ "^```sensitive-paths[[:space:]]*$" { inside = 1; next }
    inside && /^```/ { exit }
    inside && NF { print }
  ' "$config"
)

if ((${#patterns[@]} == 0)); then
  echo "A checagem dos caminhos sensíveis não achou o bloco \`\`\`sensitive-paths em docs/agents/merge-gate.md (ou ele está vazio)." >&2
  echo "Recoloque o bloco com uma expressão por linha: sem ele o merge-gate fica sem as áreas sensíveis." >&2
  exit 1
fi

files=()
while IFS= read -r -d '' file; do
  files+=("$file")
done < <(git -C "$root" ls-files -z)

orphans=()
checked=0
for pattern in "${patterns[@]}"; do
  # ^\.claude/ é a única exceção: a pasta fica de propósito fora do git.
  [[ "$pattern" == '^\.claude/' ]] && continue
  checked=$((checked + 1))
  found=0
  for file in "${files[@]}"; do
    if [[ "$file" =~ $pattern ]]; then
      found=1
      break
    fi
  done
  ((found)) || orphans+=("$pattern")
done

if ((${#orphans[@]} > 0)); then
  {
    echo "Caminhos sensíveis órfãos no bloco sensitive-paths de docs/agents/merge-gate.md:"
    for pattern in "${orphans[@]}"; do
      echo "  $pattern"
    done
    echo
    echo "Nenhuma expressão acima casa com um arquivo versionado (git ls-files)."
    echo "Atualize o caminho no bloco sensitive-paths ou tire a linha, para nenhuma área sensível ficar sem proteção."
  } >&2
  exit 1
fi

echo "Caminhos sensíveis: $checked expressões casam com arquivos versionados (^\\.claude/ é exceção)."
