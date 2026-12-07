# Jornada mesclar-novo-em-encerrado: PASSOU

Commit `77f722ce95b7f915ed181035b30efdb0987b655f`, início 2026-12-07T19:59:49.424Z, duração 15 s.

### Passos

1. ok: Preparar setor com de-para, dois encerrados lançáveis e o chamado novo na Fila (2166 ms)
2. ok: A Fila mostra o retorno e o × abre o último encerrado do contato (509 ms): `01-fila-x-ultimo-encerrado.png`
3. ok: Mesclar sem assumir leva as mensagens para o encerrado, com o aviso (259 ms): `02-destino-com-a-conversa-incorporada.png`
4. ok: O chamado novo aparece em Atendimentos como Mesclado, com o link (464 ms): `03-novo-mesclado-com-link.png`
5. ok: Sem encerrado elegível, a janela do × só oferece cancelar (448 ms): `04-sem-destino-so-cancelar.png`
6. ok: O robô pega o lançamento do mais antigo e o cliente volta a falar; o atendente assume o novo (451 ms): `05-assumido-com-a-acao.png`
7. ok: A janela marca o último encerrado e bloqueia o destino em envio ao 4R (893 ms): `06-destino-enviando-bloqueado.png`
8. ok: Depois do envio, a janela mostra o lançamento, pergunta se edita e mescla com a resolução nova (1069 ms): `07-pergunta-editar-resolucao.png`, `08-edicao-com-a-resolucao-atual.png`
9. ok: O destino abre com a resolução editada, a conversa e o histórico (295 ms): `09-destino-com-resolucao-editada-e-historico.png`
10. ok: Estado final no banco: os dois destinos preservados e nada foi ao 4R nem ao cliente (995 ms)

### Estado final observado

Destino da Fila preservado, com o fim novo:

```json
{
  "status": "closed",
  "closure_type": "resolved",
  "subject": "Comprovante de rendimentos",
  "resolution": "Comprovante enviado pelo portal.",
  "closed_at": "2026-12-07 19:59:51.5007+00",
  "ended_at": "2026-12-07 19:59:58.925755+00",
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
  "closed_at": "2026-12-07 19:59:51.306234+00",
  "ended_at": "2026-12-07 20:00:02.525389+00",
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
    "launched_at": "2026-12-07 20:00:01.555608+00"
  },
  {
    "ticket_id": 2,
    "status": "pending",
    "legacy_number": null,
    "launched_at": null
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
        "to": "2026-12-07T19:59:51.306234Z",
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
        "to": "2026-12-07T19:59:51.5007Z",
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
        "to": "2026-12-07T19:59:58.925755Z",
        "from": null
      },
      "closed_at": {
        "to": "2026-12-07T19:59:58.925755Z",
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
        "to": "2026-12-07T19:59:58.925755Z",
        "from": "2026-12-07T19:59:51.5007Z"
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
        "to": "2026-12-07T20:00:02.525389Z",
        "from": null
      },
      "closed_at": {
        "to": "2026-12-07T20:00:02.525389Z",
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
        "to": "2026-12-07T20:00:02.525389Z",
        "from": "2026-12-07T19:59:51.306234Z"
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
