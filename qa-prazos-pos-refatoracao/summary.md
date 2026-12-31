# Jornada qa-prazos-pos-refatoracao: PASSOU

Commit `533d1f626a2b8c7361ea63ffe28c747416765989`, início 2026-12-31T16:55:29.027Z, duração 10 s.

### Passos

1. ok: Preparar setor conectado (296 ms)
2. ok: Duas mensagens de clientes chegam (19 ms)
3. ok: Atendente assume o outro chamado e o de Maria e envia mensagens (781 ms)
4. ok: Menu aberto atravessa 15 minutos e 48 horas (382 ms): `01-menu-antes-15min.png`, `02-menu-no-limite-15min.png`, `03-menu-no-limite-48h.png`
5. ok: Janela desabilita aos 2 dias, reaberta continua; fechar limpa (1681 ms): `04-janela-antes-48h.png`, `05-janela-no-limite-48h.png`
6. ok: Aba oculta e retomada: menu e janela recalculam (1124 ms): `06-menu-aba-retomada.png`, `07-janela-aba-retomada.png`
7. ok: Trocar de chamado com a janela aberta remove o temporizador (1031 ms): `08-outro-chamado-sem-janela.png`
8. ok: Confirmação em curso atravessa o prazo sem duplicar nem fechar (1190 ms): `09-confirmacao-em-curso-apos-prazo.png`, `10-confirmacao-concluida.png`
9. ok: Menu aberto em mensagem em envio passa a enviada ao vivo (1010 ms): `11-menu-em-envio.png`, `12-menu-envio-concluido.png`
10. ok: Mensagem com falha: sem excluir para todos e sem temporizador (1133 ms): `13-menu-falha.png`, `14-janela-falha.png`
11. ok: Falha local (não chegou ao servidor): só excluir para mim (1077 ms): `15-janela-falha-local.png`
12. ok: Estado final no banco (60 ms)

### Estado final observado

Mensagens:

```json
[
  {
    "body": "*Atendente1 113874778:*\nSegue o boleto de outubro",
    "status": "sent",
    "deletion_scope": null
  },
  {
    "body": "*Atendente1 113874778:*\nMensagem enviada por engano",
    "status": "sent",
    "deletion_scope": "local"
  },
  {
    "body": "*Atendente1 118929422:*\nSegue o boleto de outubro",
    "status": "sent",
    "deletion_scope": "everyone"
  },
  {
    "body": "*Atendente1 118929422:*\nMensagem por engano",
    "status": "sent",
    "deletion_scope": "local"
  },
  {
    "body": "*Atendente1 121588869:*\nSegue o boleto de outubro",
    "status": "sent",
    "deletion_scope": "local"
  },
  {
    "body": "*Atendente1 124754772:*\nSegue o contracheque em anexo.",
    "status": "read",
    "deletion_scope": null
  },
  {
    "body": "*Atendente1 124754772:*\nObrigada❤️",
    "status": "sent",
    "deletion_scope": null
  },
  {
    "body": "*Atendente1 124754772:*\nContracheque de outubro",
    "status": "sent",
    "deletion_scope": null
  },
  {
    "body": "*Atendente1 124754772:*\nMensagem com o número caído",
    "status": "sent",
    "deletion_scope": null
  },
  {
    "body": "*Atendente1 129028676:*\nEnvio um",
    "status": "sent",
    "deletion_scope": null
  },
  {
    "body": "*Atendente1 129028676:*\nEnvio dois",
    "status": "sent",
    "deletion_scope": null
  },
  {
    "body": "*Atendente1 129028676:*\nEnvio tres",
    "status": "sent",
    "deletion_scope": null
  },
  {
    "body": "*Atendente1 129028676:*\nEnvio quatro",
    "status": "sent",
    "deletion_scope": "everyone"
  },
  {
    "body": "*Atendente1 129028676:*\nEnvio retido",
    "status": "sent",
    "deletion_scope": null
  },
  {
    "body": "*Atendente1 129028676:*\nEnvio falho",
    "status": "failed",
    "deletion_scope": null
  }
]
```

Temporizadores de prazo pendentes:

```json
[
  {
    "label": "menu aberto",
    "temporizadores": 1
  },
  {
    "label": "segundo prazo reagendado",
    "temporizadores": 1
  },
  {
    "label": "sem prazo restante",
    "temporizadores": 0
  },
  {
    "label": "menu aberto (só 48 h restante)",
    "temporizadores": 1
  },
  {
    "label": "menu fechado",
    "temporizadores": 0
  },
  {
    "label": "janela aberta",
    "temporizadores": 1
  },
  {
    "label": "janela aberta antes de trocar",
    "temporizadores": 1
  },
  {
    "label": "trocou de chamado",
    "temporizadores": 0
  },
  {
    "label": "menu de mensagem com falha",
    "temporizadores": 0
  },
  {
    "label": "janela de mensagem com falha",
    "temporizadores": 0
  }
]
```

Requisições de ação:

```json
[
  "POST /api/messages/19/delete"
]
```
