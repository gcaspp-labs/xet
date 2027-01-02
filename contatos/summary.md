# Jornada contatos: PASSOU

Commit `9852c781e52709f4b40e79782d431b34bc214c05`, início 2027-01-02T11:47:11.882Z, duração 4 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (343 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (195 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (174 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (493 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (386 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1541 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (132 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2027-000007",
    "status": "in_progress",
    "assignee": "atendente1.431883636@verify.test",
    "sector_id": 4
  },
  {
    "protocol": "2027-000008",
    "status": "in_progress",
    "assignee": "admin.431888565@verify.test",
    "sector_id": 4
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 431883636:*\nBom dia, seu chamado foi aberto na verificação 431884621."
  },
  {
    "body": "*Administrador 431884621:*\nBom dia, falei com a câmara na verificação 431884621."
  }
]
```
