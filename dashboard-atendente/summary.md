# Jornada dashboard-atendente: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:26:36.762Z, duração 6 s.

### Passos

1. ok: Preparar setor, órgão, contatos e chamados (2098 ms)
2. ok: Ao entrar, o atendente cai no Dashboard, com o item no menu (218 ms): `01-01-inicio-dashboard.png`
3. ok: A aba Fila mostra o chamado do setor e o Assumir (110 ms): `02-02-aba-fila.png`
4. ok: Assumir pela lista abre o chamado em Chamados (295 ms): `03-03-assumido-em-chamados.png`
5. ok: De volta ao Dashboard, Em atendimento mostra o setor inteiro (293 ms): `04-04-aba-em-atendimento.png`
6. ok: O chamado do colega abre só para leitura (267 ms): `05-05-colega-so-leitura.png`
7. ok: Pendentes mostra motivo e tempo, e Ver todos abre Chamados na aba (414 ms): `06-06-aba-pendentes.png`, `07-07-ver-todos-em-chamados.png`
8. ok: No celular, com o texto Maior, a tela não rola para o lado (1283 ms): `08-08-celular-maior.png`
9. ok: Estado final no banco (237 ms)

### Estado final observado

Chamados do setor:

```json
[
  {
    "id": 1,
    "protocol": "2026-000001",
    "status": "in_progress",
    "assignee": "Atendente1 396762833"
  },
  {
    "id": 2,
    "protocol": "2026-000002",
    "status": "in_progress",
    "assignee": "Atendente2 396762833"
  },
  {
    "id": 3,
    "protocol": "2026-000003",
    "status": "pending",
    "assignee": null
  }
]
```
