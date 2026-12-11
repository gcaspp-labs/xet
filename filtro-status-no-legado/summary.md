# Jornada filtro-status-no-legado: PASSOU

Commit `c8ad63a93099844f2be9b3f64b30c46d3483ea77`, início 2026-12-11T00:17:05.385Z, duração 5 s.

### Passos

1. ok: Preparar um setor com dois atendimentos encerrados e um cancelado (1489 ms)
2. ok: O supervisor vê o filtro e a lista inteira sem nada marcado (488 ms): `01-filtro-sem-nada-marcado.png`
3. ok: Escolher Não enviado recorta a lista e fica no endereço (488 ms): `02-filtro-nao-enviado.png`
4. ok: Somar Não se aplica traz o cancelado e recarregar mantém a seleção (538 ms): `03-filtro-dois-estados-recarga.png`
5. ok: Desmarcar tudo volta à lista de hoje (533 ms): `04-filtro-sem-nada-marcado-de-novo.png`
6. ok: No celular o filtro recorta os cartões (549 ms): `05-filtro-no-celular.png`
7. ok: Estado final no banco (245 ms)

### Estado final observado

Chamados encerrados do setor:

```json
[
  {
    "protocol": "2026-000001",
    "closure_type": "resolved"
  },
  {
    "protocol": "2026-000002",
    "closure_type": "resolved"
  },
  {
    "protocol": "2026-000003",
    "closure_type": "cancelled"
  }
]
```

Lançamentos criados:

```json
[
  {
    "total": 0
  }
]
```
