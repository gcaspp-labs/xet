# Jornada transcricao-de-audio: PASSOU

Commit `fbbfb34f726555c784f1798000b976cc701c3cc5`, início 2026-12-10T17:11:45.749Z, duração 5 s.

### Passos

1. ok: Preparar setor conectado com um atendente (638 ms)
2. ok: Áudio do cliente chega à fila (25 ms)
3. ok: Atendente assume e vê o botão Transcrever no balão do áudio (378 ms): `01-sem-transcricao-transcrever.png`
4. ok: O clique mostra Transcrevendo… e o texto aparece sozinho (434 ms): `02-transcrevendo.png`, `03-texto.png`
5. ok: A falha mostra o aviso e Tentar de novo, e o novo clique transcreve (689 ms): `04-falha.png`, `05-tentar-de-novo.png`
6. ok: Áudio acima de 10 minutos mostra o aviso, sem botão (233 ms): `06-longo-demais.png`
7. ok: O texto continua lá ao reabrir a conversa (678 ms): `07-reaberto.png`
8. ok: Estado final no banco (141 ms)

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
