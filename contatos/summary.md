# Jornada contatos: PASSOU

Commit `4fcb2781f1cf102705b9af97e5354a0a7455622c`, início 2026-12-11T14:11:57.797Z, duração 4 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (340 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (221 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (167 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (332 ms): `04-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (477 ms): `05-novo-chamado-atendente.png`, `06-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1613 ms): `07-novo-chamado-administrador.png`, `08-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (134 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000007",
    "status": "in_progress",
    "assignee": "atendente1.317798921@verify.test",
    "sector_id": 3
  },
  {
    "protocol": "2026-000008",
    "status": "in_progress",
    "assignee": "admin.317803024@verify.test",
    "sector_id": 3
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 317798921:*\nBom dia, seu chamado foi aberto na verificação 317799169."
  },
  {
    "body": "*Administrador 317799169:*\nBom dia, falei com a câmara na verificação 317799169."
  }
]
```
