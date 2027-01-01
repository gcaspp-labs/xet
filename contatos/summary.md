# Jornada contatos: PASSOU

Commit `3760223df12a2b06846106a439b2b36cc6e2b5db`, início 2027-01-01T02:28:54.072Z, duração 4 s.

### Passos

1. ok: Preparar setor, órgãos e contatos (282 ms)
2. ok: No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal (239 ms): `01-lista-computador.png`
3. ok: Abaixo de 1080px a lista vira cartões, com as mesmas ações (133 ms): `02-cartoes-1079.png`, `03-cartoes-celular.png`
4. ok: Nos cartões, a ordem vai para o endereço e inverte (492 ms): `04-cartoes-painel-filtros.png`, `05-cartoes-ordenacao.png`
5. ok: Atendente abre o Novo chamado pela linha e envia pelo setor próprio (391 ms): `06-novo-chamado-atendente.png`, `07-chamado-apos-envio.png`
6. ok: Administrador escolhe o setor e mantém o contato escolhido (1577 ms): `08-novo-chamado-administrador.png`, `09-chamado-aberto-pelo-administrador.png`
7. ok: Estado final no banco (157 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "protocol": "2026-000008",
    "status": "in_progress",
    "assignee": "atendente1.534073122@verify.test",
    "sector_id": 6
  },
  {
    "protocol": "2026-000009",
    "status": "in_progress",
    "assignee": "admin.534078817@verify.test",
    "sector_id": 6
  }
]
```

Primeiras mensagens enviadas (banco):

```json
[
  {
    "body": "*Atendente1 534073122:*\nBom dia, seu chamado foi aberto na verificação 534074541."
  },
  {
    "body": "*Administrador 534074541:*\nBom dia, falei com a câmara na verificação 534074541."
  }
]
```
