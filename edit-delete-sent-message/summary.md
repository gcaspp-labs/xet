# Jornada edit-delete-sent-message: PASSOU

Commit `30a29a6bacce2564b1a0fdf9dbe7b3791959fff1`, início 2026-12-11T18:54:11.583Z, duração 6 s.

### Passos

1. ok: Preparar setor conectado com dois atendentes (915 ms)
2. ok: Mensagem do cliente chega à fila (22 ms)
3. ok: Atendente assume e responde (531 ms): `01-mensagem-enviada.png`
4. ok: Quem não é o responsável não edita nem exclui (34 ms)
5. ok: Recusa do WhatsApp não muda a mensagem (526 ms)
6. ok: Responsável edita: a conversa mostra a nova versão sem recarregar (230 ms): `02-mensagem-editada.png`
7. ok: Excluir para todos: o conteúdo continua guardado (32 ms)
8. ok: Segunda mensagem é excluída só no XET (898 ms): `03-apos-exclusoes.png`
9. ok: Estado final no banco (665 ms)

### Estado final observado

Mensagens enviadas:

```json
[
  {
    "id": 7,
    "body": "*Atendente1 251584892:*\nSegue o boleto de outubro",
    "edited": true,
    "deletion_scope": "everyone",
    "deletion_origin": "agent",
    "status": "sent"
  },
  {
    "id": 8,
    "body": "*Atendente1 251584892:*\nMensagem por engano",
    "edited": false,
    "deletion_scope": "local",
    "deletion_origin": "agent",
    "status": "sent"
  }
]
```

Ações (message_actions):

```json
[
  {
    "message_id": 7,
    "kind": "edit",
    "status": "refused"
  },
  {
    "message_id": 7,
    "kind": "edit",
    "status": "accepted"
  },
  {
    "message_id": 7,
    "kind": "delete_everyone",
    "status": "accepted"
  },
  {
    "message_id": 8,
    "kind": "delete_local",
    "status": "accepted"
  }
]
```

Versões e exclusão da primeira (message_changes):

```json
[
  {
    "kind": "original",
    "origin": "agent",
    "deletion_scope": null
  },
  {
    "kind": "edit",
    "origin": "agent",
    "deletion_scope": null
  },
  {
    "kind": "deletion",
    "origin": "agent",
    "deletion_scope": "everyone"
  }
]
```

Auditoria:

```json
[
  {
    "entity_id": 7,
    "action": "message_edited"
  },
  {
    "entity_id": 7,
    "action": "message_deleted"
  },
  {
    "entity_id": 8,
    "action": "message_deleted"
  }
]
```
