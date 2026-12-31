# Jornada qa-captura-microfone: PASSOU

Commit `c61fec144f5808abdc82a893a129ee76af2ee02e`, início 2026-12-31T16:51:57.120Z, duração 6 s.

### Passos

1. ok: Preparar setor, dois atendentes e dois chamados assumidos (596 ms)
2. ok: Sair da tela com a permissão pendente: concessão tardia encerra a faixa (428 ms): `01-volta-sem-gravacao.png`
3. ok: Ir a outro chamado e voltar antes da concessão: nada grava (234 ms)
4. ok: Dois cliques no mesmo chamado: só a tentativa nova grava e cancelar a encerra (203 ms)
5. ok: Recusa antiga não vira alerta no chamado novo; recusa atual vira (834 ms): `02-recusa-atual.png`
6. ok: Resposta antiga não interrompe a nova, que grava e envia só no chamado novo (2273 ms): `03-gravando-no-chamado-novo.png`, `04-audio-para-ouvir.png`, `05-audio-enviado.png`
7. ok: Transferência com a permissão pendente: faixa encerrada, e a volta não grava (534 ms): `06-sem-direito-de-responder.png`
8. ok: Estado final no banco: um único áudio de saída, no chamado da Bia (56 ms)

### Estado final observado

Mensagens dos dois chamados:

```json
[
  {
    "ticket_id": 2,
    "direction": "inbound",
    "type": "text",
    "status": null
  },
  {
    "ticket_id": 3,
    "direction": "inbound",
    "type": "text",
    "status": null
  },
  {
    "ticket_id": 3,
    "direction": "outbound",
    "type": "audio",
    "status": "sent"
  }
]
```
