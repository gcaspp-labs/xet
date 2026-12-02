# Jornada fila-da-transcricao: PASSOU

Commit `057cd1439fc701f03c4067ab71c22aebb25c6798`, início 2026-12-02T11:43:51.634Z, duração 8 s.

### Passos

1. ok: Preparar setor conectado com um atendente (471 ms)
2. ok: Dois áudios do cliente chegam ao chamado (75 ms)
3. ok: Atendente assume e vê os dois áudios (337 ms)
4. ok: O primeiro transcreve e o segundo espera na fila (338 ms): `01-na-fila.png`
5. ok: Serviço ocupado devolve o segundo para a fila, sem falhar (322 ms): `02-voltou-para-a-fila.png`
6. ok: Na vez seguinte transcreve sozinho e o texto aparece (5088 ms): `03-transcrevendo-sem-clique.png`, `04-texto.png`
7. ok: Estado final no banco (125 ms)

### Estado final observado

Mensagens de áudio e transcrições:

```json
[
  {
    "id": 1,
    "status": "done",
    "text": "Transcrição de teste do áudio."
  },
  {
    "id": 2,
    "status": "done",
    "text": "Transcrição de teste do áudio."
  }
]
```
