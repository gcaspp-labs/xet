# Jornada transfer: PASSOU

Commit `ab6c99e4a400a6d4879700164ddff5fab969bf2b`, início 2026-12-16T01:35:35.924Z, duração 16 s.

### Passos

1. ok: Preparar dois setores conectados, pessoas e dois chamados na fila (1611 ms)
2. ok: Atendente assume o chamado (262 ms)
3. ok: Colega acompanha, sem poder responder nem transferir (643 ms): `01-colega-antes.png`
4. ok: Responsável transfere para o colega e perde a resposta (1529 ms): `02-escolher-destino.png`, `03-depois-de-transferir.png`
5. ok: Novo responsável passa a responder, sem recarregar (327 ms): `04-novo-responsavel-responde.png`
6. ok: Pela API, o responsável anterior é recusado (27 ms)
7. ok: Supervisor transfere o chamado de outra pessoa (1342 ms): `05-supervisor-transferiu.png`
8. ok: Estado final da transferência no banco, com o histórico preservado (318 ms)
9. ok: Responsável assume um segundo chamado para mandar a outro setor (759 ms)
10. ok: Transferência para outro setor é sem formulário e encerra a origem (1312 ms): `06-janela-outro-setor.png`, `07-origem-no-historico.png`
11. ok: Destino recebe na fila, assume e responde (1152 ms): `08-destino-na-fila.png`, `09-destino-responde.png`
12. ok: Estado final da transferência entre setores no banco (350 ms)
13. ok: Chamado de origem abre a ficha só leitura, com o destino na cadeia (524 ms): `10-ficha-origem.png`
14. ok: Destino cancela o chamado novo e a ficha dele traz a origem (1522 ms): `11-ficha-destino-com-origem.png`, `12-ficha-origem-pelo-destino.png`
15. ok: Estado final do destino cancelado no banco (181 ms)

### Estado final observado

Resposta do responsável anterior pela API:

```json
{
  "http": 403
}
```

Chamado transferido:

```json
{
  "status": "in_progress",
  "assignee": "Atendente1 935925309",
  "messages": 2
}
```

Auditoria da transferência:

```json
[
  {
    "action": "ticket_assigned",
    "actor": "Atendente1 935925309",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 11,
        "from": null
      }
    }
  },
  {
    "action": "ticket_transferred_user",
    "actor": "Atendente1 935925309",
    "changes": {
      "assignee_id": {
        "to": 12,
        "from": 11
      }
    }
  },
  {
    "action": "ticket_transferred_user",
    "actor": "Supervisor 935925309",
    "changes": {
      "assignee_id": {
        "to": 11,
        "from": 12
      }
    }
  }
]
```

Origem e destino:

```json
[
  {
    "sector": "Setor 935925309",
    "status": "closed",
    "closure_type": "transferred",
    "previous_ticket_id": null,
    "subject": null,
    "transfer_reason": "Folha de março é com o outro setor.",
    "organization_id": null
  },
  {
    "sector": "Setor 935926621",
    "status": "in_progress",
    "closure_type": null,
    "previous_ticket_id": 5,
    "subject": null,
    "transfer_reason": null,
    "organization_id": null
  }
]
```

Auditoria da origem:

```json
[
  {
    "action": "ticket_assigned",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 11,
        "from": null
      }
    }
  },
  {
    "action": "ticket_transferred_sector",
    "changes": {
      "status": {
        "to": "closed",
        "from": "in_progress"
      },
      "ended_at": {
        "to": "2026-12-16T01:35:46.778308Z",
        "from": null
      },
      "sector_id": {
        "to": 6,
        "from": 5
      },
      "closure_type": {
        "to": "transferred",
        "from": null
      },
      "next_ticket_id": {
        "to": 6,
        "from": null
      },
      "transfer_reason": {
        "to": "Folha de março é com o outro setor.",
        "from": null
      }
    }
  }
]
```

Destino depois do cancelamento:

```json
{
  "status": "closed",
  "closure_type": "cancelled",
  "previous_ticket_id": 5
}
```
