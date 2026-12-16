# Jornada pendente-retomada: PASSOU

Commit `5d932dccb4cbfa9a487dc5d7f35504db8832efa9`, início 2026-12-16T20:09:07.507Z, duração 8 s.

### Passos

1. ok: Preparar setor com atendente e supervisor, e a primeira mensagem do cliente (691 ms)
2. ok: Atendente assume o chamado A e o coloca como pendente, com motivo (931 ms)
3. ok: A aparece na aba Pendentes com protocolo, motivo, quem marcou e o Retomar (293 ms): `01-aba-pendentes.png`
4. ok: Supervisor vê o chamado na aba Pendentes do bloco ao vivo de Atendimentos (725 ms): `02-atendimentos-pendentes.png`
5. ok: Cliente volta a escrever e o chamado B entra na Fila (492 ms): `03-b-na-fila.png`
6. ok: Atendente assume B, vê o aviso de pendente e retoma A pela janela (927 ms): `04-aviso-do-pendente.png`, `05-janela-retomar.png`
7. ok: A abre com as mensagens dos dois na ordem do tempo e os avisos (332 ms): `06-a-com-as-mensagens-dos-dois.png`
8. ok: B aparece em Atendimentos como Mesclado, com o link para A (652 ms): `07-b-mesclado-na-lista.png`, `08-link-para-o-original.png`
9. ok: Estado final no banco: A em atendimento com as mensagens dos dois, B mesclado nele (482 ms)

### Estado final observado

Chamado A retomado:

```json
{
  "status": "in_progress",
  "closure_type": null,
  "assignee": "Atendente1 747508362",
  "messages": 2
}
```

Chamado B mesclado:

```json
{
  "status": "closed",
  "closure_type": "merged",
  "merged_into_ticket_id": 7,
  "messages": 0
}
```

Auditoria do pendente e da mesclagem:

```json
[
  {
    "ticket_id": 7,
    "action": "ticket_assigned",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 8,
        "from": null
      }
    }
  },
  {
    "ticket_id": 7,
    "action": "ticket_pending",
    "changes": {
      "status": {
        "to": "pending",
        "from": "in_progress"
      },
      "assignee_id": {
        "to": null,
        "from": 8
      }
    }
  },
  {
    "ticket_id": 8,
    "action": "ticket_assigned",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 8,
        "from": null
      }
    }
  },
  {
    "ticket_id": 8,
    "action": "ticket_merged",
    "changes": {
      "status": {
        "to": "closed",
        "from": "in_progress"
      },
      "ended_at": {
        "to": "2026-12-16T20:09:13.562874Z",
        "from": null
      },
      "message_ids": {
        "to": [
          7
        ],
        "from": null
      },
      "closure_type": {
        "to": "merged",
        "from": null
      },
      "merged_into_ticket_id": {
        "to": 7,
        "from": null
      }
    }
  },
  {
    "ticket_id": 7,
    "action": "ticket_resumed_by_merge",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "pending"
      },
      "assignee_id": {
        "to": 8,
        "from": null
      },
      "merged_protocol": {
        "to": "2026-000008",
        "from": null
      },
      "merged_ticket_id": {
        "to": 8,
        "from": null
      }
    }
  }
]
```
