# Jornada reply: PASSOU

Commit `bc1f5eb5a1b035bac5091deb3209bb794e7e019a`, início 2026-12-15T22:08:59.668Z, duração 9 s.

### Passos

1. ok: Preparar setor conectado, atendente, supervisor e um chamado na fila (640 ms)
2. ok: Sem assumir, não há como responder (762 ms): `01-sem-assumir.png`
3. ok: Atendente assume e a caixa de resposta aparece (204 ms)
4. ok: Quem não é o responsável acompanha, mas não responde (541 ms): `02-supervisor-sem-resposta.png`
5. ok: Responsável responde com Enter e a mensagem sai (297 ms): `03-mensagem-enviada.png`
6. ok: Seletor de emojis: busca, insere no cursor e a mensagem sai com o emoji (768 ms): `04-seletor-aberto.png`, `05-emoji-inserido.png`
7. ok: Supervisor vê a resposta na outra janela, sem recarregar (95 ms): `06-supervisor-acompanha.png`
8. ok: Celular do contato confirma a entrega e a leitura (308 ms): `07-mensagem-lida.png`
9. ok: Repetir o envio devolve a mesma mensagem, sem duplicar (382 ms)
10. ok: Pela API, quem não é responsável também é recusado (369 ms)
11. ok: Arquivo com legenda é enviado e fica disponível na conversa (510 ms): `08-arquivo-enviado.png`
12. ok: Número caído: a mensagem falha, sem reenvio automático (945 ms): `09-mensagem-falhou.png`, `10-supervisor-ve-motivo.png`
13. ok: Com o número de volta, o responsável reenvia sem duplicar (355 ms): `11-mensagem-reenviada.png`
14. ok: Estado final no banco (184 ms)

### Estado final observado

Envio repetido:

```json
{
  "http": 200,
  "mesmaMensagem": 12,
  "linhas": 1
}
```

Resposta indevida pela API:

```json
{
  "http": 403,
  "mensagensAlteradas": 0
}
```

Mensagens do chamado:

```json
[
  {
    "direction": "inbound",
    "origin": "customer",
    "type": "text",
    "status": null,
    "body": "Preciso do contracheque",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "text",
    "status": "read",
    "body": "*Atendente1 539669898:*\nSegue o contracheque em anexo.",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "text",
    "status": "sent",
    "body": "*Atendente1 539669898:*\nObrigada❤️",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "document",
    "status": "sent",
    "body": "*Atendente1 539669898:*\nContracheque de outubro",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "text",
    "status": "sent",
    "body": "*Atendente1 539669898:*\nMensagem com o número caído",
    "accepted_by_provider": true
  }
]
```
