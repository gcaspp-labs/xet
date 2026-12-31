# Jornada carregamento-falha: PASSOU

Commit `6e6c522453361133924465918d65c97f9c60eb57`, início 2026-12-31T18:34:22.589Z, duração 27 s.

### Passos

1. ok: Preparar setor e chamado (335 ms)
2. ok: Rede lenta: estado de carregamento visível e depois a tela (1005 ms): `01-carregando.png`
3. ok: Falha persistente: aviso, cada retry pede de novo, sem recarga; depois recupera (2444 ms): `02-falha-com-layout.png`, `03-recuperada.png`
4. ok: Sem conexão (offline) e retorno: retry recupera (981 ms)
5. ok: Cada módulo compartilhado de Contatos falhando uma vez: o retry recupera (16664 ms)
6. ok: Falha do layout autenticado em link direto: aviso e retry (1174 ms): `04-falha-do-layout.png`
7. ok: Falha ao abrir o chamado: rascunho preservado e retry abre a conversa (1416 ms): `05-chamado-recuperado-com-rascunho.png`
8. ok: Chunk inexistente (404, como após deploy): aviso estável, sem ciclo de recarga (2450 ms): `06-chunk-404.png`

### Estado final observado

Pedidos do chunk (1 + 3 retries falhos + 1 bom):

```json
5
```

Falha única por módulo ao abrir Contatos:

```json
[
  "ContactsPage: aviso e retry recuperou (2 pedidos, 0 erros JS)",
  "spinner: abriu sem aviso (2 pedidos, 0 erros JS)",
  "TicketHistory: abriu sem aviso (2 pedidos, 0 erros JS)",
  "rotate-ccw-clock: abriu sem aviso (2 pedidos, 0 erros JS)"
]
```

Mensagens enviadas pelo chamado (banco):

```json
[
  {
    "n": 0
  }
]
```
