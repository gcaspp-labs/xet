# Jornada classificacao-atendimentos: PASSOU

Commit `2c9ca52e605e2421c663458b3d4046d3b692738a`, início 2026-12-17T23:07:16.210Z, duração 6 s.

### Passos

1. ok: Preparar setor, classificações (uma desativada) e atendimentos encerrados (1392 ms)
2. ok: A coluna Classificação mostra o nome, inclusive a desativada (440 ms): `01-coluna-classificacao.png`
3. ok: O filtro escolhe várias com busca e a opção Sem classificação (1257 ms): `02-filtro-varias.png`, `03-filtro-sem-classificacao.png`
4. ok: Ordenar por Classificação e abrir a ficha com a classificação (810 ms): `04-ordem-classificacao.png`, `05-ficha-classificacao.png`
5. ok: No celular, o cartão e o painel Filtros mostram a classificação (594 ms): `06-celular-classificacao.png`
6. ok: Estado final no banco e na API (293 ms)

### Estado final observado

Classificações do setor (banco):

```json
"[{\"name\":\"Abertura\",\"active\":true},{\"name\":\"Erros\",\"active\":false}]"
```

Chamados do setor (banco):

```json
"[{\"protocol\":\"2026-000015\",\"classification_id\":1},{\"protocol\":\"2026-000016\",\"classification_id\":2},{\"protocol\":\"2026-000017\",\"classification_id\":null}]"
```

API filtro pela classificação desativada:

```json
"1"
```
