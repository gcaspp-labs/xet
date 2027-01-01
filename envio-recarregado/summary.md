# Jornada envio-recarregado: PASSOU

Commit `4e0e26f4b00af7f518e36b44205b8ff5ff1718b9`, início 2027-01-01T20:13:27.609Z, duração 2 s.

### Passos

1. ok: Preparar setor conectado, atendente e chamado na fila (248 ms)
2. ok: Atendente assume o chamado (340 ms)
3. ok: Recarregar entre a gravação no servidor e a resposta deixa um único balão e não reenvia (444 ms): `01-recarregado-um-balao-enviando.png`, `02-mensagem-enviada-uma-vez.png`
4. ok: Dois envios iguais mantêm dois balões e o não confirmado preserva o Reenviar (656 ms): `03-dois-envios-iguais-apos-recarga.png`, `04-reenvio-confirmado-sem-duplicar.png`
5. ok: Estado final no banco e no provedor (77 ms)

### Estado final observado

Mensagens do chamado:

```json
[
  {
    "body": "Preciso de ajuda",
    "status": null,
    "client_request_id": null
  },
  {
    "body": "*Atendente1 407610780:*\nMensagem segurada",
    "status": "sent",
    "client_request_id": "8a39c5ec-b2d8-480d-9dcf-9251669a5147"
  },
  {
    "body": "*Atendente1 407610780:*\nMesmo texto",
    "status": "sent",
    "client_request_id": "170abf88-e8ba-43d9-8cc2-6b7f8f2091e4"
  },
  {
    "body": "*Atendente1 407610780:*\nMesmo texto",
    "status": "sent",
    "client_request_id": "00fb8d84-c949-4716-88d9-432491b1b928"
  }
]
```

Envios ao provedor:

```json
3
```
