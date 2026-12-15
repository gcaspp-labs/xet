# Jornada contatos: PASSOU

Commit `ac61c3190ca02d40341ca75e3dcd20719f816275`, início 2026-12-15T01:30:49.575Z, duração 6 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (545 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (368 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (268 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (684 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (730 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (2014 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (253 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000001",
    "status": "in_progress",
    "assignee": "atendente1.249576820@verify.test",
    "sector_id": 1
  },
  {
    "protocol": "2026-000002",
    "status": "in_progress",
    "assignee": "admin.249581388@verify.test",
    "sector_id": 1
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 249576820:*\nBom dia, seu chamado foi aberto na verificação 249577155."
  },
  {
    "body": "*Administrador 249577155:*\nBom dia, falei com a câmara na verificação 249577155."
  }
]
```
