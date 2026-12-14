# Jornada filtros-contatos: PASSOU

Commit `a21c96d2b877be6164f57abf132d032bd4424b84`, início 2026-12-14T20:53:13.510Z, duração 8 s.

### Passos

1. ok: Preparar setores, órgãos, módulo e contatos (1734 ms)
2. ok: A lista abre em Meu setor com 10 por página e etiqueta do setor (457 ms): `01-lista-10-por-pagina.png`
3. ok: Filtra por município e órgão pelo cabeçalho da coluna (784 ms): `02-filtro-municipio-orgao.png`
4. ok: Soma o filtro de módulo e remove pelas etiquetas (827 ms): `03-filtros-combinados.png`
5. ok: Troca o tamanho para 20 e recarrega mantendo o estado (837 ms): `04-tamanho-20-recarregado.png`
6. ok: Limpar filtros mostra todos os setores (379 ms): `05-limpar-filtros-todos-setores.png`
7. ok: No celular o painel Filtros ordena e filtra (992 ms): `06-celular-painel-filtros.png`
8. ok: Estado final no banco (165 ms)

### Estado final observado

Contatos por setor (banco):

```json
[
  {
    "setor": "Setor 593511522",
    "contatos": 12
  },
  {
    "setor": "Setor 593512303",
    "contatos": 1
  }
]
```
