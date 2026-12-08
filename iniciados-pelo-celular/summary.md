# Jornada iniciados-pelo-celular: PASSOU

Commit `40b13a7977a6a19b58e5bc936d07e42046ceae27`, início 2026-12-08T19:20:09.916Z, duração 6 s.

### Passos

1. ok: Preparar setor conectado com um atendente e um supervisor (463 ms)
2. ok: Supervisor abre o Dashboard pelo menu (264 ms): `01-dashboard-aberto.png`
3. ok: Mensagem enviada direto do celular do setor abre um chamado sem autor (35 ms)
4. ok: Sem assunção, Iniciados conta no Total e a linha Sem atendente mostra a diferença (3143 ms): `02-sem-atendente.png`
5. ok: O atendente assume o chamado (11 ms)
6. ok: O crédito vai para quem assumiu e a linha Sem atendente some (250 ms): `03-credito-ao-primeiro.png`
7. ok: Estado final no banco (271 ms)

### Estado final observado

Chamado depois da assunção:

```json
[
  {
    "status": "in_progress",
    "assignee_id": 7,
    "created_by_id": null,
    "channel": "whatsapp"
  }
]
```

Primeira assunção na auditoria:

```json
[
  {
    "action": "ticket_assigned",
    "from_id": null,
    "to_id": "7"
  }
]
```
