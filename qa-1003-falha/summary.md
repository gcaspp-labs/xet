# Jornada qa-1003-falha: PASSOU

Commit `56f30bda8a7076d460516f2b5f31ee007b7d8002`, início 2027-01-02T02:35:56.102Z, duração 62 s.

### Passos

1. ok: Preparar dados (2485 ms)
2. ok: computador órgãos: busca retida bloqueia; 500 persistente; recuperação (9961 ms): `01-computador-busca-retida.png`, `02-computador-erro-persistente.png`, `03-computador-recuperado.png`
3. ok: computador órgãos: troca de Por página que falha mantém foco no seletor até o erro (9677 ms): `04-computador-tamanho-erro.png`
4. ok: computador atendimentos: filtro retido e 500 bloqueiam; limpar filtro recupera (10164 ms): `05-computador-filtro-retido.png`, `06-computador-filtro-recuperado.png`
5. ok: celular órgãos: busca retida bloqueia; 500 persistente; recuperação (9692 ms): `07-celular-busca-retida.png`, `08-celular-erro-persistente.png`, `09-celular-recuperado.png`
6. ok: celular órgãos: troca de Por página que falha mantém foco no seletor até o erro (9586 ms): `10-celular-tamanho-erro.png`
7. ok: celular atendimentos: filtro retido e 500 bloqueiam; limpar filtro recupera (9934 ms): `11-celular-filtro-retido.png`, `12-celular-filtro-recuperado.png`
8. ok: Estado final no banco (74 ms)

### Estado final observado

Bloqueios observados:

```json
[
  {
    "label": "computador busca retida",
    "focus": "BODY",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 3:off",
      "Página 69:off",
      "Próxima:off"
    ]
  },
  {
    "label": "computador após o 1º 500",
    "focus": "BODY",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 3:off",
      "Página 69:off",
      "Próxima:off"
    ]
  },
  {
    "label": "computador tamanho após o 1º 500",
    "focus": "BODY",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 35:off",
      "Próxima:off"
    ]
  },
  {
    "label": "computador tamanho: erro final",
    "focus": "BODY"
  },
  {
    "label": "computador filtro retido",
    "focus": "BODY",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 3:off",
      "Próxima:off"
    ]
  },
  {
    "label": "computador filtro após o 1º 500",
    "focus": "BODY",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 3:off",
      "Próxima:off"
    ]
  },
  {
    "label": "celular busca retida",
    "focus": "BODY",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 69:off",
      "Próxima:off"
    ]
  },
  {
    "label": "celular após o 1º 500",
    "focus": "BODY",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 69:off",
      "Próxima:off"
    ]
  },
  {
    "label": "celular tamanho após o 1º 500",
    "focus": "BODY",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 35:off",
      "Próxima:off"
    ]
  },
  {
    "label": "celular tamanho: erro final",
    "focus": "BODY"
  },
  {
    "label": "celular filtro retido",
    "focus": "BODY",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 3:off",
      "Próxima:off"
    ]
  },
  {
    "label": "celular filtro após o 1º 500",
    "focus": "BODY",
    "buttons": [
      "Anterior:off",
      "Página 1:off",
      "Página 2:off",
      "Página 3:off",
      "Próxima:off"
    ]
  }
]
```

Totais:

```json
[
  {
    "orgs": 681,
    "closed": 25
  }
]
```
