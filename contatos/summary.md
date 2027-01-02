# Jornada contatos: PASSOU

Commit `8056483bfd24dd7dda3b061a93e9afc8c3af2882`, início 2027-01-02T02:46:16.745Z, duração 4 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (287 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (200 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (117 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (578 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (389 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1560 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (137 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2027-000049",
    "status": "in_progress",
    "assignee": "atendente1.976745324@verify.test",
    "sector_id": 5
  },
  {
    "protocol": "2027-000050",
    "status": "in_progress",
    "assignee": "admin.976750705@verify.test",
    "sector_id": 5
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 976745324:*\nBom dia, seu chamado foi aberto na verificação 976746652."
  },
  {
    "body": "*Administrador 976746652:*\nBom dia, falei com a câmara na verificação 976746652."
  }
]
```
