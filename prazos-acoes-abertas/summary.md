# Jornada prazos-acoes-abertas: PASSOU

Commit `533d1f626a2b8c7361ea63ffe28c747416765989`, início 2026-12-31T16:41:13.128Z, duração 2 s.

### Passos

1. ok: Preparar setor conectado com um atendente (261 ms)
2. ok: Mensagem do cliente chega à fila (9 ms)
3. ok: Atendente assume e envia uma mensagem (192 ms)
4. ok: Menu aberto antes dos 15 minutos oferece Editar (178 ms): `01-menu-antes-15-minutos.png`
5. ok: Aos 15 minutos Editar some do menu aberto e explica o motivo (80 ms): `02-menu-no-limite-de-edicao.png`
6. ok: Janela aberta antes de dois dias oferece Excluir para todos (425 ms): `03-janela-antes-dois-dias.png`
7. ok: Aos dois dias Excluir para todos fica indisponível e Excluir para mim continua disponível (196 ms): `04-janela-no-limite-de-dois-dias.png`, `05-mensagem-excluida-para-mim.png`
8. ok: Estado final no banco (71 ms)

### Estado final observado

Mensagem do atendente:

```json
[
  {
    "id": 8,
    "body": "*Atendente1 273128555:*\nBoleto de setembro enviado",
    "deleted": true,
    "deletion_scope": "local",
    "deletion_origin": "agent"
  }
]
```
