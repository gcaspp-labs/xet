# Jornada edit-delete-sent-message: PASSOU

Commit `47faf8d0d5d1ce6c578ad702738557a85405302d`, início 2026-12-11T23:28:12.246Z, duração 6 s.

### Passos

1. ok: Preparar setor conectado com dois atendentes (902 ms)
2. ok: Mensagem do cliente chega à fila (55 ms)
3. ok: Atendente assume e responde (616 ms): `01-mensagem-enviada.png`
4. ok: Quem não é o responsável não edita nem exclui (32 ms)
5. ok: Recusa do WhatsApp não muda a mensagem (556 ms)
6. ok: Responsável edita: a conversa mostra a nova versão sem recarregar (225 ms): `02-mensagem-editada.png`
7. ok: Excluir para todos: o conteúdo continua guardado (32 ms)
8. ok: Segunda mensagem é excluída só no XET (846 ms): `03-apos-exclusoes.png`
9. ok: Estado final no banco (679 ms)

### Estado final observado

Mensagens enviadas:

```json
[
  {
    "id": 2,
    "body": "*Atendente1 692247878:*\nSegue o boleto de outubro",
    "edited": true,
    "deletion_scope": "everyone",
    "deletion_origin": "agent",
    "status": "sent"
  },
  {
    "id": 3,
    "body": "*Atendente1 692247878:*\nMensagem por engano",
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
    "message_id": 2,
    "kind": "edit",
    "status": "refused"
  },
  {
    "message_id": 2,
    "kind": "edit",
    "status": "accepted"
  },
  {
    "message_id": 2,
    "kind": "delete_everyone",
    "status": "accepted"
  },
  {
    "message_id": 3,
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
    "entity_id": 2,
    "action": "message_edited"
  },
  {
    "entity_id": 2,
    "action": "message_deleted"
  },
  {
    "entity_id": 3,
    "action": "message_deleted"
  }
]
```
