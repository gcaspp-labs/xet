# Jornada pendente-retomada: PASSOU

Commit `fbbfb34f726555c784f1798000b976cc701c3cc5`, início 2026-12-10T17:11:04.009Z, duração 8 s.

### Passos

1. ok: Preparar setor com atendente e supervisor, e a primeira mensagem do cliente (733 ms)
2. ok: Atendente assume o chamado A e o coloca como pendente, com motivo (897 ms)
3. ok: A aparece na aba Pendentes com protocolo, motivo, quem marcou e o Retomar (231 ms): `01-aba-pendentes.png`
4. ok: Supervisor vê o chamado no quadro Pendentes do Dashboard (708 ms): `02-dashboard-pendentes.png`
5. ok: Cliente volta a escrever e o chamado B entra na Fila (361 ms): `03-b-na-fila.png`
6. ok: Atendente assume B, vê o aviso de pendente e retoma A pela janela (887 ms): `04-aviso-do-pendente.png`, `05-janela-retomar.png`
7. ok: A abre com as mensagens dos dois na ordem do tempo e os avisos (381 ms): `06-a-com-as-mensagens-dos-dois.png`
8. ok: B aparece em Atendimentos como Mesclado, com o link para A (643 ms): `07-b-mesclado-na-lista.png`, `08-link-para-o-original.png`
9. ok: Estado final no banco: A em atendimento com as mensagens dos dois, B mesclado nele (540 ms)

### Estado final observado

Chamado A retomado:

```json
{
  "status": "in_progress",
  "closure_type": null,
  "assignee": "Atendente1 664010160",
  "messages": 2
}
```

Chamado B mesclado:

```json
{
  "status": "closed",
  "closure_type": "merged",
  "merged_into_ticket_id": 42,
  "messages": 0
}
```

Auditoria do pendente e da mesclagem:

```json
[
  {
    "ticket_id": 42,
    "action": "ticket_assigned",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 46,
        "from": null
      }
    }
  },
  {
    "ticket_id": 42,
    "action": "ticket_pending",
    "changes": {
      "status": {
        "to": "pending",
        "from": "in_progress"
      },
      "assignee_id": {
        "to": null,
        "from": 46
      }
    }
  },
  {
    "ticket_id": 43,
    "action": "ticket_assigned",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 46,
        "from": null
      }
    }
  },
  {
    "ticket_id": 43,
    "action": "ticket_merged",
    "changes": {
      "status": {
        "to": "closed",
        "from": "in_progress"
      },
      "ended_at": {
        "to": "2026-12-10T17:11:09.834085Z",
        "from": null
      },
      "message_ids": {
        "to": [
          50
        ],
        "from": null
      },
      "closure_type": {
        "to": "merged",
        "from": null
      },
      "merged_into_ticket_id": {
        "to": 42,
        "from": null
      }
    }
  },
  {
    "ticket_id": 42,
    "action": "ticket_resumed_by_merge",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "pending"
      },
      "assignee_id": {
        "to": 46,
        "from": null
      },
      "merged_protocol": {
        "to": "2026-000043",
        "from": null
      },
      "merged_ticket_id": {
        "to": 43,
        "from": null
      }
    }
  }
]
```
