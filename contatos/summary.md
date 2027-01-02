# Jornada contatos: PASSOU

Commit `48ea16da2748ca65726a8123fe17d743261d4206`, início 2027-01-02T11:21:29.388Z, duração 4 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (294 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (148 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (152 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (611 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (368 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1559 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (160 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2027-000001",
    "status": "in_progress",
    "assignee": "atendente1.889389593@verify.test",
    "sector_id": 2
  },
  {
    "protocol": "2027-000002",
    "status": "in_progress",
    "assignee": "admin.889394320@verify.test",
    "sector_id": 2
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 889389593:*\nBom dia, seu chamado foi aberto na verificação 889390460."
  },
  {
    "body": "*Administrador 889390460:*\nBom dia, falei com a câmara na verificação 889390460."
  }
]
```
