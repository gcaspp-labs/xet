# Jornada iniciados-pelo-celular: PASSOU

Commit `f8383cd0888ae0f25009bc97b6caa4f5fc40f0fd`, início 2026-12-08T22:00:18.373Z, duração 6 s.

### Passos

1. ok: Preparar setor conectado com um atendente e um supervisor (644 ms)
2. ok: Supervisor abre o Dashboard pelo menu (287 ms): `01-dashboard-aberto.png`
3. ok: Mensagem enviada direto do celular do setor abre um chamado sem autor (44 ms)
4. ok: Sem assunção, Iniciados conta no Total e a linha Sem atendente mostra a diferença (3142 ms): `02-sem-atendente.png`
5. ok: O atendente assume o chamado (27 ms)
6. ok: O crédito vai para quem assumiu e a linha Sem atendente some (307 ms): `03-credito-ao-primeiro.png`
7. ok: Estado final no banco (355 ms)

### Estado final observado

Chamado depois da assunção:

```json
[
  {
    "status": "in_progress",
    "assignee_id": 3,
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
    "to_id": "3"
  }
]
```
