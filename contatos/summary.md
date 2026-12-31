# Jornada contatos: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T21:43:15.374Z, duração 4 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (287 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (178 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (153 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (572 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (390 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1594 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (138 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000008",
    "status": "in_progress",
    "assignee": "atendente1.395375378@verify.test",
    "sector_id": 6
  },
  {
    "protocol": "2026-000009",
    "status": "in_progress",
    "assignee": "admin.395380818@verify.test",
    "sector_id": 6
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 395375378:*\nBom dia, seu chamado foi aberto na verificação 395376436."
  },
  {
    "body": "*Administrador 395376436:*\nBom dia, falei com a câmara na verificação 395376436."
  }
]
```
