# Jornada prazos-acoes-abertas: PASSOU

Commit `d0869f0b34607943def5cfb83fcc650494bf70f7`, início 2026-12-31T15:58:36.429Z, duração 2 s.

### Passos

1. ok: Preparar setor conectado com um atendente (332 ms)
2. ok: Mensagem do cliente chega à fila (7 ms)
3. ok: Atendente assume e envia uma mensagem (176 ms)
4. ok: Menu aberto antes dos 15 minutos oferece Editar (178 ms): `01-menu-antes-15-minutos.png`
5. ok: Aos 15 minutos Editar some do menu aberto e explica o motivo (84 ms): `02-menu-no-limite-de-edicao.png`
6. ok: Janela aberta antes de dois dias oferece Excluir para todos (340 ms): `03-janela-antes-dois-dias.png`
7. ok: Aos dois dias Excluir para todos fica indisponível e Excluir para mim continua disponível (176 ms): `04-janela-no-limite-de-dois-dias.png`, `05-mensagem-excluida-para-mim.png`
8. ok: Estado final no banco (86 ms)

### Estado final observado

Mensagem do atendente:

```json
[
  {
    "id": 10,
    "body": "*Atendente1 716429153:*\nBoleto de setembro enviado",
    "deleted": true,
    "deletion_scope": "local",
    "deletion_origin": "agent"
  }
]
```
