# Jornada mesclar-chamado-novo-em-pendente: PASSOU

Commit `bdc56dea881fdca3b3386a19304fc5b23473f4cf`, início 2026-12-16T10:28:52.707Z, duração 7 s.

### Passos

1. ok: Preparar setor com um atendente e módulo (644 ms)
2. ok: Contato com pendente recebeu nova mensagem e o chamado novo está na Fila (243 ms)
3. ok: O × da Fila mostra o pendente como último destino (250 ms): `01-x-mostra-pendente.png`
4. ok: Mesclar pelo × mantém o pendente pendente, com as mensagens e o aviso (321 ms): `02-pendente-com-conversa-mesclada.png`
5. ok: O pendente segue em Pendentes com o mesmo motivo (222 ms): `03-pendente-segue-em-pendentes.png`
6. ok: O chamado novo aparece em Atendimentos como Mesclado com o link do pendente (348 ms): `04-atendimentos-chamado-mesclado-no-pendente.png`
7. ok: Contato com encerrado e pendente: o menu lista os dois com o mais novo marcado (2092 ms): `05-menu-lista-encerrado-e-pendente.png`, `06-menu-mesclou-sem-editar-resolucao.png`
8. ok: Estado final no banco (790 ms)

### Estado final observado

Pendente A continua pendente com o mesmo motivo; chamado novo mesclado nele:

```json
[
  {
    "protocol": "2026-000017",
    "status": "pending",
    "pending_reason": "Aguardando retorno do órgão",
    "merged_into": null,
    "merged_into_status": null
  },
  {
    "protocol": "2026-000018",
    "status": "closed",
    "pending_reason": null,
    "merged_into": "2026-000017",
    "merged_into_status": "pending"
  }
]
```

Auditoria do pendente e do chamado novo:

```json
[
  {
    "protocol": "2026-000017",
    "action": "ticket_assigned"
  },
  {
    "protocol": "2026-000017",
    "action": "ticket_pending"
  },
  {
    "protocol": "2026-000018",
    "action": "ticket_merged"
  },
  {
    "protocol": "2026-000017",
    "action": "ticket_received_pending_merge"
  }
]
```
