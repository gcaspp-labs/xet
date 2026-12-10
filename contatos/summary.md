# Jornada contatos: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:33:00.556Z, duração 6 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (703 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (372 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (337 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (530 ms): `04-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (684 ms): `05-novo-chamado-atendente.png`, `06-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (2133 ms): `07-novo-chamado-administrador.png`, `08-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (477 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000058",
    "status": "in_progress",
    "assignee": "atendente1.780557282@verify.test",
    "sector_id": 33
  },
  {
    "protocol": "2026-000059",
    "status": "in_progress",
    "assignee": "admin.780562791@verify.test",
    "sector_id": 33
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 780557282:*\nBom dia, seu chamado foi aberto na verificação 780558281."
  },
  {
    "body": "*Administrador 780558281:*\nBom dia, falei com a câmara na verificação 780558281."
  }
]
```
