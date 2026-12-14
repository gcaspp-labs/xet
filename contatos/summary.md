# Jornada contatos: PASSOU

Commit `338a0c7791918cc77b128aac82dad98835f9207f`, início 2026-12-14T19:29:07.349Z, duração 7 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (835 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (427 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (392 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (874 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (844 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (2551 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (356 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000001",
    "status": "in_progress",
    "assignee": "atendente1.547349797@verify.test",
    "sector_id": 1
  },
  {
    "protocol": "2026-000002",
    "status": "in_progress",
    "assignee": "admin.547354613@verify.test",
    "sector_id": 1
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 547349797:*\nBom dia, seu chamado foi aberto na verificação 547350591."
  },
  {
    "body": "*Administrador 547350591:*\nBom dia, falei com a câmara na verificação 547350591."
  }
]
```
