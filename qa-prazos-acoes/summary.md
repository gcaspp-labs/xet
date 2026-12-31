# Jornada qa-prazos-acoes: PASSOU

Commit `d0869f0b34607943def5cfb83fcc650494bf70f7`, início 2026-12-31T16:25:05.116Z, duração 9 s.

### Passos

1. ok: Menu mantido aberto atravessa 15 minutos e depois 48 horas (1180 ms): `01-menu-antes-15min.png`, `02-menu-no-limite-15min.png`, `03-menu-no-limite-48h.png`
2. ok: Janela no limite de 48 horas; fechar e reabrir mantém desabilitado (1567 ms): `04-janela-antes-48h.png`, `05-janela-no-limite-48h.png`
3. ok: Aba suspensa com a janela aberta atualiza ao voltar (1232 ms): `06-janela-aba-retomada.png`
4. ok: Confirmação em curso atravessa o prazo sem duplicar nem fechar (1332 ms): `07-confirmacao-em-curso-apos-prazo.png`, `08-confirmacao-concluida.png`
5. ok: Temporizador é removido ao fechar, trocar de mensagem e de chamado (1898 ms): `09-outro-chamado-sem-janela.png`
6. ok: Estado final no banco (79 ms)

### Estado final observado

Requisições de ação:

```json
[
  "POST /api/messages/62/delete"
]
```

Temporizadores de prazo pendentes:

```json
[
  {
    "label": "menu da mensagem 1 aberto",
    "temporizadores": 1
  },
  {
    "label": "menu fechado",
    "temporizadores": 0
  },
  {
    "label": "menu da mensagem 2 aberto",
    "temporizadores": 1
  },
  {
    "label": "janela aberta",
    "temporizadores": 1
  },
  {
    "label": "trocou de chamado pelo Voltar com a janela aberta",
    "temporizadores": 0
  }
]
```

Mensagens:

```json
[
  {
    "body": "*Atendente1 305116372:*\nEnvio 1 para Maria Cliente",
    "deletion_scope": null
  },
  {
    "body": "*Atendente1 305116372:*\nEnvio 2 para Maria Cliente",
    "deletion_scope": null
  },
  {
    "body": "*Atendente1 305116372:*\nEnvio 3 para Maria Cliente",
    "deletion_scope": "everyone"
  },
  {
    "body": "*Atendente1 305116372:*\nEnvio 4 para Maria Cliente",
    "deletion_scope": null
  }
]
```
