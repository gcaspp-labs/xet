# Jornada contatos: PASSOU

Commit `f35c6c176190e0e8ed921146275143267ee4caa4`, início 2026-12-31T20:39:13.739Z, duração 4 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (303 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (195 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (137 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (473 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (358 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1554 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (114 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000008",
    "status": "in_progress",
    "assignee": "atendente1.553740071@verify.test",
    "sector_id": 6
  },
  {
    "protocol": "2026-000009",
    "status": "in_progress",
    "assignee": "admin.553745821@verify.test",
    "sector_id": 6
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 553740071:*\nBom dia, seu chamado foi aberto na verificação 553741113."
  },
  {
    "body": "*Administrador 553741113:*\nBom dia, falei com a câmara na verificação 553741113."
  }
]
```
