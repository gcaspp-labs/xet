# Jornada envio-recarregado: PASSOU

Commit `83fc5ce6dc082f22099587300b578f95954ae36f`, início 2027-01-01T18:27:25.763Z, duração 2 s.

### Passos

1. ok: Preparar setor conectado, atendente e chamado na fila (274 ms)
2. ok: Atendente assume o chamado (317 ms)
3. ok: Recarregar entre a gravação no servidor e a resposta deixa um único balão e não reenvia (447 ms): `01-recarregado-um-balao-enviando.png`, `02-mensagem-enviada-uma-vez.png`
4. ok: Dois envios iguais mantêm dois balões e o não confirmado preserva o Reenviar (625 ms): `03-dois-envios-iguais-apos-recarga.png`, `04-reenvio-confirmado-sem-duplicar.png`
5. ok: Estado final no banco e no provedor (84 ms)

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
    "body": "*Atendente1 045764577:*\nMensagem segurada",
    "status": "sent",
    "client_request_id": "ddeb0be0-40a6-40a0-8d77-ecbea11019a1"
  },
  {
    "body": "*Atendente1 045764577:*\nMesmo texto",
    "status": "sent",
    "client_request_id": "ee9069da-2d4d-4ffb-b0d6-8b4f03abd534"
  },
  {
    "body": "*Atendente1 045764577:*\nMesmo texto",
    "status": "sent",
    "client_request_id": "a6ea70b5-d2f4-4442-acef-3f560d5c613f"
  }
]
```

Envios ao provedor:

```json
3
```
