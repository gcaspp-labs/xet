# Jornada envio-recarregado: PASSOU

Commit `b0cb60688e459a0fa146ac9c0cea331745707125`, início 2027-01-01T21:15:01.132Z, duração 2 s.

### Passos

1. ok: Preparar setor conectado, atendente e chamado na fila (278 ms)
2. ok: Atendente assume o chamado (358 ms)
3. ok: Recarregar entre a gravação no servidor e a resposta deixa um único balão e não reenvia (451 ms): `01-recarregado-um-balao-enviando.png`, `02-mensagem-enviada-uma-vez.png`
4. ok: Dois envios iguais mantêm dois balões e o não confirmado preserva o Reenviar (634 ms): `03-dois-envios-iguais-apos-recarga.png`, `04-reenvio-confirmado-sem-duplicar.png`
5. ok: Estado final no banco e no provedor (59 ms)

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
    "body": "*Atendente1 101133165:*\nMensagem segurada",
    "status": "sent",
    "client_request_id": "18c3c74d-fada-4f93-9f9a-74b3529abcfd"
  },
  {
    "body": "*Atendente1 101133165:*\nMesmo texto",
    "status": "sent",
    "client_request_id": "9d2d4a98-363a-4f28-baf4-d7326a8217c3"
  },
  {
    "body": "*Atendente1 101133165:*\nMesmo texto",
    "status": "sent",
    "client_request_id": "710eb190-620e-4c25-aef0-043e1cce96c0"
  }
]
```

Envios ao provedor:

```json
3
```
