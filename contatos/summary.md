# Jornada contatos: PASSOU

Commit `3c20b04771ded144c39fe20be5629dcd14b71a8b`, início 2026-12-14T20:27:16.237Z, duração 8 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (825 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (587 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (381 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (863 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (1073 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (2548 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (323 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000001",
    "status": "in_progress",
    "assignee": "atendente1.036238893@verify.test",
    "sector_id": 1
  },
  {
    "protocol": "2026-000002",
    "status": "in_progress",
    "assignee": "admin.036243126@verify.test",
    "sector_id": 1
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 036238893:*\nBom dia, seu chamado foi aberto na verificação 036239068."
  },
  {
    "body": "*Administrador 036239068:*\nBom dia, falei com a câmara na verificação 036239068."
  }
]
```
