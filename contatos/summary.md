# Jornada contatos: PASSOU

Commit `bf8a9a5baaec7531ff2e6a160acc8da7d165b3bd`, início 2026-12-31T19:49:54.956Z, duração 4 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (326 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (220 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (203 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (551 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (388 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1494 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (154 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000018",
    "status": "in_progress",
    "assignee": "atendente1.594956181@verify.test",
    "sector_id": 17
  },
  {
    "protocol": "2026-000019",
    "status": "in_progress",
    "assignee": "admin.594961083@verify.test",
    "sector_id": 17
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 594956181:*\nBom dia, seu chamado foi aberto na verificação 594957248."
  },
  {
    "body": "*Administrador 594957248:*\nBom dia, falei com a câmara na verificação 594957248."
  }
]
```
