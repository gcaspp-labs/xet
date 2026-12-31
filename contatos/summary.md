# Jornada contatos: PASSOU

Commit `fbc69110962d46c9e48bdf952d48234aa867f8ab`, início 2026-12-31T21:30:03.965Z, duração 4 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (295 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (190 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (152 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (511 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (382 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1608 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (150 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000015",
    "status": "in_progress",
    "assignee": "atendente1.603966099@verify.test",
    "sector_id": 13
  },
  {
    "protocol": "2026-000016",
    "status": "in_progress",
    "assignee": "admin.603971106@verify.test",
    "sector_id": 13
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 603966099:*\nBom dia, seu chamado foi aberto na verificação 603967327."
  },
  {
    "body": "*Administrador 603967327:*\nBom dia, falei com a câmara na verificação 603967327."
  }
]
```
