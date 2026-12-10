# Jornada reply: PASSOU

Commit `73a86c21467ceb11625d9c7043fe87329b393477`, início 2026-12-10T10:00:33.815Z, duração 7 s.

### Passos

1. ok: Preparar setor conectado, atendente, supervisor e um chamado na fila (467 ms)
2. ok: Sem assumir, não há como responder (618 ms): `01-sem-assumir.png`
3. ok: Atendente assume e a caixa de resposta aparece (243 ms)
4. ok: Quem não é o responsável acompanha, mas não responde (405 ms): `02-supervisor-sem-resposta.png`
5. ok: Responsável responde com Enter e a mensagem sai (267 ms): `03-mensagem-enviada.png`
6. ok: Seletor de emojis: busca, insere no cursor e a mensagem sai com o emoji (695 ms): `04-seletor-aberto.png`, `05-emoji-inserido.png`
7. ok: Supervisor vê a resposta na outra janela, sem recarregar (78 ms): `06-supervisor-acompanha.png`
8. ok: Celular do contato confirma a entrega e a leitura (189 ms): `07-mensagem-lida.png`
9. ok: Repetir o envio devolve a mesma mensagem, sem duplicar (277 ms)
10. ok: Pela API, quem não é responsável também é recusado (304 ms)
11. ok: Arquivo com legenda é enviado e fica disponível na conversa (486 ms): `08-arquivo-enviado.png`
12. ok: Número caído: a mensagem falha, sem reenvio automático (687 ms): `09-mensagem-falhou.png`, `10-supervisor-ve-motivo.png`
13. ok: Com o número de volta, o responsável reenvia sem duplicar (269 ms): `11-mensagem-reenviada.png`
14. ok: Estado final no banco (134 ms)

### Estado final observado

Envio repetido:

```json
{
  "http": 200,
  "mesmaMensagem": 6,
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
    "body": "*Atendente1 833815824:*\nSegue o contracheque em anexo.",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "text",
    "status": "sent",
    "body": "*Atendente1 833815824:*\nObrigada❤️",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "document",
    "status": "sent",
    "body": "*Atendente1 833815824:*\nContracheque de outubro",
    "accepted_by_provider": true
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "text",
    "status": "sent",
    "body": "*Atendente1 833815824:*\nMensagem com o número caído",
    "accepted_by_provider": true
  }
]
```
