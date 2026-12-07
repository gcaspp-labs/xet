# Jornada mesclar-novo-em-encerrado: PASSOU

Commit `93cf92f05ff97d07e1aa3711eb0dcd74f0bceaa0`, início 2026-12-07T20:40:33.219Z, duração 10 s.

### Passos

1. ok: Preparar setor com de-para, dois encerrados lançáveis e o chamado novo na Fila (3091 ms)
2. ok: O robô reserva os dois encerrados: o último, que a Fila mostra, fica em envio ao 4R (33 ms)
3. ok: A Fila mostra o retorno e o × bloqueia o último encerrado em envio (515 ms): `01-fila-x-enviando-bloqueado.png`
4. ok: Depois do envio, o × mostra o lançamento e mescla sem assumir (597 ms): `02-fila-x-lancado.png`
5. ok: Mesclar sem assumir leva as mensagens para o encerrado, com o aviso (241 ms): `03-destino-com-a-conversa-incorporada.png`
6. ok: O chamado novo aparece em Atendimentos como Mesclado, com o link (404 ms): `04-novo-mesclado-com-link.png`
7. ok: Sem encerrado elegível, a janela do × só oferece cancelar (457 ms): `05-sem-destino-so-cancelar.png`
8. ok: O cliente volta a falar e o atendente assume o chamado novo (642 ms): `06-assumido-com-a-acao.png`
9. ok: A janela marca o último encerrado e bloqueia o outro destino em envio ao 4R (630 ms): `07-destino-enviando-bloqueado.png`
10. ok: Depois do envio, a janela mostra o lançamento, pergunta se edita e mescla com a resolução nova (983 ms): `08-pergunta-editar-resolucao.png`, `09-edicao-com-a-resolucao-atual.png`
11. ok: O destino abre com a resolução editada, a conversa e o histórico (285 ms): `10-destino-com-resolucao-editada-e-historico.png`
12. ok: Estado final no banco: os dois destinos preservados e nada foi ao 4R nem ao cliente (1574 ms)

### Estado final observado

Destino da Fila preservado, com o fim novo:

```json
{
  "status": "closed",
  "closure_type": "resolved",
  "subject": "Comprovante de rendimentos",
  "resolution": "Comprovante enviado pelo portal.",
  "closed_at": "2026-12-07 20:40:35.467624+00",
  "ended_at": "2026-12-07 20:40:38.326174+00",
  "merged_into_ticket_id": null,
  "messages": 2
}
```

Destino depois de assumir, com a resolução editada e o fim novo:

```json
{
  "status": "closed",
  "closure_type": "resolved",
  "subject": "Segunda via do contracheque de março",
  "resolution": "Resolvido com o contato e a segunda via enviada por e-mail.",
  "closed_at": "2026-12-07 20:40:35.184275+00",
  "ended_at": "2026-12-07 20:40:41.705454+00",
  "merged_into_ticket_id": null,
  "messages": 3
}
```

Chamados novos mesclados:

```json
[
  {
    "id": 8,
    "protocol": "2026-000008",
    "status": "closed",
    "closure_type": "merged",
    "merged_into_ticket_id": 7,
    "subject": null,
    "resolution": null,
    "messages": 0
  },
  {
    "id": 10,
    "protocol": "2026-000010",
    "status": "closed",
    "closure_type": "merged",
    "merged_into_ticket_id": 6,
    "subject": null,
    "resolution": null,
    "messages": 0
  }
]
```

Lançamentos preservados; nenhum criado para os chamados novos:

```json
[
  {
    "ticket_id": 6,
    "status": "launched",
    "legacy_number": "100006",
    "launched_at": "2026-12-07 20:40:40.80503+00"
  },
  {
    "ticket_id": 7,
    "status": "launched",
    "legacy_number": "100007",
    "launched_at": "2026-12-07 20:40:37.836086+00"
  }
]
```

Nenhuma mensagem enviada ao cliente:

```json
{
  "n": 0
}
```

Auditoria da mesclagem e da edição da resolução:

```json
[
  {
    "ticket_id": 6,
    "action": "ticket_assigned",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 5,
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 6,
    "action": "ticket_closed",
    "changes": {
      "status": {
        "to": "closed",
        "from": "in_progress"
      },
      "subject": {
        "to": "Segunda via do contracheque de março",
        "from": null
      },
      "ended_at": {
        "to": "2026-12-07T20:40:35.184275Z",
        "from": null
      },
      "module_ids": {
        "to": [
          2
        ],
        "from": []
      },
      "resolution": {
        "to": "Enviada por e-mail, a pedido da servidora.",
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 7,
    "action": "ticket_assigned",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 5,
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 7,
    "action": "ticket_closed",
    "changes": {
      "status": {
        "to": "closed",
        "from": "in_progress"
      },
      "subject": {
        "to": "Comprovante de rendimentos",
        "from": null
      },
      "ended_at": {
        "to": "2026-12-07T20:40:35.467624Z",
        "from": null
      },
      "module_ids": {
        "to": [
          2
        ],
        "from": []
      },
      "resolution": {
        "to": "Comprovante enviado pelo portal.",
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 8,
    "action": "ticket_merged",
    "changes": {
      "status": {
        "to": "closed",
        "from": "queued"
      },
      "ended_at": {
        "to": "2026-12-07T20:40:38.326174Z",
        "from": null
      },
      "closed_at": {
        "to": "2026-12-07T20:40:38.326174Z",
        "from": null
      },
      "assignee_id": {
        "to": 5,
        "from": null
      },
      "message_ids": {
        "to": [
          9
        ],
        "from": null
      },
      "closed_by_id": {
        "to": 5,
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
    },
    "reason": null
  },
  {
    "ticket_id": 7,
    "action": "ticket_received_closed_merge",
    "changes": {
      "ended_at": {
        "to": "2026-12-07T20:40:38.326174Z",
        "from": "2026-12-07T20:40:35.467624Z"
      },
      "merged_protocol": {
        "to": "2026-000008",
        "from": null
      },
      "merged_ticket_id": {
        "to": 8,
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 10,
    "action": "ticket_assigned",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 5,
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 6,
    "action": "ticket_corrected",
    "changes": {
      "resolution": {
        "to": "Resolvido com o contato e a segunda via enviada por e-mail.",
        "from": "Enviada por e-mail, a pedido da servidora."
      }
    },
    "reason": "Mesclagem do chamado «2026-000010»"
  },
  {
    "ticket_id": 10,
    "action": "ticket_merged",
    "changes": {
      "status": {
        "to": "closed",
        "from": "in_progress"
      },
      "ended_at": {
        "to": "2026-12-07T20:40:41.705454Z",
        "from": null
      },
      "closed_at": {
        "to": "2026-12-07T20:40:41.705454Z",
        "from": null
      },
      "message_ids": {
        "to": [
          11,
          12
        ],
        "from": null
      },
      "closed_by_id": {
        "to": 5,
        "from": null
      },
      "closure_type": {
        "to": "merged",
        "from": null
      },
      "merged_into_ticket_id": {
        "to": 6,
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 6,
    "action": "ticket_received_closed_merge",
    "changes": {
      "ended_at": {
        "to": "2026-12-07T20:40:41.705454Z",
        "from": "2026-12-07T20:40:35.184275Z"
      },
      "merged_protocol": {
        "to": "2026-000010",
        "from": null
      },
      "merged_ticket_id": {
        "to": 10,
        "from": null
      }
    },
    "reason": null
  }
]
```
