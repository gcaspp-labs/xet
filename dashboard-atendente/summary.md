# Jornada dashboard-atendente: PASSOU

Commit `fbbfb34f726555c784f1798000b976cc701c3cc5`, início 2026-12-10T17:12:52.079Z, duração 6 s.

### Passos

1. ok: Preparar setor, órgão, contatos e chamados (1594 ms)
2. ok: Ao entrar, o atendente cai no Dashboard, com o item no menu (175 ms): `01-01-inicio-dashboard.png`
3. ok: A aba Fila mostra o chamado do setor e o Assumir (128 ms): `02-02-aba-fila.png`
4. ok: Assumir pela lista abre o chamado em Chamados (325 ms): `03-03-assumido-em-chamados.png`
5. ok: De volta ao Dashboard, Em atendimento mostra o setor inteiro (294 ms): `04-04-aba-em-atendimento.png`
6. ok: O chamado do colega abre só para leitura (259 ms): `05-05-colega-so-leitura.png`
7. ok: Pendentes mostra motivo e tempo, e Ver todos abre Chamados na aba (464 ms): `06-06-aba-pendentes.png`, `07-07-ver-todos-em-chamados.png`
8. ok: No celular, com o texto Maior e a Fila preenchida, a tela não rola para o lado (1762 ms): `08-08-celular-maior.png`
9. ok: Estado final no banco (176 ms)

### Estado final observado

Chamados do setor:

```json
[
  {
    "id": 68,
    "protocol": "2026-000068",
    "status": "in_progress",
    "assignee": "Atendente1 772080830"
  },
  {
    "id": 69,
    "protocol": "2026-000069",
    "status": "in_progress",
    "assignee": "Atendente2 772080830"
  },
  {
    "id": 70,
    "protocol": "2026-000070",
    "status": "pending",
    "assignee": null
  },
  {
    "id": 71,
    "protocol": "2026-000071",
    "status": "queued",
    "assignee": null
  }
]
```
