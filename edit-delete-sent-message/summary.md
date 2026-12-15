# Jornada edit-delete-sent-message: PASSOU

Commit `b25937fa6b5f4ab5b6fc626fbeb25d8aa53158a0`, início 2026-12-15T12:26:42.516Z, duração 6 s.

### Passos

1. ok: Preparar setor conectado com dois atendentes (930 ms)
2. ok: Mensagem do cliente chega à fila (40 ms)
3. ok: Atendente assume e responde (526 ms): `01-mensagem-enviada.png`
4. ok: Quem não é o responsável não edita nem exclui (42 ms)
5. ok: Recusa do WhatsApp não muda a mensagem (492 ms)
6. ok: Responsável edita: a conversa mostra a nova versão sem recarregar (187 ms): `02-mensagem-editada.png`
7. ok: Excluir para todos: o conteúdo continua guardado (34 ms)
8. ok: Segunda mensagem é excluída só no XET (815 ms): `03-apos-exclusoes.png`
9. ok: Estado final no banco (674 ms)

### Estado final observado

Mensagens enviadas:

```json
[
  {
    "id": 14,
    "body": "*Atendente1 602517448:*\nSegue o boleto de outubro",
    "edited": true,
    "deletion_scope": "everyone",
    "deletion_origin": "agent",
    "status": "sent"
  },
  {
    "id": 15,
    "body": "*Atendente1 602517448:*\nMensagem por engano",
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
    "message_id": 14,
    "kind": "edit",
    "status": "refused"
  },
  {
    "message_id": 14,
    "kind": "edit",
    "status": "accepted"
  },
  {
    "message_id": 14,
    "kind": "delete_everyone",
    "status": "accepted"
  },
  {
    "message_id": 15,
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
    "entity_id": 14,
    "action": "message_edited"
  },
  {
    "entity_id": 14,
    "action": "message_deleted"
  },
  {
    "entity_id": 15,
    "action": "message_deleted"
  }
]
```
