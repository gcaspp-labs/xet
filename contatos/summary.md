# Jornada contatos: PASSOU

Commit `fbc69110962d46c9e48bdf952d48234aa867f8ab`, início 2026-12-31T21:09:42.951Z, duração 4 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (333 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (251 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (165 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (494 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (371 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1572 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (150 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000009",
    "status": "in_progress",
    "assignee": "atendente1.382952197@verify.test",
    "sector_id": 7
  },
  {
    "protocol": "2026-000010",
    "status": "in_progress",
    "assignee": "admin.382957414@verify.test",
    "sector_id": 7
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 382952197:*\nBom dia, seu chamado foi aberto na verificação 382953299."
  },
  {
    "body": "*Administrador 382953299:*\nBom dia, falei com a câmara na verificação 382953299."
  }
]
```
