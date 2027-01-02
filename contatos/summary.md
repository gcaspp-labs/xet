# Jornada contatos: PASSOU

Commit `6bd4eb21aa70ce4150dbe1a59c28314fd5b973db`, início 2027-01-02T01:59:13.625Z, duração 4 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (290 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (205 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (135 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (477 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (367 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1471 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (133 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2027-000028",
    "status": "in_progress",
    "assignee": "atendente1.153625561@verify.test",
    "sector_id": 4
  },
  {
    "protocol": "2027-000029",
    "status": "in_progress",
    "assignee": "admin.153630213@verify.test",
    "sector_id": 4
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 153625561:*\nBom dia, seu chamado foi aberto na verificação 153626597."
  },
  {
    "body": "*Administrador 153626597:*\nBom dia, falei com a câmara na verificação 153626597."
  }
]
```
