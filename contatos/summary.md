# Jornada contatos: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T22:10:20.798Z, duração 4 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (286 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (181 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (152 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (460 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (387 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1643 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (138 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000016",
    "status": "in_progress",
    "assignee": "atendente1.020799033@verify.test",
    "sector_id": 14
  },
  {
    "protocol": "2026-000017",
    "status": "in_progress",
    "assignee": "admin.020804129@verify.test",
    "sector_id": 14
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 020799033:*\nBom dia, seu chamado foi aberto na verificação 020800801."
  },
  {
    "body": "*Administrador 020800801:*\nBom dia, falei com a câmara na verificação 020800801."
  }
]
```
