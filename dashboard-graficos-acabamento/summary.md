# Jornada dashboard-graficos-acabamento: PASSOU

Commit `c708b9d4deabc75d280eb5fb60fb33abf6ac4dc8`, início 2026-12-10T23:00:22.150Z, duração 11 s.

### Passos

1. ok: Preparar setor com atendentes e chamados encerrados (2953 ms)
2. ok: Supervisor entra e abre o Dashboard em 30 dias (1663 ms)
3. ok: 30 dias no computador: rótulo de 5 em 5 dias e no último (440 ms): `01-30-dias-computador.png`, `02-30-dias-computador-volume.png`
4. ok: 30 dias no celular: os mesmos rótulos, sem rolagem lateral (1681 ms): `03-30-dias-celular-volume.png`
5. ok: Tema escuro no computador: anel e Volume sobre o fundo escuro (948 ms): `04-tema-escuro-anel.png`, `05-tema-escuro-volume.png`
6. ok: Tema escuro no celular com 30 dias (2523 ms): `06-tema-escuro-celular-volume.png`
7. ok: Estado final no banco (393 ms)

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
    "name": "Atendente1 622150841",
    "encerrados": 2
  },
  {
    "name": "Atendente2 622150841",
    "encerrados": 2
  },
  {
    "name": "Atendente3 622150841",
    "encerrados": 2
  }
]
```
