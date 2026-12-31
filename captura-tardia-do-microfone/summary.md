# Jornada captura-tardia-do-microfone: PASSOU

Commit `c61fec144f5808abdc82a893a129ee76af2ee02e`, início 2026-12-31T16:41:00.468Z, duração 4 s.

### Passos

1. ok: Preparar setor conectado, atendente e dois chamados na fila (258 ms)
2. ok: Atendente assume os dois chamados (628 ms)
3. ok: Permissão pendente ao sair da tela: conceder depois encerra a faixa (601 ms): `01-volta-sem-gravacao.png`
4. ok: Trocar de chamado não deixa a captura antiga gravar nem interromper a nova (1772 ms): `02-gravando-no-chamado-novo.png`, `03-audio-gravado.png`
5. ok: Estado final no banco (78 ms)

### Estado final observado

Faixa após sair da tela e conceder depois:

```json
[
  "ended"
]
```

Faixa antiga após trocar de chamado:

```json
[
  "ended"
]
```

Faixa nova do chamado atual:

```json
[
  "ended"
]
```

Mensagens dos chamados:

```json
[
  {
    "ticket_id": 2,
    "direction": "inbound",
    "type": "text"
  },
  {
    "ticket_id": 3,
    "direction": "inbound",
    "type": "text"
  }
]
```
