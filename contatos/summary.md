# Jornada contatos: PASSOU

Commit `9852c781e52709f4b40e79782d431b34bc214c05`, início 2027-01-02T11:52:54.491Z, duração 4 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (292 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (148 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (177 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (557 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (401 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1540 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (152 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2027-000001",
    "status": "in_progress",
    "assignee": "atendente1.774492817@verify.test",
    "sector_id": 2
  },
  {
    "protocol": "2027-000002",
    "status": "in_progress",
    "assignee": "admin.774497299@verify.test",
    "sector_id": 2
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 774492817:*\nBom dia, seu chamado foi aberto na verificação 774493979."
  },
  {
    "body": "*Administrador 774493979:*\nBom dia, falei com a câmara na verificação 774493979."
  }
]
```
