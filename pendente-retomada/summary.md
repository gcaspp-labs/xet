# Jornada pendente-retomada: PASSOU

Commit `99bd33e6650b03ffa012f890511eaeae13e8c643`, início 2026-12-12T00:00:35.617Z, duração 8 s.

### Passos

1. ok: Preparar setor com atendente e supervisor, e a primeira mensagem do cliente (660 ms)
2. ok: Atendente assume o chamado A e o coloca como pendente, com motivo (888 ms)
3. ok: A aparece na aba Pendentes com protocolo, motivo, quem marcou e o Retomar (278 ms): `01-aba-pendentes.png`
4. ok: Supervisor vê o chamado no quadro Pendentes do Dashboard (804 ms): `02-dashboard-pendentes.png`
5. ok: Cliente volta a escrever e o chamado B entra na Fila (420 ms): `03-b-na-fila.png`
6. ok: Atendente assume B, vê o aviso de pendente e retoma A pela janela (791 ms): `04-aviso-do-pendente.png`, `05-janela-retomar.png`
7. ok: A abre com as mensagens dos dois na ordem do tempo e os avisos (352 ms): `06-a-com-as-mensagens-dos-dois.png`
8. ok: B aparece em Atendimentos como Mesclado, com o link para A (612 ms): `07-b-mesclado-na-lista.png`, `08-link-para-o-original.png`
9. ok: Estado final no banco: A em atendimento com as mensagens dos dois, B mesclado nele (517 ms)

### Estado final observado

Chamado A retomado:

```json
{
  "status": "in_progress",
  "closure_type": null,
  "assignee": "Atendente1 635617779",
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
        "to": 9,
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
        "from": 9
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
        "to": 9,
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
        "to": "2026-12-12T00:00:41.472446Z",
        "from": null
      },
      "message_ids": {
        "to": [
          8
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
        "to": 9,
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
