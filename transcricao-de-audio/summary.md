# Jornada transcricao-de-audio: PASSOU

Commit `cf6401023e73c65ad4c8f22577e821a2e001955a`, início 2026-12-16T12:58:11.349Z, duração 5 s.

### Passos

1. ok: Preparar setor conectado com um atendente (639 ms)
2. ok: Áudio do cliente chega à fila (45 ms)
3. ok: Atendente assume e vê o botão Transcrever no balão do áudio (455 ms): `01-sem-transcricao-transcrever.png`
4. ok: O clique mostra Transcrevendo… e o texto aparece sozinho (465 ms): `02-transcrevendo.png`, `03-texto.png`
5. ok: A falha mostra o aviso e Tentar de novo, e o novo clique transcreve (766 ms): `04-falha.png`, `05-tentar-de-novo.png`
6. ok: Áudio acima de 10 minutos mostra o aviso, sem botão (271 ms): `06-longo-demais.png`
7. ok: O texto continua lá ao reabrir a conversa (580 ms): `07-reaberto.png`
8. ok: Estado final no banco (134 ms)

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
