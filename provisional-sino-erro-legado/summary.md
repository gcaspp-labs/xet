# Jornada provisional-sino-erro-legado: PASSOU

Commit `26643598fa55edf4bfd21aebf461ae0fc5e85ca9`, início 2026-12-11T01:27:04.659Z, duração 3 s.

### Passos

1. ok: Preparar um atendente e um lançamento com erro de de-para no chamado dele (1204 ms)
2. ok: O sino mostra o item com a quantidade e o contador em alerta (197 ms): `01-sino-com-erro.png`
3. ok: O clique leva a Atendimentos filtrado por Erro (263 ms): `02-lista-filtrada-erro.png`
4. ok: O Tentar de novo do atendente tira a linha do Erro e o item do sino sai (231 ms): `03-depois-do-tentar-de-novo.png`
5. ok: Estado final no banco (262 ms)

### Estado final observado

Lançamento do chamado:

```json
[
  {
    "status": "pending",
    "attempts": 0,
    "error_kind": null
  }
]
```
