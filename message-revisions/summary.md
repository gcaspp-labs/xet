# Jornada message-revisions: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:29:33.402Z, duração 4 s.

### Passos

1. ok: Preparar setor conectado com um atendente (607 ms)
2. ok: Mensagem do cliente chega à fila (37 ms)
3. ok: Atendente assume e vê a mensagem original (235 ms): `01-mensagem-original.png`
4. ok: Cliente edita no WhatsApp: a conversa mostra a versão nova sem recarregar (147 ms): `02-mensagem-editada.png`
5. ok: Reentrega e edição atrasada não mudam a versão atual (356 ms)
6. ok: Cliente apaga para todos: o conteúdo conhecido continua na conversa (411 ms): `03-mensagem-apagada-pelo-cliente.png`
7. ok: Estado final no banco (686 ms)

### Estado final observado

Mensagem:

```json
{
  "id": 32,
  "body": "Preciso do balancete de outubro",
  "edited": true,
  "deletion_scope": "everyone",
  "deletion_origin": "customer"
}
```

Versões e exclusão (message_changes):

```json
[
  {
    "kind": "edit",
    "origin": "customer",
    "body": "versão antiga atrasada"
  },
  {
    "kind": "original",
    "origin": "customer",
    "body": "Preciso do balancete de setembro"
  },
  {
    "kind": "edit",
    "origin": "customer",
    "body": "Preciso do balancete de outubro"
  },
  {
    "kind": "deletion",
    "origin": "customer",
    "body": null
  }
]
```

Chamados do setor:

```json
[
  {
    "status": "in_progress"
  }
]
```
