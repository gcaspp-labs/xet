# Jornada contatos: PASSOU

Commit `6e6c522453361133924465918d65c97f9c60eb57`, início 2026-12-31T18:29:49.708Z, duração 4 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (285 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (209 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (117 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (575 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (443 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1524 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (146 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000009",
    "status": "in_progress",
    "assignee": "atendente1.789709878@verify.test",
    "sector_id": 7
  },
  {
    "protocol": "2026-000010",
    "status": "in_progress",
    "assignee": "admin.789714619@verify.test",
    "sector_id": 7
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 789709878:*\nBom dia, seu chamado foi aberto na verificação 789710263."
  },
  {
    "body": "*Administrador 789710263:*\nBom dia, falei com a câmara na verificação 789710263."
  }
]
```
