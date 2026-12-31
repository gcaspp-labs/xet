# Jornada contatos: PASSOU

Commit `eaf0b180fa43dbb27dd7c48871e4259d61ae3f52`, início 2026-12-31T20:33:56.071Z, duração 4 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (302 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (198 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (153 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (616 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (416 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1574 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (152 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000011",
    "status": "in_progress",
    "assignee": "atendente1.236072597@verify.test",
    "sector_id": 9
  },
  {
    "protocol": "2026-000012",
    "status": "in_progress",
    "assignee": "admin.236077302@verify.test",
    "sector_id": 9
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 236072597:*\nBom dia, seu chamado foi aberto na verificação 236073274."
  },
  {
    "body": "*Administrador 236073274:*\nBom dia, falei com a câmara na verificação 236073274."
  }
]
```
