# Jornada recusa-do-lancamento-manual: PASSOU

Commit `7106d3d0a37e366cd026763ec7996ec6cfaa6a83`, início 2026-12-10T13:24:28.219Z, duração 10 s.

### Passos

1. ok: Preparar dois setores, dois chamados encerrados e um Lançado manualmente com o nº 4754 (2486 ms)
2. ok: O lote põe os dois chamados na fila e o robô dá o erro e a pausa (215 ms)
3. ok: Administrador abre Configurações › Sistema legado e vê os erros e a pausa (412 ms): `01-erros-e-pausa.png`
4. ok: A recusa do Tentar de novo aparece com a fila pausada (184 ms): `02-recusa-do-tentar-de-novo.png`
5. ok: Outra ação que dá certo, o Retomar lançamentos, tira o aviso (178 ms): `03-depois-do-retomar.png`
6. ok: A recusa do Lançado manualmente aparece com o número já usado (547 ms): `04-recusa-do-lancado-manualmente.png`
7. ok: O aviso sai quando o chamado deixa a lista de erros (4922 ms): `05-depois-do-chamado-sair.png`
8. ok: Estado final no banco (267 ms)

### Estado final observado

Lançamentos dos três chamados:

```json
[
  {
    "ticket_id": 1,
    "status": "manual",
    "legacy_number": "9001",
    "marked_by_id": 1
  },
  {
    "ticket_id": 2,
    "status": "failed",
    "legacy_number": null,
    "marked_by_id": null
  },
  {
    "ticket_id": 3,
    "status": "manual",
    "legacy_number": "4754",
    "marked_by_id": 1
  }
]
```

Pausa da fila:

```json
{
  "paused_at": null
}
```
