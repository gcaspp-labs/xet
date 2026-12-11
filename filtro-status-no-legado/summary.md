# Jornada filtro-status-no-legado: PASSOU

Commit `f71bbcb9382d50f958d84989e4542828bb34e769`, início 2026-12-11T00:04:55.363Z, duração 5 s.

### Passos

1. ok: Preparar um setor com dois atendimentos encerrados e um cancelado (1460 ms)
2. ok: O supervisor vê o filtro e a lista inteira sem nada marcado (474 ms): `01-filtro-sem-nada-marcado.png`
3. ok: Escolher Não enviado recorta a lista e fica no endereço (427 ms): `02-filtro-nao-enviado.png`
4. ok: Somar Não se aplica traz o cancelado e recarregar mantém a seleção (479 ms): `03-filtro-dois-estados-recarga.png`
5. ok: Desmarcar tudo volta à lista de hoje (552 ms): `04-filtro-sem-nada-marcado-de-novo.png`
6. ok: No celular o filtro recorta os cartões (561 ms): `05-filtro-no-celular.png`
7. ok: Estado final no banco (276 ms)

### Estado final observado

Chamados encerrados do setor:

```json
[
  {
    "protocol": "2026-000015",
    "closure_type": "resolved"
  },
  {
    "protocol": "2026-000016",
    "closure_type": "resolved"
  },
  {
    "protocol": "2026-000017",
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
