# Jornada classificacao-atendimentos: PASSOU

Commit `9a198f70a07abe955b45590a57ac40de965ecfa5`, início 2026-12-17T22:40:03.629Z, duração 5 s.

### Passos

1. ok: Preparar setor, classificações (uma desativada) e atendimentos encerrados (1306 ms)
2. ok: A coluna Classificação mostra o nome, inclusive a desativada (377 ms): `01-coluna-classificacao.png`
3. ok: O filtro escolhe várias com busca e a opção Sem classificação (1183 ms): `02-filtro-varias.png`, `03-filtro-sem-classificacao.png`
4. ok: Ordenar por Classificação e abrir a ficha com a classificação (749 ms): `04-ordem-classificacao.png`, `05-ficha-classificacao.png`
5. ok: No celular, o cartão e o painel Filtros mostram a classificação (663 ms): `06-celular-classificacao.png`
6. ok: Estado final no banco e na API (302 ms)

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
