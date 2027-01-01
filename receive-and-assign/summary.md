# Jornada receive-and-assign: PASSOU

Commit `d510426d6f5262fe8eb9eba99a7a35ef22944146`, início 2027-01-01T12:26:49.515Z, duração 4 s.

### Passos

1. ok: Preparar setor conectado, dois atendentes e um supervisor (349 ms)
2. ok: Atendente entra na tela Chamados e vê a fila vazia (59 ms): `01-fila-vazia.png`
3. ok: Mensagem de número desconhecido entra na fila sem recarregar (83 ms): `02-mensagem-na-fila.png`
4. ok: Reentrega da mesma mensagem não gera efeito (87 ms)
5. ok: Segunda mensagem entra no mesmo chamado, sem abrir outro (156 ms): `03-mesmo-chamado.png`
6. ok: Atendente assume pela fila e cai no chamado (148 ms): `04-conversa-assumida.png`
7. ok: Colega com a tela desatualizada perde a disputa e é avisada (99 ms): `05-disputa-perdida.png`
8. ok: Duas pessoas assumindo ao mesmo tempo: só uma consegue (183 ms)
9. ok: Em Meus chamados o chamado está com o responsável, fora da fila (100 ms): `06-meus-chamados.png`
10. ok: Atendente assume outro chamado pela fila, sem chamado aberto (219 ms): `07-assumido-pela-fila.png`
11. ok: Outro setor não vê a fila nem abre o chamado (702 ms): `08-outro-setor-nao-ve.png`
12. ok: Estado final no banco (364 ms)

### Estado final observado

Disputa simultânea: respostas HTTP e auditoria:

```json
{
  "respostas": [
    200,
    409
  ],
  "registrosDeAuditoria": 1
}
```

Outro setor pedindo o chamado pela API:

```json
{
  "http": 403
}
```

Chamado:

```json
{
  "protocol": "2027-000004",
  "status": "in_progress",
  "assignee": "Atendente1 409516364",
  "has_assigned_at": true
}
```

Auditoria do chamado:

```json
[
  {
    "action": "ticket_assigned",
    "actor": "Atendente1 409516364"
  }
]
```

Mensagens e chamados abertos do contato:

```json
{
  "mensagens": 2,
  "chamadosAbertos": 1
}
```
