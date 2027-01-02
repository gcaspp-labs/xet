# Jornada contatos: PASSOU

Commit `56f30bda8a7076d460516f2b5f31ee007b7d8002`, início 2027-01-02T02:32:19.668Z, duração 5 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (357 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (267 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (180 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (607 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (493 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1878 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (178 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2027-000026",
    "status": "in_progress",
    "assignee": "atendente1.139669297@verify.test",
    "sector_id": 4
  },
  {
    "protocol": "2027-000027",
    "status": "in_progress",
    "assignee": "admin.139674934@verify.test",
    "sector_id": 4
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 139669297:*\nBom dia, seu chamado foi aberto na verificação 139670481."
  },
  {
    "body": "*Administrador 139670481:*\nBom dia, falei com a câmara na verificação 139670481."
  }
]
```
