# Jornada qa-recarga: PASSOU

Commit `83fc5ce6dc082f22099587300b578f95954ae36f`, início 2027-01-01T18:32:32.285Z, duração 44 s.

### Passos

1. ok: Preparar setor com um atendente (272 ms)
2. ok: Texto gravado no servidor, recarga antes da resposta: um balão Enviando, sem reenvio (4781 ms): `01-texto-recarregado.png`
3. ok: Arquivo com legenda gravado, recarga antes da resposta: um balão (4736 ms): `02-arquivo-recarregado.png`
4. ok: Pedido que não chegou ao servidor: Falhou, sem reenvio automático; Reenviar manda uma vez (12799 ms): `03-nao-chegou-falhou.png`
5. ok: Conteúdo igual a um já enviado não é confundido com ele (491 ms): `04-igual-a-antigo.png`
6. ok: Dois envios iguais, um gravado e um na fila do navegador (4871 ms): `05-gemeas-recarregadas.png`, `06-gemeas-reenviadas.png`
7. ok: Resposta perdida sem recarga depois de gravado: um balão, sem Reenviar (10383 ms): `07-resposta-perdida.png`
8. ok: Gravado, recarregado e depois recusado pelo provedor: Falhou único; Reenviar usa a mesma mensagem (4677 ms): `08-falhou-no-provedor.png`

### Estado final observado

Texto retido:

```json
{
  "posts": 1,
  "linhas": [
    {
      "id": 18,
      "rid": "2b527445-cb9b-481d-a29f-66844f087df0",
      "status": "sent",
      "body": "*Atendente1 352286353:*\nTexto retido"
    }
  ],
  "provedor": 1
}
```

Não chegou:

```json
{
  "mesmoId": "b6a94f10-12d7-409e-9bd7-4df7500159a2",
  "linhas": [
    {
      "id": 20,
      "rid": "b6a94f10-12d7-409e-9bd7-4df7500159a2",
      "status": "sent",
      "body": "*Atendente1 352286353:*\nNunca chegou"
    }
  ]
}
```

Estado final:

```json
{
  "outbound": [
    {
      "id": 18,
      "rid": "2b527445-cb9b-481d-a29f-66844f087df0",
      "status": "sent",
      "body": "*Atendente1 352286353:*\nTexto retido"
    },
    {
      "id": 19,
      "rid": "8dba288f-7a82-448a-908c-046ca16f78a8",
      "status": "sent",
      "body": "*Atendente1 352286353:*\nLegenda retida"
    },
    {
      "id": 20,
      "rid": "b6a94f10-12d7-409e-9bd7-4df7500159a2",
      "status": "sent",
      "body": "*Atendente1 352286353:*\nNunca chegou"
    },
    {
      "id": 21,
      "rid": "83b8ed82-a0be-44eb-84d8-27a78d7c2e9a",
      "status": "sent",
      "body": "*Atendente1 352286353:*\nTexto retido"
    },
    {
      "id": 22,
      "rid": "91721bf6-bb74-4ce6-9312-090798a05cb0",
      "status": "sent",
      "body": "*Atendente1 352286353:*\nGêmeas"
    },
    {
      "id": 23,
      "rid": "0d9f03c9-c7ad-4fd7-b4e1-f0123cca3cb6",
      "status": "sent",
      "body": "*Atendente1 352286353:*\nGêmeas"
    },
    {
      "id": 24,
      "rid": "5fe79c69-0bc3-4b90-b8a6-cc051bb98a1b",
      "status": "sent",
      "body": "*Atendente1 352286353:*\nResposta perdida"
    },
    {
      "id": 25,
      "rid": "5d6b5fbc-ed21-4b53-80e4-284163db51c7",
      "status": "sent",
      "body": "*Atendente1 352286353:*\nVai falhar"
    }
  ],
  "provedor": 8,
  "posts": [
    "/api/tickets/4/messages",
    "/api/tickets/4/messages",
    "/api/tickets/4/messages",
    "/api/tickets/4/messages",
    "/api/tickets/4/messages",
    "/api/tickets/4/messages",
    "/api/tickets/4/messages",
    "/api/tickets/4/messages",
    "/api/tickets/4/messages",
    "/api/tickets/4/messages",
    "/api/messages/25/retry"
  ]
}
```
