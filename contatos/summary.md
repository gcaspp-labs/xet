# Jornada contatos: PASSOU

Commit `b25937fa6b5f4ab5b6fc626fbeb25d8aa53158a0`, início 2026-12-15T12:27:22.739Z, duração 8 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (717 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (509 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (440 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (916 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (864 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (2780 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (341 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000015",
    "status": "in_progress",
    "assignee": "atendente1.642739210@verify.test",
    "sector_id": 10
  },
  {
    "protocol": "2026-000016",
    "status": "in_progress",
    "assignee": "admin.642744339@verify.test",
    "sector_id": 10
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 642739210:*\nBom dia, seu chamado foi aberto na verificação 642740159."
  },
  {
    "body": "*Administrador 642740159:*\nBom dia, falei com a câmara na verificação 642740159."
  }
]
```
