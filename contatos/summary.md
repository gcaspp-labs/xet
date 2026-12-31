# Jornada contatos: PASSOU

Commit `0fda3ca08fd0e37e50c49755fe9b203facbdd839`, início 2026-12-31T23:00:29.312Z, duração 4 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (291 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (223 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (136 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (592 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (357 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1679 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (166 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000008",
    "status": "in_progress",
    "assignee": "atendente1.029313363@verify.test",
    "sector_id": 6
  },
  {
    "protocol": "2026-000009",
    "status": "in_progress",
    "assignee": "admin.029318789@verify.test",
    "sector_id": 6
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 029313363:*\nBom dia, seu chamado foi aberto na verificação 029314344."
  },
  {
    "body": "*Administrador 029314344:*\nBom dia, falei com a câmara na verificação 029314344."
  }
]
```
