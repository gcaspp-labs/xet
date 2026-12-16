# Jornada mesclar-chamado-novo-em-pendente: PASSOU

Commit `abe791752ace390be7146ea825c48b878dd8029d`, início 2026-12-16T10:35:38.501Z, duração 7 s.

### Passos

1. ok: Preparar setor com um atendente e módulo (674 ms)
2. ok: Contato com pendente recebeu nova mensagem e o chamado novo está na Fila (258 ms)
3. ok: O × da Fila mostra o pendente como último destino (256 ms): `01-x-mostra-pendente.png`
4. ok: Mesclar pelo × mantém o pendente pendente, com as mensagens e o aviso (317 ms): `02-pendente-com-conversa-mesclada.png`
5. ok: O pendente segue em Pendentes com o mesmo motivo (214 ms): `03-pendente-segue-em-pendentes.png`
6. ok: O chamado novo aparece em Atendimentos como Mesclado com o link do pendente (312 ms): `04-atendimentos-chamado-mesclado-no-pendente.png`
7. ok: Contato com encerrado e pendente: o menu lista os dois com o mais novo marcado (2063 ms): `05-menu-lista-encerrado-e-pendente.png`, `06-menu-mesclou-sem-editar-resolucao.png`
8. ok: Estado final no banco (814 ms)

### Estado final observado

Pendente A continua pendente com o mesmo motivo; chamado novo mesclado nele:

```json
[
  {
    "protocol": "2026-000012",
    "status": "pending",
    "pending_reason": "Aguardando retorno do órgão",
    "merged_into": null,
    "merged_into_status": null
  },
  {
    "protocol": "2026-000013",
    "status": "closed",
    "pending_reason": null,
    "merged_into": "2026-000012",
    "merged_into_status": "pending"
  }
]
```

Auditoria do pendente e do chamado novo:

```json
[
  {
    "protocol": "2026-000012",
    "action": "ticket_assigned"
  },
  {
    "protocol": "2026-000012",
    "action": "ticket_pending"
  },
  {
    "protocol": "2026-000013",
    "action": "ticket_merged"
  },
  {
    "protocol": "2026-000012",
    "action": "ticket_received_pending_merge"
  }
]
```
