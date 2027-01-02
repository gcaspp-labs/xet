# Jornada qa-1003-indice: PASSOU

Commit `56f30bda8a7076d460516f2b5f31ee007b7d8002`, início 2027-01-02T02:35:42.048Z, duração 14 s.

### Passos

1. ok: Preparar dados (2651 ms)
2. ok: computador orgaos: troca só de página com resposta retida continua habilitada (2744 ms): `01-computador-orgaos-indice-retido.png`
3. ok: computador atendimentos: troca só de página com resposta retida continua habilitada (2803 ms): `02-computador-atendimentos-indice-retido.png`
4. ok: celular orgaos: troca só de página com resposta retida continua habilitada (2660 ms): `03-celular-orgaos-indice-retido.png`
5. ok: celular atendimentos: troca só de página com resposta retida continua habilitada (2772 ms): `04-celular-atendimentos-indice-retido.png`
6. ok: Estado final no banco (79 ms)

### Estado final observado

Troca de página retida:

```json
[
  {
    "mode": "computador",
    "label": "orgaos",
    "steps": [
      {
        "what": "a partir da página 1: Enter em Próxima, retido",
        "pagina": "2",
        "shown": "Página 1 de 61 · 606 órgãos",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:off",
          "Página 1:on",
          "Página 2:on",
          "Página 61:on",
          "Próxima:on"
        ]
      },
      {
        "what": "a partir da 2: Enter em Próxima, retido",
        "pagina": "3",
        "shown": "Página 2 de 61 · 606 órgãos",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 3:on",
          "Página 61:on",
          "Próxima:on"
        ]
      },
      {
        "what": "Espaço em Próxima durante a retenção",
        "pagina": "3",
        "shown": "Página 2 de 61 · 606 órgãos",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 3:on",
          "Página 61:on",
          "Próxima:on"
        ]
      },
      {
        "what": "Enter em Página 61 durante a retenção",
        "pagina": "61",
        "shown": "Página 2 de 61 · 606 órgãos",
        "focus": "BUTTON Página 61",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 3:on",
          "Página 61:on",
          "Próxima:on"
        ]
      },
      {
        "what": "clique em Anterior durante a retenção",
        "pagina": null,
        "shown": "Página 1 de 61 · 606 órgãos",
        "focus": "BODY",
        "buttons": [
          "Anterior:off",
          "Página 1:on",
          "Página 2:on",
          "Página 61:on",
          "Próxima:on"
        ]
      }
    ],
    "asked": [
      "1",
      "2",
      "3",
      "61",
      "1"
    ]
  },
  {
    "mode": "computador",
    "label": "atendimentos",
    "steps": [
      {
        "what": "a partir da página 1: Enter em Próxima, retido",
        "pagina": "2",
        "shown": "Página 1 de 21 · 204 chamados",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:off",
          "Página 1:on",
          "Página 2:on",
          "Página 21:on",
          "Próxima:on"
        ]
      },
      {
        "what": "a partir da 2: Enter em Próxima, retido",
        "pagina": "3",
        "shown": "Página 2 de 21 · 204 chamados",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 3:on",
          "Página 21:on",
          "Próxima:on"
        ]
      },
      {
        "what": "Espaço em Próxima durante a retenção",
        "pagina": "3",
        "shown": "Página 2 de 21 · 204 chamados",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 3:on",
          "Página 21:on",
          "Próxima:on"
        ]
      },
      {
        "what": "Enter em Página 21 durante a retenção",
        "pagina": "21",
        "shown": "Página 2 de 21 · 204 chamados",
        "focus": "BUTTON Página 21",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 3:on",
          "Página 21:on",
          "Próxima:on"
        ]
      },
      {
        "what": "clique em Anterior durante a retenção",
        "pagina": null,
        "shown": "Página 1 de 21 · 204 chamados",
        "focus": "BODY",
        "buttons": [
          "Anterior:off",
          "Página 1:on",
          "Página 2:on",
          "Página 21:on",
          "Próxima:on"
        ]
      }
    ],
    "asked": [
      "1",
      "2",
      "3",
      "21",
      "1"
    ]
  },
  {
    "mode": "celular",
    "label": "orgaos",
    "steps": [
      {
        "what": "a partir da página 1: Enter em Próxima, retido",
        "pagina": "2",
        "shown": "Página 1 de 61 · 606 órgãos",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:off",
          "Página 1:on",
          "Página 2:on",
          "Página 61:on",
          "Próxima:on"
        ]
      },
      {
        "what": "a partir da 2: Enter em Próxima, retido",
        "pagina": "3",
        "shown": "Página 2 de 61 · 606 órgãos",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 61:on",
          "Próxima:on"
        ]
      },
      {
        "what": "Espaço em Próxima durante a retenção",
        "pagina": "3",
        "shown": "Página 2 de 61 · 606 órgãos",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 61:on",
          "Próxima:on"
        ]
      },
      {
        "what": "Enter em Página 61 durante a retenção",
        "pagina": "61",
        "shown": "Página 2 de 61 · 606 órgãos",
        "focus": "BUTTON Página 61",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 61:on",
          "Próxima:on"
        ]
      },
      {
        "what": "clique em Anterior durante a retenção",
        "pagina": null,
        "shown": "Página 1 de 61 · 606 órgãos",
        "focus": "BODY",
        "buttons": [
          "Anterior:off",
          "Página 1:on",
          "Página 2:on",
          "Página 61:on",
          "Próxima:on"
        ]
      }
    ],
    "asked": [
      "1",
      "2",
      "3",
      "61",
      "1"
    ]
  },
  {
    "mode": "celular",
    "label": "atendimentos",
    "steps": [
      {
        "what": "a partir da página 1: Enter em Próxima, retido",
        "pagina": "2",
        "shown": "Página 1 de 21 · 204 chamados",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:off",
          "Página 1:on",
          "Página 2:on",
          "Página 21:on",
          "Próxima:on"
        ]
      },
      {
        "what": "a partir da 2: Enter em Próxima, retido",
        "pagina": "3",
        "shown": "Página 2 de 21 · 204 chamados",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 21:on",
          "Próxima:on"
        ]
      },
      {
        "what": "Espaço em Próxima durante a retenção",
        "pagina": "3",
        "shown": "Página 2 de 21 · 204 chamados",
        "focus": "BUTTON Próxima",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 21:on",
          "Próxima:on"
        ]
      },
      {
        "what": "Enter em Página 21 durante a retenção",
        "pagina": "21",
        "shown": "Página 2 de 21 · 204 chamados",
        "focus": "BUTTON Página 21",
        "buttons": [
          "Anterior:on",
          "Página 1:on",
          "Página 2:on",
          "Página 21:on",
          "Próxima:on"
        ]
      },
      {
        "what": "clique em Anterior durante a retenção",
        "pagina": null,
        "shown": "Página 1 de 21 · 204 chamados",
        "focus": "BODY",
        "buttons": [
          "Anterior:off",
          "Página 1:on",
          "Página 2:on",
          "Página 21:on",
          "Próxima:on"
        ]
      }
    ],
    "asked": [
      "1",
      "2",
      "3",
      "21",
      "1"
    ]
  }
]
```

Totais:

```json
[
  {
    "orgs": 606,
    "closed": 25
  }
]
```
