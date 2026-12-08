# Jornada iniciados-mesclado-da-fila: PASSOU

Commit `f8383cd0888ae0f25009bc97b6caa4f5fc40f0fd`, início 2026-12-08T22:02:22.388Z, duração 4 s.

### Passos

1. ok: Preparar um atendimento encerrado e um chamado do celular do setor na Fila (759 ms)
2. ok: Supervisor abre o Dashboard pelo menu (215 ms)
3. ok: Iniciados credita o responsável do atendimento encerrado (265 ms): `01-iniciados-no-destino.png`
4. ok: Estado final no banco (483 ms)

### Estado final observado

Atendimento encerrado de destino:

```json
[
  {
    "status": "closed",
    "assignee_id": 8,
    "closure_type": "resolved"
  }
]
```

Chamado mesclado:

```json
[
  {
    "status": "closed",
    "closure_type": "merged",
    "merged_into_ticket_id": 4
  }
]
```

Mesclagem na auditoria:

```json
[
  {
    "action": "ticket_merged",
    "from_id": null,
    "to_id": "9",
    "target_id": "4"
  }
]
```
