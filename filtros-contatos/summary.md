# Jornada filtros-contatos: PASSOU

Commit `338a0c7791918cc77b128aac82dad98835f9207f`, início 2026-12-14T19:30:57.793Z, duração 8 s.

### Passos

1. ok: Preparar setores, órgãos, módulo e contatos (1733 ms)
2. ok: A lista abre em Meu setor com 10 por página e etiqueta do setor (434 ms): `01-lista-10-por-pagina.png`
3. ok: Filtra por município e órgão pelo cabeçalho da coluna (771 ms): `02-filtro-municipio-orgao.png`
4. ok: Soma o filtro de módulo e remove pelas etiquetas (818 ms): `03-filtros-combinados.png`
5. ok: Troca o tamanho para 20 e recarrega mantendo o estado (929 ms): `04-tamanho-20-recarregado.png`
6. ok: Limpar filtros mostra todos os setores (411 ms): `05-limpar-filtros-todos-setores.png`
7. ok: No celular o painel Filtros ordena e filtra (994 ms): `06-celular-painel-filtros.png`
8. ok: Estado final no banco (173 ms)

### Estado final observado

Contatos por setor (banco):

```json
[
  {
    "setor": "Setor 657793969",
    "contatos": 12
  },
  {
    "setor": "Setor 657794351",
    "contatos": 1
  }
]
```
