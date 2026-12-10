# Jornada dashboard-graficos: PASSOU

Commit `006533290f47373ea19eb2bb6e385d1da769aaee`, início 2026-12-10T22:41:49.563Z, duração 12 s.

### Passos

1. ok: Preparar setor com nove atendentes, órgão e chamados (4961 ms)
2. ok: Supervisor entra e abre o Dashboard (1394 ms): `01-dashboard-no-periodo.png`
3. ok: Hoje: Volume por hora e o anel com o total do dia (317 ms): `02-hoje-por-hora.png`
4. ok: Sete dias: Volume por dia (329 ms): `03-sete-dias-por-dia.png`
5. ok: Filtro de atendente: os gráficos não se aplicam (628 ms): `04-filtro-nao-se-aplica.png`
6. ok: Período sem chamado: aviso de vazio (603 ms): `05-periodo-vazio.png`
7. ok: Administrador vê os gráficos de todos os setores (1338 ms): `06-administrador-todos-os-setores.png`
8. ok: Celular com o texto Maior, com as oito fatias e Outros (1850 ms): `07-celular-texto-maior.png`, `08-celular-volume.png`
9. ok: Estado final no banco (302 ms)

### Estado final observado

Chamados do setor por situação:

```json
[
  {
    "status": "queued",
    "total": 1
  },
  {
    "status": "closed",
    "total": 9
  }
]
```

Encerrados por atendente:

```json
[
  {
    "name": "Atendente1 509563680",
    "encerrados": 1
  },
  {
    "name": "Atendente2 509563680",
    "encerrados": 1
  },
  {
    "name": "Atendente3 509563680",
    "encerrados": 1
  },
  {
    "name": "Atendente4 509563680",
    "encerrados": 1
  },
  {
    "name": "Atendente5 509563680",
    "encerrados": 1
  },
  {
    "name": "Atendente6 509563680",
    "encerrados": 1
  },
  {
    "name": "Atendente7 509563680",
    "encerrados": 1
  },
  {
    "name": "Atendente8 509563680",
    "encerrados": 1
  },
  {
    "name": "Atendente9 509563680",
    "encerrados": 1
  }
]
```
