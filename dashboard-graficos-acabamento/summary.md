# Jornada dashboard-graficos-acabamento: PASSOU

Commit `10efaf103162ae4f1985705bae20e006e417fdf3`, início 2026-12-10T23:18:48.293Z, duração 12 s.

### Passos

1. ok: Preparar setor com atendentes e chamados encerrados (2993 ms)
2. ok: Supervisor entra e abre o Dashboard em 30 dias (1604 ms)
3. ok: 30 dias no computador: rótulo de 5 em 5 dias, cada um em cima da barra (465 ms): `01-30-dias-computador.png`, `02-30-dias-computador-volume.png`
4. ok: Hoje no computador: rótulo de 2 em 2 horas em cima da barra da hora (880 ms): `03-hoje-computador-volume.png`
5. ok: 30 dias no celular: os mesmos rótulos, cada um em cima da barra (1606 ms): `04-30-dias-celular-volume.png`
6. ok: Tema escuro no computador: anel e Volume sobre o fundo escuro (904 ms): `05-tema-escuro-anel.png`, `06-tema-escuro-volume.png`
7. ok: Tema escuro no celular com 30 dias (2552 ms): `07-tema-escuro-celular-volume.png`
8. ok: Estado final no banco (327 ms)

### Estado final observado

Chamados do setor por situação:

```json
[
  {
    "status": "closed",
    "total": 6
  }
]
```

Encerrados por atendente:

```json
[
  {
    "name": "Atendente1 728293926",
    "encerrados": 2
  },
  {
    "name": "Atendente2 728293926",
    "encerrados": 2
  },
  {
    "name": "Atendente3 728293926",
    "encerrados": 2
  }
]
```
