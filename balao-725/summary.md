# Jornada balao-725: PASSOU

Commit `609f1bbe238d189a1db4d1f122c733f6c428472c`, início 2026-12-09T01:11:35.935Z, duração 4 s.

### Passos

1. ok: Preparar setor, contato cadastrado e chamado assumido (1005 ms)
2. ok: Responsável envia texto, áudio e mensagem pelo celular do setor (228 ms)
3. ok: Chamados: texto sem a linha do nome e áudio com a linha (586 ms): `01-chamados-texto-sem-nome.png`, `02-chamados-audio-com-nome.png`
4. ok: Chamados: "Enviada fora do sistema" continua (97 ms): `03-chamados-celular-do-setor.png`
5. ok: Chamados: cartão de contato enviado continua como está (108 ms): `04-chamados-cartao-de-contato.png`
6. ok: Chamados no tema escuro: texto sem a linha e áudio com a linha (720 ms): `05-chamados-tema-escuro.png`
7. ok: Encerrar o chamado para abrir a ficha em Atendimentos (28 ms)
8. ok: Ficha do encerrado: o balão enviado mantém a linha do nome (351 ms): `06-atendimentos-com-linha-do-nome.png`
9. ok: Estado final no banco (149 ms)

### Estado final observado

Mensagens do chamado:

```json
[
  {
    "direction": "inbound",
    "origin": "customer",
    "type": "text",
    "body": "Preciso de ajuda com o contracheque",
    "author": null
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "text",
    "body": "*Atendente1 695936928:*\nSegue o contracheque.",
    "author": "Atendente1 695936928"
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "audio",
    "body": null,
    "author": "Atendente1 695936928"
  },
  {
    "direction": "outbound",
    "origin": "phone",
    "type": "text",
    "body": "Falei pelo celular do setor",
    "author": null
  },
  {
    "direction": "outbound",
    "origin": "agent",
    "type": "contact",
    "body": null,
    "author": "Atendente1 695936928"
  }
]
```
