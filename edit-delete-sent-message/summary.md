# Jornada edit-delete-sent-message: PASSOU

Commit `533d1f626a2b8c7361ea63ffe28c747416765989`, início 2026-12-31T16:41:10.278Z, duração 3 s.

### Passos

1. ok: Preparar setor conectado com dois atendentes (427 ms)
2. ok: Mensagem do cliente chega à fila (19 ms)
3. ok: Atendente assume e responde (284 ms): `01-mensagem-enviada.png`
4. ok: Quem não é o responsável não edita nem exclui (23 ms)
5. ok: Recusa do WhatsApp não muda a mensagem (237 ms)
6. ok: Responsável edita: a conversa mostra a nova versão sem recarregar (106 ms): `02-mensagem-editada.png`
7. ok: Excluir para todos: o conteúdo continua guardado (16 ms)
8. ok: Segunda mensagem é excluída só no XET (388 ms): `03-apos-exclusoes.png`
9. ok: Estado final no banco (257 ms)

### Estado final observado

Mensagens enviadas:

```json
[
  {
    "id": 5,
    "body": "*Atendente1 270279298:*\nSegue o boleto de outubro",
    "edited": true,
    "deletion_scope": "everyone",
    "deletion_origin": "agent",
    "status": "sent"
  },
  {
    "id": 6,
    "body": "*Atendente1 270279298:*\nMensagem por engano",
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
    "message_id": 5,
    "kind": "edit",
    "status": "refused"
  },
  {
    "message_id": 5,
    "kind": "edit",
    "status": "accepted"
  },
  {
    "message_id": 5,
    "kind": "delete_everyone",
    "status": "accepted"
  },
  {
    "message_id": 6,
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
    "entity_id": 5,
    "action": "message_edited"
  },
  {
    "entity_id": 5,
    "action": "message_deleted"
  },
  {
    "entity_id": 6,
    "action": "message_deleted"
  }
]
```
