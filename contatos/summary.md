# Jornada contatos: PASSOU

Commit `2345a8b000a0ceb208b177bc221c478f7f62a5cc`, início 2027-01-02T02:16:01.575Z, duração 4 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (298 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (239 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (151 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (507 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (394 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1604 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (149 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2027-000022",
    "status": "in_progress",
    "assignee": "atendente1.161576947@verify.test",
    "sector_id": 2
  },
  {
    "protocol": "2027-000023",
    "status": "in_progress",
    "assignee": "admin.161581180@verify.test",
    "sector_id": 2
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 161576947:*\nBom dia, seu chamado foi aberto na verificação 161577990."
  },
  {
    "body": "*Administrador 161577990:*\nBom dia, falei com a câmara na verificação 161577990."
  }
]
```
