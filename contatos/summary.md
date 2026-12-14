# Jornada contatos: PASSOU

Commit `a79dc8ed05f2cc72fa7b15041fbf6bbd9e6dded5`, início 2026-12-14T21:36:03.303Z, duração 7 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (754 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (468 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (318 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (895 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (807 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (2436 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (259 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000001",
    "status": "in_progress",
    "assignee": "atendente1.163303148@verify.test",
    "sector_id": 1
  },
  {
    "protocol": "2026-000002",
    "status": "in_progress",
    "assignee": "admin.163308167@verify.test",
    "sector_id": 1
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 163303148:*\nBom dia, seu chamado foi aberto na verificação 163304791."
  },
  {
    "body": "*Administrador 163304791:*\nBom dia, falei com a câmara na verificação 163304791."
  }
]
```
