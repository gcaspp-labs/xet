# Jornada edit-delete-sent-message: PASSOU

Commit `32e92fa7507c12feb4ef21c96d720840b9eab102`, início 2026-11-30T22:18:14.616Z, duração 6 s.

### Passos

1. ok: Preparar setor conectado com dois atendentes (1149 ms)
2. ok: Mensagem do cliente chega à fila (20 ms)
3. ok: Atendente assume e responde (701 ms): `01-mensagem-enviada.png`
4. ok: Quem não é o responsável não edita nem exclui (33 ms)
5. ok: Recusa do WhatsApp não muda a mensagem (480 ms)
6. ok: Responsável edita: a conversa mostra a nova versão sem recarregar (169 ms): `02-mensagem-editada.png`
7. ok: Excluir para todos: o conteúdo continua guardado (43 ms)
8. ok: Segunda mensagem é excluída só no XET (819 ms): `03-apos-exclusoes.png`
9. ok: Estado final no banco (956 ms)

### Estado final observado

Mensagens enviadas:

```json
[
  {
    "id": 24,
    "body": "*Atendente1 094616255:*\nSegue o boleto de outubro",
    "edited": true,
    "deletion_scope": "everyone",
    "deletion_origin": "agent",
    "status": "sent"
  },
  {
    "id": 25,
    "body": "*Atendente1 094616255:*\nMensagem por engano",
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
    "message_id": 24,
    "kind": "edit",
    "status": "refused"
  },
  {
    "message_id": 24,
    "kind": "edit",
    "status": "accepted"
  },
  {
    "message_id": 24,
    "kind": "delete_everyone",
    "status": "accepted"
  },
  {
    "message_id": 25,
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
    "entity_id": 24,
    "action": "message_edited"
  },
  {
    "entity_id": 24,
    "action": "message_deleted"
  },
  {
    "entity_id": 25,
    "action": "message_deleted"
  }
]
```
