# Jornada qa-recarga: PASSOU

Commit `4e0e26f4b00af7f518e36b44205b8ff5ff1718b9`, início 2027-01-01T20:16:57.097Z, duração 36 s.

### Passos

1. ok: Preparar chamado A (1128 ms)
2. ok: Texto gravado, recarga antes da resposta: um balão, sem reenvio (524 ms): `01-texto-recarregado.png`
3. ok: Arquivo com legenda, mesma janela (531 ms): `02-arquivo-recarregado.png`
4. ok: Preparar chamado B (1027 ms)
5. ok: Pedido que não chegou: falha, sem POST automático, Reenviar com o mesmo id (9005 ms): `03-nao-chegou-falhou.png`
6. ok: Dois envios iguais, um gravado e um na fila do navegador (8719 ms): `04-dois-iguais-recarregado.png`, `05-dois-iguais-reenviado.png`
7. ok: Preparar chamado C (986 ms)
8. ok: Resposta perdida logo após a gravação, sem recarga (3469 ms): `06-perda-imediata.png`
9. ok: Resposta perdida depois de a tela já ter reconciliado (observação) (8382 ms): `07-perda-tardia.png`
10. ok: Preparar chamado D (1069 ms)
11. ok: Gravado, recarregado e recusado: Reenviar usa o retry da mesma mensagem (629 ms): `08-recusada.png`

### Estado final observado

texto gravado:

```json
{
  "posts": 1,
  "linhas": 1,
  "envios": 1,
  "outbox": 0
}
```

perda imediata:

```json
{
  "baloes": 1,
  "situacao": "Enviada"
}
```

perda tardia:

```json
{
  "baloes": 1,
  "situacao": "Enviada",
  "reenviar": 0,
  "banco": "sent",
  "outbox": [
    "failed"
  ],
  "envios": 2
}
```

posts D:

```json
[
  "/api/tickets/5/messages",
  "/api/messages/17/retry"
]
```
