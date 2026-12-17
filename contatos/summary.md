# Jornada contatos: PASSOU

Commit `6d49cd0f399ce3471667d79f107c2953181f2b01`, início 2026-12-17T00:42:52.066Z, duração 6 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (521 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (409 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (271 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (717 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (537 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (2062 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (253 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000018",
    "status": "in_progress",
    "assignee": "atendente1.172067259@verify.test",
    "sector_id": 9
  },
  {
    "protocol": "2026-000019",
    "status": "in_progress",
    "assignee": "admin.172072877@verify.test",
    "sector_id": 9
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 172067259:*\nBom dia, seu chamado foi aberto na verificação 172068416."
  },
  {
    "body": "*Administrador 172068416:*\nBom dia, falei com a câmara na verificação 172068416."
  }
]
```
