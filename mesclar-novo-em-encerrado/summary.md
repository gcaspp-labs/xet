# Jornada mesclar-novo-em-encerrado: PASSOU

Commit `4af2a3a460dfb448d8f12841d5a1ba20f66910ed`, início 2026-12-09T02:32:48.716Z, duração 10 s.

### Passos

1. ok: Preparar setor com de-para, dois encerrados lançáveis e o chamado novo na Fila (2739 ms)
2. ok: O robô reserva os dois encerrados: o último, que a Fila mostra, fica em envio ao 4R (26 ms)
3. ok: A Fila mostra o retorno e o × bloqueia o último encerrado em envio (388 ms): `01-fila-x-enviando-bloqueado.png`
4. ok: Depois do envio, o × mostra o lançamento e mescla sem assumir (517 ms): `02-fila-x-lancado.png`
5. ok: Mesclar sem assumir leva as mensagens para o encerrado, com o aviso (261 ms): `03-destino-com-a-conversa-incorporada.png`
6. ok: O chamado novo aparece em Atendimentos como Mesclado, com o link (411 ms): `04-novo-mesclado-com-link.png`
7. ok: Sem encerrado elegível, a janela do × só oferece cancelar (474 ms): `05-sem-destino-so-cancelar.png`
8. ok: O cliente volta a falar e o atendente assume o chamado novo (675 ms): `06-assumido-com-a-acao.png`
9. ok: A janela marca o último encerrado e bloqueia o outro destino em envio ao 4R (779 ms): `07-destino-enviando-bloqueado.png`
10. ok: Depois do envio, a janela mostra o lançamento, pergunta se edita e mescla com a resolução nova (1269 ms): `08-pergunta-editar-resolucao.png`, `09-edicao-com-a-resolucao-atual.png`
11. ok: O destino abre com a resolução editada, a conversa e o histórico (257 ms): `10-destino-com-resolucao-editada-e-historico.png`
12. ok: Estado final no banco: os dois destinos preservados e nada foi ao 4R nem ao cliente (1388 ms)

### Estado final observado

Destino da Fila preservado, com o fim novo:

```json
{
  "status": "closed",
  "closure_type": "resolved",
  "subject": "Comprovante de rendimentos",
  "resolution": "Comprovante enviado pelo portal.",
  "closed_at": "2026-12-09 02:32:50.68873+00",
  "ended_at": "2026-12-09 02:32:53.176767+00",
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
  "closed_at": "2026-12-09 02:32:50.409133+00",
  "ended_at": "2026-12-09 02:32:57.033511+00",
  "merged_into_ticket_id": null,
  "messages": 3
}
```

Chamados novos mesclados:

```json
[
  {
    "id": 3,
    "protocol": "2026-000003",
    "status": "closed",
    "closure_type": "merged",
    "merged_into_ticket_id": 2,
    "subject": null,
    "resolution": null,
    "messages": 0
  },
  {
    "id": 5,
    "protocol": "2026-000005",
    "status": "closed",
    "closure_type": "merged",
    "merged_into_ticket_id": 1,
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
    "ticket_id": 1,
    "status": "launched",
    "legacy_number": "100001",
    "launched_at": "2026-12-09 02:32:55.848511+00"
  },
  {
    "ticket_id": 2,
    "status": "launched",
    "legacy_number": "100002",
    "launched_at": "2026-12-09 02:32:52.728152+00"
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
    "ticket_id": 1,
    "action": "ticket_assigned",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 3,
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 1,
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
        "to": "2026-12-09T02:32:50.409133Z",
        "from": null
      },
      "module_ids": {
        "to": [
          1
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
    "ticket_id": 2,
    "action": "ticket_assigned",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 3,
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 2,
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
        "to": "2026-12-09T02:32:50.68873Z",
        "from": null
      },
      "module_ids": {
        "to": [
          1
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
    "ticket_id": 3,
    "action": "ticket_merged",
    "changes": {
      "status": {
        "to": "closed",
        "from": "queued"
      },
      "ended_at": {
        "to": "2026-12-09T02:32:53.176767Z",
        "from": null
      },
      "closed_at": {
        "to": "2026-12-09T02:32:53.176767Z",
        "from": null
      },
      "assignee_id": {
        "to": 3,
        "from": null
      },
      "message_ids": {
        "to": [
          3
        ],
        "from": null
      },
      "closed_by_id": {
        "to": 3,
        "from": null
      },
      "closure_type": {
        "to": "merged",
        "from": null
      },
      "merged_into_ticket_id": {
        "to": 2,
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 2,
    "action": "ticket_received_closed_merge",
    "changes": {
      "ended_at": {
        "to": "2026-12-09T02:32:53.176767Z",
        "from": "2026-12-09T02:32:50.68873Z"
      },
      "merged_protocol": {
        "to": "2026-000003",
        "from": null
      },
      "merged_ticket_id": {
        "to": 3,
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 5,
    "action": "ticket_assigned",
    "changes": {
      "status": {
        "to": "in_progress",
        "from": "queued"
      },
      "assignee_id": {
        "to": 3,
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 1,
    "action": "ticket_corrected",
    "changes": {
      "resolution": {
        "to": "Resolvido com o contato e a segunda via enviada por e-mail.",
        "from": "Enviada por e-mail, a pedido da servidora."
      }
    },
    "reason": "Mesclagem do chamado «2026-000005»"
  },
  {
    "ticket_id": 5,
    "action": "ticket_merged",
    "changes": {
      "status": {
        "to": "closed",
        "from": "in_progress"
      },
      "ended_at": {
        "to": "2026-12-09T02:32:57.033511Z",
        "from": null
      },
      "closed_at": {
        "to": "2026-12-09T02:32:57.033511Z",
        "from": null
      },
      "message_ids": {
        "to": [
          5,
          6
        ],
        "from": null
      },
      "closed_by_id": {
        "to": 3,
        "from": null
      },
      "closure_type": {
        "to": "merged",
        "from": null
      },
      "merged_into_ticket_id": {
        "to": 1,
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 1,
    "action": "ticket_received_closed_merge",
    "changes": {
      "ended_at": {
        "to": "2026-12-09T02:32:57.033511Z",
        "from": "2026-12-09T02:32:50.409133Z"
      },
      "merged_protocol": {
        "to": "2026-000005",
        "from": null
      },
      "merged_ticket_id": {
        "to": 5,
        "from": null
      }
    },
    "reason": null
  }
]
```
