# Jornada edit-delete-sent-message: PASSOU

Commit `d0869f0b34607943def5cfb83fcc650494bf70f7`, início 2026-12-31T15:57:56.285Z, duração 3 s.

### Passos

1. ok: Preparar setor conectado com dois atendentes (460 ms)
2. ok: Mensagem do cliente chega à fila (22 ms)
3. ok: Atendente assume e responde (223 ms): `01-mensagem-enviada.png`
4. ok: Quem não é o responsável não edita nem exclui (6 ms)
5. ok: Recusa do WhatsApp não muda a mensagem (220 ms)
6. ok: Responsável edita: a conversa mostra a nova versão sem recarregar (90 ms): `02-mensagem-editada.png`
7. ok: Excluir para todos: o conteúdo continua guardado (14 ms)
8. ok: Segunda mensagem é excluída só no XET (406 ms): `03-apos-exclusoes.png`
9. ok: Estado final no banco (328 ms)

### Estado final observado

Mensagens enviadas:

```json
[
  {
    "id": 5,
    "body": "*Atendente1 676286266:*\nSegue o boleto de outubro",
    "edited": true,
    "deletion_scope": "everyone",
    "deletion_origin": "agent",
    "status": "sent"
  },
  {
    "id": 6,
    "body": "*Atendente1 676286266:*\nMensagem por engano",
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
