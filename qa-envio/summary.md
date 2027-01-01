# Jornada qa-envio: PASSOU

Commit `b0cb60688e459a0fa146ac9c0cea331745707125`, início 2027-01-01T21:21:08.450Z, duração 5 s.

### Passos

1. ok: Preparar setor com um atendente (264 ms)
2. ok: Gravado e recarregado antes da resposta: um balão, sem novo POST (519 ms): `01-gravado-um-balao.png`
3. ok: Não chegou ao servidor: Falhou; Reenviar usa o mesmo identificador (840 ms): `02-perdido-falhou.png`
4. ok: Dois envios iguais, um gravado e outro na fila do navegador (1143 ms): `03-dois-iguais-apos-recarga.png`, `04-dois-iguais-reenviados.png`
5. ok: Gravado, recarregado e recusado pelo provedor: retry sem duplicar (585 ms): `05-recusado-reenviado.png`
6. ok: Arquivo com legenda, recarga antes da resposta (518 ms): `06-arquivo-um-balao.png`
7. ok: GET legado (sem clientRequestId) após confirmação e status Entregue (441 ms): `07-legado-um-balao-entregue.png`
8. ok: Estado final no banco (71 ms)

### Estado final observado

Reenvio:

```json
{
  "ids": [
    "540b598b-a1e9-43b0-bff2-c22310316969",
    "540b598b-a1e9-43b0-bff2-c22310316969"
  ],
  "linhas": [
    {
      "client_request_id": "540b598b-a1e9-43b0-bff2-c22310316969",
      "status": "sent"
    }
  ]
}
```

Mensagens do chamado:

```json
[
  {
    "direction": "inbound",
    "type": "text",
    "status": null,
    "body": "Bom dia"
  },
  {
    "direction": "outbound",
    "type": "text",
    "status": "sent",
    "body": "*Atendente1 468451705:*\nGravado antes da recarga"
  },
  {
    "direction": "outbound",
    "type": "text",
    "status": "sent",
    "body": "*Atendente1 468451705:*\nPedido perdido"
  },
  {
    "direction": "outbound",
    "type": "text",
    "status": "sent",
    "body": "*Atendente1 468451705:*\nTexto repetido"
  },
  {
    "direction": "outbound",
    "type": "text",
    "status": "sent",
    "body": "*Atendente1 468451705:*\nTexto repetido"
  },
  {
    "direction": "outbound",
    "type": "text",
    "status": "sent",
    "body": "*Atendente1 468451705:*\nRecusado pelo provedor"
  },
  {
    "direction": "outbound",
    "type": "document",
    "status": "sent",
    "body": "*Atendente1 468451705:*\nLegenda do QA"
  },
  {
    "direction": "outbound",
    "type": "text",
    "status": "delivered",
    "body": "*Atendente1 468451705:*\nResposta legada"
  }
]
```
