# Jornada captura-tardia-do-microfone: PASSOU

Commit `7ae7855894539e421de6d28813e129371b9477a1`, início 2026-12-31T15:58:58.316Z, duração 4 s.

### Passos

1. ok: Preparar setor conectado, atendente e dois chamados na fila (305 ms)
2. ok: Atendente assume os dois chamados (583 ms)
3. ok: Permissão pendente ao sair da tela: conceder depois encerra a faixa (667 ms): `01-volta-sem-gravacao.png`
4. ok: Trocar de chamado não deixa a captura antiga gravar nem interromper a nova (1741 ms): `02-gravando-no-chamado-novo.png`, `03-audio-gravado.png`
5. ok: Estado final no banco (103 ms)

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
    "ticket_id": 4,
    "direction": "inbound",
    "type": "text"
  },
  {
    "ticket_id": 5,
    "direction": "inbound",
    "type": "text"
  }
]
```
