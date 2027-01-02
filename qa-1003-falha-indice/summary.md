# Jornada qa-1003-falha-indice: PASSOU

Commit `56f30bda8a7076d460516f2b5f31ee007b7d8002`, início 2027-01-02T02:37:09.606Z, duração 8 s.

### Passos

1. ok: Preparar dados (2377 ms)
2. ok: computador: um 500 na troca só de página bloqueia até a nova tentativa responder (2690 ms)
3. ok: celular: um 500 na troca só de página bloqueia até a nova tentativa responder (2579 ms)
4. ok: Estado final no banco (54 ms)

### Estado final observado

Foco na falha de troca de página:

```json
[
  {
    "mode": "computador",
    "held": "BUTTON Próxima",
    "failed": {
      "focus": "BODY",
      "buttons": [
        "Anterior:off",
        "Página 1:off",
        "Página 2:off",
        "Página 76:off",
        "Próxima:off"
      ]
    },
    "after": "BODY"
  },
  {
    "mode": "celular",
    "held": "BUTTON Próxima",
    "failed": {
      "focus": "BODY",
      "buttons": [
        "Anterior:off",
        "Página 1:off",
        "Página 2:off",
        "Página 76:off",
        "Próxima:off"
      ]
    },
    "after": "BODY"
  }
]
```

Totais:

```json
[
  {
    "closed": 25
  }
]
```
