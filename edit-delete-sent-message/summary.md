# Jornada edit-delete-sent-message: PASSOU

Commit `fbbfb34f726555c784f1798000b976cc701c3cc5`, início 2026-12-10T17:09:58.374Z, duração 5 s.

### Passos

1. ok: Preparar setor conectado com dois atendentes (810 ms)
2. ok: Mensagem do cliente chega à fila (24 ms)
3. ok: Atendente assume e responde (445 ms): `01-mensagem-enviada.png`
4. ok: Quem não é o responsável não edita nem exclui (22 ms)
5. ok: Recusa do WhatsApp não muda a mensagem (466 ms)
6. ok: Responsável edita: a conversa mostra a nova versão sem recarregar (192 ms): `02-mensagem-editada.png`
7. ok: Excluir para todos: o conteúdo continua guardado (22 ms)
8. ok: Segunda mensagem é excluída só no XET (784 ms): `03-apos-exclusoes.png`
9. ok: Estado final no banco (692 ms)

### Estado final observado

Mensagens enviadas:

```json
[
  {
    "id": 26,
    "body": "*Atendente1 598375760:*\nSegue o boleto de outubro",
    "edited": true,
    "deletion_scope": "everyone",
    "deletion_origin": "agent",
    "status": "sent"
  },
  {
    "id": 27,
    "body": "*Atendente1 598375760:*\nMensagem por engano",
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
    "message_id": 26,
    "kind": "edit",
    "status": "refused"
  },
  {
    "message_id": 26,
    "kind": "edit",
    "status": "accepted"
  },
  {
    "message_id": 26,
    "kind": "delete_everyone",
    "status": "accepted"
  },
  {
    "message_id": 27,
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
    "entity_id": 26,
    "action": "message_edited"
  },
  {
    "entity_id": 26,
    "action": "message_deleted"
  },
  {
    "entity_id": 27,
    "action": "message_deleted"
  }
]
```
