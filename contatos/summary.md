# Jornada contatos: PASSOU

Commit `2345a8b000a0ceb208b177bc221c478f7f62a5cc`, início 2027-01-02T02:10:45.636Z, duração 4 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (275 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (221 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (134 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (462 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (371 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1527 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (146 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2027-000028",
    "status": "in_progress",
    "assignee": "atendente1.845637174@verify.test",
    "sector_id": 4
  },
  {
    "protocol": "2027-000029",
    "status": "in_progress",
    "assignee": "admin.845642599@verify.test",
    "sector_id": 4
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 845637174:*\nBom dia, seu chamado foi aberto na verificação 845638011."
  },
  {
    "body": "*Administrador 845638011:*\nBom dia, falei com a câmara na verificação 845638011."
  }
]
```
