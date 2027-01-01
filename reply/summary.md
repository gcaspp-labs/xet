# Jornada reply: PASSOU

Commit `83fc5ce6dc082f22099587300b578f95954ae36f`, início 2027-01-01T18:31:28.661Z, duração 4 s.

### Passos

1. ok: Preparar setor conectado, atendente, supervisor e um chamado na fila (276 ms)
2. ok: Sem assumir, não há como responder (337 ms): `01-sem-assumir.png`
3. ok: Atendente assume e a caixa de resposta aparece (91 ms)
4. ok: Quem não é o responsável acompanha, mas não responde (247 ms): `02-supervisor-sem-resposta.png`
5. ok: Responsável responde com Enter e a mensagem sai (163 ms): `03-mensagem-enviada.png`
6. ok: Seletor de emojis: busca, insere no cursor e a mensagem sai com o emoji (355 ms): `04-seletor-aberto.png`, `05-emoji-inserido.png`
7. ok: Supervisor vê a resposta na outra janela, sem recarregar (41 ms): `06-supervisor-acompanha.png`
8. ok: Celular do contato confirma a entrega e a leitura (141 ms): `07-mensagem-lida.png`
9. ok: Repetir o envio devolve a mesma mensagem, sem duplicar (158 ms)
10. ok: Pela API, quem não é responsável também é recusado (148 ms)
11. ok: Arquivo com legenda é enviado e fica disponível na conversa (344 ms): `08-arquivo-enviado.png`
12. ok: Número caído: a mensagem falha, sem reenvio automático (506 ms): `09-mensagem-falhou.png`, `10-supervisor-ve-motivo.png`
13. ok: Com o número de volta, o responsável reenvia sem duplicar (245 ms): `11-mensagem-reenviada.png`
14. ok: Estado final no banco (78 ms)

### Estado final observado

Envio repetido:

```json
{
  "http": 200,
  "mesmaMensagem": 4,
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
    "body": "*Atendente1 288662141:*\nSegue o contracheque em anexo.",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "text",
    "status": "sent",
    "body": "*Atendente1 288662141:*\nObrigada❤️",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "document",
    "status": "sent",
    "body": "*Atendente1 288662141:*\nContracheque de outubro",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "text",
    "status": "sent",
    "body": "*Atendente1 288662141:*\nMensagem com o número caído",
    "accepted_by_provider": true
  }
]
```
