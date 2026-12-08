# Jornada contatos: PASSOU

Commit `83ca109e297f4fc331c0c4399f948e9c8e286fa5`, início 2026-12-08T23:49:15.630Z, duração 8 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (825 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (438 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (347 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (583 ms): `04-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (991 ms): `05-novo-chamado-atendente.png`, `06-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (2776 ms): `07-novo-chamado-administrador.png`, `08-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (360 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000001",
    "status": "in_progress",
    "assignee": "atendente1.755631943@verify.test",
    "sector_id": 1
  },
  {
    "protocol": "2026-000002",
    "status": "in_progress",
    "assignee": "admin.755636062@verify.test",
    "sector_id": 1
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 755631943:*\nBom dia, seu chamado foi aberto na verificação 755632146."
  },
  {
    "body": "*Administrador 755632146:*\nBom dia, falei com a câmara na verificação 755632146."
  }
]
```
