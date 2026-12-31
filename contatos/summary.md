# Jornada contatos: PASSOU

Commit `f35c6c176190e0e8ed921146275143267ee4caa4`, início 2026-12-31T20:53:49.098Z, duração 4 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (285 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (193 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (135 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (599 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (401 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1489 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (135 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000014",
    "status": "in_progress",
    "assignee": "atendente1.429099201@verify.test",
    "sector_id": 12
  },
  {
    "protocol": "2026-000015",
    "status": "in_progress",
    "assignee": "admin.429104925@verify.test",
    "sector_id": 12
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 429099201:*\nBom dia, seu chamado foi aberto na verificação 429100428."
  },
  {
    "body": "*Administrador 429100428:*\nBom dia, falei com a câmara na verificação 429100428."
  }
]
```
