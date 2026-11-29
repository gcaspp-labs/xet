# Jornada foto-no-cabecalho: PASSOU

Commit `1046b9a0065f6f11bc161a94785ad3ff44a3a877`, início 2026-11-29T01:13:01.033Z, duração 5 s.

### Passos

1. ok: Preparar setor conectado, com um atendente e um módulo (458 ms)
2. ok: Cadastrar o contato com foto num órgão do setor (204 ms)
3. ok: O contato com foto manda mensagem e o chamado entra na fila (456 ms): `01-mensagem-na-fila.png`
4. ok: A foto aparece no cabeçalho do chamado, com a lupa (336 ms): `02-foto-no-cabecalho-do-chamado.png`
5. ok: Clicar na foto abre a foto grande; Esc fecha e devolve o foco (296 ms): `03-foto-grande.png`, `04-fechada-com-esc.png`
6. ok: O X da janela também fecha (192 ms)
7. ok: Encerrado o chamado, a ficha mostra a mesma foto e a foto grande (740 ms): `05-foto-no-cabecalho-da-ficha.png`, `06-foto-grande-na-ficha.png`
8. ok: Sem foto, o cabeçalho mostra as iniciais e não abre nada (497 ms): `07-cabecalho-com-iniciais.png`
9. ok: Estado final no banco (241 ms)

### Estado final observado

Contatos com foto:

```json
[
  {
    "name": "Ana Sem Foto",
    "tem_foto": false
  },
  {
    "name": "Maria Foto",
    "tem_foto": true
  }
]
```

Chamados do setor:

```json
[
  {
    "protocol": "2026-000001",
    "status": "closed"
  },
  {
    "protocol": "2026-000002",
    "status": "queued"
  }
]
```
