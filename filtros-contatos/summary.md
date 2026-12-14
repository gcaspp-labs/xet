# Jornada filtros-contatos: PASSOU

Commit `3c20b04771ded144c39fe20be5629dcd14b71a8b`, início 2026-12-14T20:27:24.640Z, duração 8 s.

### Passos

1. ok: Preparar setores, órgãos, módulo e contatos (1663 ms)
2. ok: A lista abre em Meu setor com 10 por página e etiqueta do setor (490 ms): `01-lista-10-por-pagina.png`
3. ok: Filtra por município e órgão pelo cabeçalho da coluna (767 ms): `02-filtro-municipio-orgao.png`
4. ok: Soma o filtro de módulo e remove pelas etiquetas (850 ms): `03-filtros-combinados.png`
5. ok: Troca o tamanho para 20 e recarrega mantendo o estado (1002 ms): `04-tamanho-20-recarregado.png`
6. ok: Limpar filtros mostra todos os setores (437 ms): `05-limpar-filtros-todos-setores.png`
7. ok: No celular o painel Filtros ordena e filtra (1020 ms): `06-celular-painel-filtros.png`
8. ok: Estado final no banco (179 ms)

### Estado final observado

Contatos por setor (banco):

```json
[
  {
    "setor": "Setor 044641664",
    "contatos": 12
  },
  {
    "setor": "Setor 044642090",
    "contatos": 1
  }
]
```
