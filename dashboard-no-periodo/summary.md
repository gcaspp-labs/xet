# Jornada dashboard-no-periodo: PASSOU

Commit `ab6c99e4a400a6d4879700164ddff5fab969bf2b`, início 2026-12-16T01:35:52.438Z, duração 8 s.

### Passos

1. ok: Preparar setor com um chamado encerrado e outro na fila (1278 ms)
2. ok: Atendente entra em Atendimentos, sem Dashboard no menu, e / e /dashboard o levam a Atendimentos (1178 ms): `01-atendente-atendimentos.png`, `02-atendente-rota-dashboard.png`
3. ok: Supervisor abre no Dashboard, com o item no menu, e vê só "No período" (1738 ms): `03-dashboard-no-periodo.png`, `04-dashboard-filtro-datas.png`
4. ok: Administrador abre no Dashboard, com o item no menu, e vê só "No período" (780 ms): `05-admin-dashboard.png`
5. ok: Estado final no banco (176 ms)

### Estado final observado

API do Dashboard para o atendente:

```json
{
  "dashboard": 403,
  "graphs": 403
}
```

Chamados do setor (banco):

```json
[
  {
    "status": "closed",
    "closure_type": "resolved"
  },
  {
    "status": "queued",
    "closure_type": null
  }
]
```
