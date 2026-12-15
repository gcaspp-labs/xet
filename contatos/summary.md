# Jornada contatos: PASSOU

Commit `11ec2213de21ba61de94b7821ed8a85f3f894893`, início 2026-12-15T01:15:47.617Z, duração 6 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (538 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (383 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (301 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (793 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (690 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1968 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (251 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000001",
    "status": "in_progress",
    "assignee": "atendente1.347618513@verify.test",
    "sector_id": 1
  },
  {
    "protocol": "2026-000002",
    "status": "in_progress",
    "assignee": "admin.347623533@verify.test",
    "sector_id": 1
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 347618513:*\nBom dia, seu chamado foi aberto na verificação 347619267."
  },
  {
    "body": "*Administrador 347619267:*\nBom dia, falei com a câmara na verificação 347619267."
  }
]
```
