# Jornada contatos: PASSOU

Commit `d510426d6f5262fe8eb9eba99a7a35ef22944146`, início 2027-01-01T12:26:57.497Z, duração 4 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (285 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (220 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (133 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (496 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (390 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1585 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (145 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2027-000008",
    "status": "in_progress",
    "assignee": "atendente1.417498425@verify.test",
    "sector_id": 6
  },
  {
    "protocol": "2027-000009",
    "status": "in_progress",
    "assignee": "admin.417503425@verify.test",
    "sector_id": 6
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 417498425:*\nBom dia, seu chamado foi aberto na verificação 417499821."
  },
  {
    "body": "*Administrador 417499821:*\nBom dia, falei com a câmara na verificação 417499821."
  }
]
```
