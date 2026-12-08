# Jornada mesclar-novo-em-encerrado: PASSOU

Commit `30412349668d175eb3057884afae99a975151d8a`, início 2026-12-08T01:36:27.676Z, duração 8 s.

### Passos

1. ok: Preparar setor com de-para, dois encerrados lançáveis e o chamado novo na Fila (1782 ms)
2. ok: O robô reserva os dois encerrados: o último, que a Fila mostra, fica em envio ao 4R (91 ms)
3. ok: A Fila mostra o retorno e o × bloqueia o último encerrado em envio (389 ms): `01-fila-x-enviando-bloqueado.png`
4. ok: Depois do envio, o × mostra o lançamento e mescla sem assumir (499 ms): `02-fila-x-lancado.png`
5. ok: Mesclar sem assumir leva as mensagens para o encerrado, com o aviso (209 ms): `03-destino-com-a-conversa-incorporada.png`
6. ok: O chamado novo aparece em Atendimentos como Mesclado, com o link (430 ms): `04-novo-mesclado-com-link.png`
7. ok: Sem encerrado elegível, a janela do × só oferece cancelar (487 ms): `05-sem-destino-so-cancelar.png`
8. ok: O cliente volta a falar e o atendente assume o chamado novo (479 ms): `06-assumido-com-a-acao.png`
9. ok: A janela marca o último encerrado e bloqueia o outro destino em envio ao 4R (672 ms): `07-destino-enviando-bloqueado.png`
10. ok: Depois do envio, a janela mostra o lançamento, pergunta se edita e mescla com a resolução nova (813 ms): `08-pergunta-editar-resolucao.png`, `09-edicao-com-a-resolucao-atual.png`
11. ok: O destino abre com a resolução editada, a conversa e o histórico (252 ms): `10-destino-com-resolucao-editada-e-historico.png`
12. ok: Estado final no banco: os dois destinos preservados e nada foi ao 4R nem ao cliente (827 ms)

### Estado final observado

Destino da Fila preservado, com o fim novo:

```json
{
  "status": "closed",
  "closure_type": "resolved",
  "subject": "Comprovante de rendimentos",
  "resolution": "Comprovante enviado pelo portal.",
  "closed_at": "2026-12-08 01:36:29.056392+00",
  "ended_at": "2026-12-08 01:36:31.159545+00",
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
  "closed_at": "2026-12-08 01:36:28.879453+00",
  "ended_at": "2026-12-08 01:36:34.305646+00",
  "merged_into_ticket_id": null,
  "messages": 3
}
```

Chamados novos mesclados:

```json
[
  {
    "id": 11,
    "protocol": "2026-000011",
    "status": "closed",
    "closure_type": "merged",
    "merged_into_ticket_id": 10,
    "subject": null,
    "resolution": null,
    "messages": 0
  },
  {
    "id": 13,
    "protocol": "2026-000013",
    "status": "closed",
    "closure_type": "merged",
    "merged_into_ticket_id": 9,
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
    "ticket_id": 9,
    "status": "launched",
    "legacy_number": "100009",
    "launched_at": "2026-12-08 01:36:33.559828+00"
  },
  {
    "ticket_id": 10,
    "status": "launched",
    "legacy_number": "100010",
    "launched_at": "2026-12-08 01:36:30.780057+00"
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
    "ticket_id": 9,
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
    },
    "reason": null
  },
  {
    "ticket_id": 9,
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
        "to": "2026-12-08T01:36:28.879453Z",
        "from": null
      },
      "module_ids": {
        "to": [
          5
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
    "ticket_id": 10,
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
    },
    "reason": null
  },
  {
    "ticket_id": 10,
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
        "to": "2026-12-08T01:36:29.056392Z",
        "from": null
      },
      "module_ids": {
        "to": [
          5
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
    "ticket_id": 11,
    "action": "ticket_merged",
    "changes": {
      "status": {
        "to": "closed",
        "from": "queued"
      },
      "ended_at": {
        "to": "2026-12-08T01:36:31.159545Z",
        "from": null
      },
      "closed_at": {
        "to": "2026-12-08T01:36:31.159545Z",
        "from": null
      },
      "assignee_id": {
        "to": 9,
        "from": null
      },
      "message_ids": {
        "to": [
          12
        ],
        "from": null
      },
      "closed_by_id": {
        "to": 9,
        "from": null
      },
      "closure_type": {
        "to": "merged",
        "from": null
      },
      "merged_into_ticket_id": {
        "to": 10,
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 10,
    "action": "ticket_received_closed_merge",
    "changes": {
      "ended_at": {
        "to": "2026-12-08T01:36:31.159545Z",
        "from": "2026-12-08T01:36:29.056392Z"
      },
      "merged_protocol": {
        "to": "2026-000011",
        "from": null
      },
      "merged_ticket_id": {
        "to": 11,
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 13,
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
    },
    "reason": null
  },
  {
    "ticket_id": 9,
    "action": "ticket_corrected",
    "changes": {
      "resolution": {
        "to": "Resolvido com o contato e a segunda via enviada por e-mail.",
        "from": "Enviada por e-mail, a pedido da servidora."
      }
    },
    "reason": "Mesclagem do chamado «2026-000013»"
  },
  {
    "ticket_id": 13,
    "action": "ticket_merged",
    "changes": {
      "status": {
        "to": "closed",
        "from": "in_progress"
      },
      "ended_at": {
        "to": "2026-12-08T01:36:34.305646Z",
        "from": null
      },
      "closed_at": {
        "to": "2026-12-08T01:36:34.305646Z",
        "from": null
      },
      "message_ids": {
        "to": [
          14,
          15
        ],
        "from": null
      },
      "closed_by_id": {
        "to": 9,
        "from": null
      },
      "closure_type": {
        "to": "merged",
        "from": null
      },
      "merged_into_ticket_id": {
        "to": 9,
        "from": null
      }
    },
    "reason": null
  },
  {
    "ticket_id": 9,
    "action": "ticket_received_closed_merge",
    "changes": {
      "ended_at": {
        "to": "2026-12-08T01:36:34.305646Z",
        "from": "2026-12-08T01:36:28.879453Z"
      },
      "merged_protocol": {
        "to": "2026-000013",
        "from": null
      },
      "merged_ticket_id": {
        "to": 13,
        "from": null
      }
    },
    "reason": null
  }
]
```
