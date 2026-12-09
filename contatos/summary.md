# Jornada contatos: PASSOU

Commit `1c7397f1df938afc080f8fcdad4dd35ddd83d169`, início 2026-12-09T00:04:34.579Z, duração 7 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (785 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (481 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (368 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (553 ms): `04-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (839 ms): `05-novo-chamado-atendente.png`, `06-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (2525 ms): `07-novo-chamado-administrador.png`, `08-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (315 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000001",
    "status": "in_progress",
    "assignee": "atendente1.674580473@verify.test",
    "sector_id": 1
  },
  {
    "protocol": "2026-000002",
    "status": "in_progress",
    "assignee": "admin.674585524@verify.test",
    "sector_id": 1
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 674580473:*\nBom dia, seu chamado foi aberto na verificação 674581300."
  },
  {
    "body": "*Administrador 674581300:*\nBom dia, falei com a câmara na verificação 674581300."
  }
]
```
