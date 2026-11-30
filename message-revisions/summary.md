# Jornada message-revisions: PASSOU

Commit `32e92fa7507c12feb4ef21c96d720840b9eab102`, início 2026-11-30T22:18:44.325Z, duração 4 s.

### Passos

1. ok: Preparar setor conectado com um atendente (747 ms)
2. ok: Mensagem do cliente chega à fila (20 ms)
3. ok: Atendente assume e vê a mensagem original (377 ms): `01-mensagem-original.png`
4. ok: Cliente edita no WhatsApp: a conversa mostra a versão nova sem recarregar (149 ms): `02-mensagem-editada.png`
5. ok: Reentrega e edição atrasada não mudam a versão atual (516 ms)
6. ok: Cliente apaga para todos: o conteúdo conhecido continua na conversa (660 ms): `03-mensagem-apagada-pelo-cliente.png`
7. ok: Estado final no banco (741 ms)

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
