# Jornada outbox-662: PASSOU

Commit `a441a4c893ba1880360bb5591c34b7b92ab52ece`, início 2026-12-07T19:52:45.819Z, duração 6 s.

### Passos

1. ok: Preparar setor conectado, atendente e um chamado na fila (745 ms)
2. ok: Abrir e assumir o chamado (528 ms)
3. ok: Dois Enteres seguidos limpam a caixa e mostram dois "Enviando" (2448 ms): `01-duas-mensagens-enviando.png`
4. ok: A falha fica no balão, com Reenviar, e sobrevive à recarga (751 ms): `02-falha-no-balao.png`, `03-falha-depois-de-recarregar.png`
5. ok: Reenviar usa o mesmo identificador e não duplica (217 ms): `04-reenviada.png`
6. ok: Estado final no banco (144 ms)

### Estado final observado

Dois envios:

```json
{
  "identificadores": [
    "f0aeb7cc-9cd2-4771-957b-1e036b8fb68b",
    "a4542bfd-9a56-49d6-b3e5-6af10c6336e5",
    "5e96a90e-8554-4501-b25a-1501e30b468b",
    "5e96a90e-8554-4501-b25a-1501e30b468b"
  ],
  "ordem": [
    "primeira",
    "segunda"
  ]
}
```

Mensagens do chamado:

```json
[
  {
    "client_request_id": null,
    "direction": "inbound",
    "status": null,
    "body": "Olá"
  },
  {
    "client_request_id": "f0aeb7cc-9cd2-4771-957b-1e036b8fb68b",
    "direction": "outbound",
    "status": "sent",
    "body": "*Atendente1 165819576:*\nPrimeira da fila"
  },
  {
    "client_request_id": "a4542bfd-9a56-49d6-b3e5-6af10c6336e5",
    "direction": "outbound",
    "status": "sent",
    "body": "*Atendente1 165819576:*\nSegunda da fila"
  },
  {
    "client_request_id": "5e96a90e-8554-4501-b25a-1501e30b468b",
    "direction": "outbound",
    "status": "sent",
    "body": "*Atendente1 165819576:*\nTexto que falha"
  }
]
```
