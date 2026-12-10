# Jornada contatos: PASSOU

Commit `fbbfb34f726555c784f1798000b976cc701c3cc5`, início 2026-12-10T17:09:36.691Z, duração 7 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (670 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (476 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (317 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (491 ms): `04-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (796 ms): `05-novo-chamado-atendente.png`, `06-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (2820 ms): `07-novo-chamado-administrador.png`, `08-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (324 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000017",
    "status": "in_progress",
    "assignee": "atendente1.576691700@verify.test",
    "sector_id": 9
  },
  {
    "protocol": "2026-000018",
    "status": "in_progress",
    "assignee": "admin.576696595@verify.test",
    "sector_id": 9
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 576691700:*\nBom dia, seu chamado foi aberto na verificação 576692431."
  },
  {
    "body": "*Administrador 576692431:*\nBom dia, falei com a câmara na verificação 576692431."
  }
]
```
