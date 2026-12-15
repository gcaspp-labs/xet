# Jornada contatos: PASSOU

Commit `2644b01a4d634db1cb2848f02b12d5b54e95b2ac`, início 2026-12-15T02:39:43.744Z, duração 6 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (514 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (389 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (265 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (704 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (644 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (2063 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (290 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000007",
    "status": "in_progress",
    "assignee": "atendente1.383745477@verify.test",
    "sector_id": 3
  },
  {
    "protocol": "2026-000008",
    "status": "in_progress",
    "assignee": "admin.383750920@verify.test",
    "sector_id": 3
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 383745477:*\nBom dia, seu chamado foi aberto na verificação 383746892."
  },
  {
    "body": "*Administrador 383746892:*\nBom dia, falei com a câmara na verificação 383746892."
  }
]
```
