# Jornada qa-captura-microfone: PASSOU

Commit `7ae7855894539e421de6d28813e129371b9477a1`, início 2026-12-31T16:19:18.454Z, duração 6 s.

### Passos

1. ok: Preparar setor, dois atendentes e dois chamados assumidos (794 ms)
2. ok: Sair da tela com a permissão pendente: concessão tardia encerra a faixa (427 ms): `01-volta-sem-gravacao.png`
3. ok: Ir a outro chamado e voltar antes da concessão: nada grava (270 ms)
4. ok: Dois cliques no mesmo chamado: só a tentativa nova grava e cancelar a encerra (215 ms)
5. ok: Recusa antiga não vira alerta no chamado novo; recusa atual vira (830 ms): `02-recusa-atual.png`
6. ok: Resposta antiga não interrompe a nova, que grava e envia só no chamado novo (2172 ms): `03-gravando-no-chamado-novo.png`, `04-audio-para-ouvir.png`, `05-audio-enviado.png`
7. ok: Transferência com a permissão pendente: faixa encerrada, e a volta não grava (593 ms): `06-sem-direito-de-responder.png`
8. ok: Estado final no banco: um único áudio de saída, no chamado da Bia (88 ms)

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
