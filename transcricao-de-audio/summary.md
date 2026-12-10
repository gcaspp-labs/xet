# Jornada transcricao-de-audio: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:30:03.043Z, duração 4 s.

### Passos

1. ok: Preparar setor conectado com um atendente (617 ms)
2. ok: Áudio do cliente chega à fila (20 ms)
3. ok: Atendente assume e vê o botão Transcrever no balão do áudio (334 ms): `01-sem-transcricao-transcrever.png`
4. ok: O clique mostra Transcrevendo… e o texto aparece sozinho (353 ms): `02-transcrevendo.png`, `03-texto.png`
5. ok: A falha mostra o aviso e Tentar de novo, e o novo clique transcreve (596 ms): `04-falha.png`, `05-tentar-de-novo.png`
6. ok: Áudio acima de 10 minutos mostra o aviso, sem botão (214 ms): `06-longo-demais.png`
7. ok: O texto continua lá ao reabrir a conversa (401 ms): `07-reaberto.png`
8. ok: Estado final no banco (255 ms)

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
