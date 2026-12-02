# Jornada transcricao-de-audio: PASSOU

Commit `057cd1439fc701f03c4067ab71c22aebb25c6798`, início 2026-12-02T11:44:03.130Z, duração 3 s.

### Passos

1. ok: Preparar setor conectado com um atendente (382 ms)
2. ok: Áudio do cliente chega à fila (36 ms)
3. ok: Atendente assume e vê o botão Transcrever no balão do áudio (398 ms): `01-sem-transcricao-transcrever.png`
4. ok: O clique mostra Transcrevendo… e o texto aparece sozinho (377 ms): `02-transcrevendo.png`, `03-texto.png`
5. ok: A falha mostra o aviso e Tentar de novo, e o novo clique transcreve (529 ms): `04-falha.png`, `05-tentar-de-novo.png`
6. ok: Áudio acima de 10 minutos mostra o aviso, sem botão (212 ms): `06-longo-demais.png`
7. ok: O texto continua lá ao reabrir a conversa (403 ms): `07-reaberto.png`
8. ok: Estado final no banco (161 ms)

### Estado final observado

Mensagens de áudio e transcrições:

```json
[
  {
    "direction": "inbound",
    "status": "done",
    "text": "Transcrição de teste do áudio."
  },
  {
    "direction": "inbound",
    "status": "done",
    "text": "Transcrição de teste do áudio."
  },
  {
    "direction": "inbound",
    "status": "sem pedido",
    "text": null
  }
]
```
