# Jornada reply: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T22:10:16.753Z, duração 4 s.

### Passos

1. ok: Preparar setor conectado, atendente, supervisor e um chamado na fila (255 ms)
2. ok: Sem assumir, não há como responder (292 ms): `01-sem-assumir.png`
3. ok: Atendente assume e a caixa de resposta aparece (96 ms)
4. ok: Quem não é o responsável acompanha, mas não responde (224 ms): `02-supervisor-sem-resposta.png`
5. ok: Responsável responde com Enter e a mensagem sai (114 ms): `03-mensagem-enviada.png`
6. ok: Seletor de emojis: busca, insere no cursor e a mensagem sai com o emoji (336 ms): `04-seletor-aberto.png`, `05-emoji-inserido.png`
7. ok: Supervisor vê a resposta na outra janela, sem recarregar (77 ms): `06-supervisor-acompanha.png`
8. ok: Celular do contato confirma a entrega e a leitura (201 ms): `07-mensagem-lida.png`
9. ok: Repetir o envio devolve a mesma mensagem, sem duplicar (134 ms)
10. ok: Pela API, quem não é responsável também é recusado (158 ms)
11. ok: Arquivo com legenda é enviado e fica disponível na conversa (258 ms): `08-arquivo-enviado.png`
12. ok: Número caído: a mensagem falha, sem reenvio automático (416 ms): `09-mensagem-falhou.png`, `10-supervisor-ve-motivo.png`
13. ok: Com o número de volta, o responsável reenvia sem duplicar (184 ms): `11-mensagem-reenviada.png`
14. ok: Estado final no banco (72 ms)

### Estado final observado

Envio repetido:

```json
{
  "http": 200,
  "mesmaMensagem": 18,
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
    "body": "*Atendente1 016754875:*\nSegue o contracheque em anexo.",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "text",
    "status": "sent",
    "body": "*Atendente1 016754875:*\nObrigada❤️",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "document",
    "status": "sent",
    "body": "*Atendente1 016754875:*\nContracheque de outubro",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "text",
    "status": "sent",
    "body": "*Atendente1 016754875:*\nMensagem com o número caído",
    "accepted_by_provider": true
  }
]
```
