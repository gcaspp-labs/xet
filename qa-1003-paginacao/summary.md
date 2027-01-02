# Jornada qa-1003-paginacao: PASSOU

Commit `48ea16da2748ca65726a8123fe17d743261d4206`, início 2027-01-02T11:21:08.131Z, duração 21 s.

### Passos

1. ok: Preparar setor e 45 órgãos (275 ms)
2. ok: Cadastrar órgãos (23 alfa, 22 beta) (183 ms)
3. ok: computador: 500 transitório em Próxima (2→3), foco mantido (1714 ms): `01-computador-proxima-retry.png`, `02-computador-proxima-sucesso.png`
4. ok: computador: 500 transitório em Anterior (3→2) (1481 ms): `03-computador-anterior-retry.png`
5. ok: computador: 500 transitório em número (1→2), limite Anterior (1529 ms): `04-computador-numero-retry.png`
6. ok: computador: 500 transitório até a última (4→5) (1507 ms): `05-computador-ultima-retry.png`
7. ok: computador: limites em repouso fora do Tab (461 ms)
8. ok: computador: troca só de índice retida mantém controles e foco (839 ms): `06-computador-so-indice.png`
9. ok: computador: busca filtrada retida bloqueia e libera (522 ms): `07-computador-busca-retida.png`
10. ok: computador: limpar antes da resposta continua bloqueado (1306 ms): `08-computador-limpar-retido.png`
11. ok: computador: Por página retida mantém foco e não interage (773 ms): `09-computador-por-pagina-retido.png`
12. ok: celular: 500 transitório em Próxima (2→3), foco mantido (1558 ms): `10-celular-proxima-retry.png`, `11-celular-proxima-sucesso.png`
13. ok: celular: 500 transitório em Anterior (3→2) (1477 ms): `12-celular-anterior-retry.png`
14. ok: celular: 500 transitório em número (1→2), limite Anterior (1429 ms): `13-celular-numero-retry.png`
15. ok: celular: 500 transitório até a última (4→5) (1422 ms): `14-celular-ultima-retry.png`
16. ok: celular: limites em repouso fora do Tab (511 ms)
17. ok: celular: troca só de índice retida mantém controles e foco (769 ms): `15-celular-so-indice.png`
18. ok: celular: busca filtrada retida bloqueia e libera (494 ms): `16-celular-busca-retida.png`
19. ok: celular: limpar antes da resposta continua bloqueado (1179 ms): `17-celular-limpar-retido.png`
20. ok: celular: Por página retida mantém foco e não interage (599 ms): `18-celular-por-pagina-retido.png`
21. ok: Estado final no banco (74 ms)

### Estado final observado

computador proxima: durante o retry:

```json
{
  "focus": "Próxima",
  "controls": [
    "Por página:aria-disabled:tab0",
    "Anterior:aria-disabled:tab0",
    "Página 1:aria-disabled:tab0",
    "Página 2:aria-disabled:tab0",
    "Página 3:aria-disabled:tab0",
    "Página 4:aria-disabled:tab0",
    "Página 5:aria-disabled:tab0",
    "Próxima:aria-disabled:tab0"
  ],
  "ordemTab": [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 4",
    "Página 5",
    "Próxima"
  ]
}
```

computador proxima: após o sucesso:

```json
{
  "focus": "Próxima",
  "controls": [
    "Por página:ativo:tab0",
    "Anterior:ativo:tab0",
    "Página 1:ativo:tab0",
    "Página 2:ativo:tab0",
    "Página 3:ativo:tab0",
    "Página 4:ativo:tab0",
    "Página 5:ativo:tab0",
    "Próxima:ativo:tab0"
  ],
  "ordemTab": [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 4",
    "Página 5",
    "Próxima"
  ]
}
```

computador anterior: durante o retry:

```json
{
  "focus": "Anterior",
  "controls": [
    "Por página:aria-disabled:tab0",
    "Anterior:aria-disabled:tab0",
    "Página 1:aria-disabled:tab0",
    "Página 2:aria-disabled:tab0",
    "Página 3:aria-disabled:tab0",
    "Página 4:aria-disabled:tab0",
    "Página 5:aria-disabled:tab0",
    "Próxima:aria-disabled:tab0"
  ],
  "ordemTab": [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 4",
    "Página 5",
    "Próxima"
  ]
}
```

computador anterior: após o sucesso:

```json
{
  "focus": "Anterior",
  "controls": [
    "Por página:ativo:tab0",
    "Anterior:ativo:tab0",
    "Página 1:ativo:tab0",
    "Página 2:ativo:tab0",
    "Página 3:ativo:tab0",
    "Página 4:ativo:tab0",
    "Página 5:ativo:tab0",
    "Próxima:ativo:tab0"
  ],
  "ordemTab": [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 4",
    "Página 5",
    "Próxima"
  ]
}
```

computador numero: durante o retry:

```json
{
  "focus": "Página 2",
  "controls": [
    "Por página:aria-disabled:tab0",
    "Anterior:aria-disabled:tab0",
    "Página 1:aria-disabled:tab0",
    "Página 2:aria-disabled:tab0",
    "Página 3:aria-disabled:tab0",
    "Página 4:aria-disabled:tab0",
    "Página 5:aria-disabled:tab0",
    "Próxima:aria-disabled:tab0"
  ],
  "ordemTab": [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 4",
    "Página 5",
    "Próxima"
  ]
}
```

computador numero: após o sucesso:

```json
{
  "focus": "Página 2",
  "controls": [
    "Por página:ativo:tab0",
    "Anterior:ativo:tab0",
    "Página 1:ativo:tab0",
    "Página 2:ativo:tab0",
    "Página 3:ativo:tab0",
    "Página 4:ativo:tab0",
    "Página 5:ativo:tab0",
    "Próxima:ativo:tab0"
  ],
  "ordemTab": [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 4",
    "Página 5",
    "Próxima"
  ]
}
```

computador ultima: durante o retry:

```json
{
  "focus": "Próxima",
  "controls": [
    "Por página:aria-disabled:tab0",
    "Anterior:aria-disabled:tab0",
    "Página 1:aria-disabled:tab0",
    "Página 2:aria-disabled:tab0",
    "Página 3:aria-disabled:tab0",
    "Página 4:aria-disabled:tab0",
    "Página 5:aria-disabled:tab0",
    "Próxima:aria-disabled:tab0"
  ],
  "ordemTab": [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 4",
    "Página 5",
    "Próxima"
  ]
}
```

computador ultima: após o sucesso:

```json
{
  "focus": "BODY",
  "controls": [
    "Por página:ativo:tab0",
    "Anterior:ativo:tab0",
    "Página 1:ativo:tab0",
    "Página 2:ativo:tab0",
    "Página 3:ativo:tab0",
    "Página 4:ativo:tab0",
    "Página 5:ativo:tab0",
    "Próxima:disabled:tab0"
  ],
  "ordemTab": [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 4",
    "Página 5"
  ]
}
```

computador repouso página 1:

```json
{
  "focus": "BODY",
  "controls": [
    "Por página:ativo:tab0",
    "Anterior:disabled:tab0",
    "Página 1:ativo:tab0",
    "Página 2:ativo:tab0",
    "Página 3:ativo:tab0",
    "Página 4:ativo:tab0",
    "Página 5:ativo:tab0",
    "Próxima:ativo:tab0"
  ],
  "ordemTab": [
    "Por página",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 4",
    "Página 5",
    "Próxima"
  ]
}
```

computador repouso página 5:

```json
{
  "focus": "BODY",
  "controls": [
    "Por página:ativo:tab0",
    "Anterior:ativo:tab0",
    "Página 1:ativo:tab0",
    "Página 2:ativo:tab0",
    "Página 3:ativo:tab0",
    "Página 4:ativo:tab0",
    "Página 5:ativo:tab0",
    "Próxima:disabled:tab0"
  ],
  "ordemTab": [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 4",
    "Página 5"
  ]
}
```

computador só índice retido:

```json
{
  "focus": "Próxima",
  "controls": [
    "Por página:ativo:tab0",
    "Anterior:disabled:tab0",
    "Página 1:ativo:tab0",
    "Página 2:ativo:tab0",
    "Página 3:ativo:tab0",
    "Página 4:ativo:tab0",
    "Página 5:ativo:tab0",
    "Próxima:ativo:tab0"
  ]
}
```

computador busca retida:

```json
{
  "focus": "Próxima",
  "controls": [
    "Por página:aria-disabled:tab0",
    "Anterior:aria-disabled:tab0",
    "Página 1:aria-disabled:tab0",
    "Página 2:aria-disabled:tab0",
    "Página 3:aria-disabled:tab0",
    "Página 4:aria-disabled:tab0",
    "Página 5:aria-disabled:tab0",
    "Próxima:aria-disabled:tab0"
  ],
  "focusAntes": "Próxima",
  "focusDepoisDosCliques": "Por página"
}
```

computador Por página retido:

```json
{
  "focus": "Por página",
  "controls": [
    "Por página:aria-disabled:tab0",
    "Anterior:aria-disabled:tab0",
    "Página 1:aria-disabled:tab0",
    "Página 2:aria-disabled:tab0",
    "Página 3:aria-disabled:tab0",
    "Próxima:aria-disabled:tab0"
  ],
  "ordemTab": [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3",
    "Próxima"
  ]
}
```

celular proxima: durante o retry:

```json
{
  "focus": "Próxima",
  "controls": [
    "Por página:aria-disabled:tab0",
    "Anterior:aria-disabled:tab0",
    "Página 1:aria-disabled:tab0",
    "Página 2:aria-disabled:tab0",
    "Página 5:aria-disabled:tab0",
    "Próxima:aria-disabled:tab0"
  ],
  "ordemTab": [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 5",
    "Próxima"
  ]
}
```

celular proxima: após o sucesso:

```json
{
  "focus": "Próxima",
  "controls": [
    "Por página:ativo:tab0",
    "Anterior:ativo:tab0",
    "Página 1:ativo:tab0",
    "Página 3:ativo:tab0",
    "Página 5:ativo:tab0",
    "Próxima:ativo:tab0"
  ],
  "ordemTab": [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 3",
    "Página 5",
    "Próxima"
  ]
}
```

celular anterior: durante o retry:

```json
{
  "focus": "Anterior",
  "controls": [
    "Por página:aria-disabled:tab0",
    "Anterior:aria-disabled:tab0",
    "Página 1:aria-disabled:tab0",
    "Página 3:aria-disabled:tab0",
    "Página 5:aria-disabled:tab0",
    "Próxima:aria-disabled:tab0"
  ],
  "ordemTab": [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 3",
    "Página 5",
    "Próxima"
  ]
}
```

celular anterior: após o sucesso:

```json
{
  "focus": "Anterior",
  "controls": [
    "Por página:ativo:tab0",
    "Anterior:ativo:tab0",
    "Página 1:ativo:tab0",
    "Página 2:ativo:tab0",
    "Página 5:ativo:tab0",
    "Próxima:ativo:tab0"
  ],
  "ordemTab": [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 5",
    "Próxima"
  ]
}
```

celular numero: durante o retry:

```json
{
  "focus": "Página 2",
  "controls": [
    "Por página:aria-disabled:tab0",
    "Anterior:aria-disabled:tab0",
    "Página 1:aria-disabled:tab0",
    "Página 2:aria-disabled:tab0",
    "Página 5:aria-disabled:tab0",
    "Próxima:aria-disabled:tab0"
  ],
  "ordemTab": [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 5",
    "Próxima"
  ]
}
```

celular numero: após o sucesso:

```json
{
  "focus": "Página 2",
  "controls": [
    "Por página:ativo:tab0",
    "Anterior:ativo:tab0",
    "Página 1:ativo:tab0",
    "Página 2:ativo:tab0",
    "Página 5:ativo:tab0",
    "Próxima:ativo:tab0"
  ],
  "ordemTab": [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 5",
    "Próxima"
  ]
}
```

celular ultima: durante o retry:

```json
{
  "focus": "Próxima",
  "controls": [
    "Por página:aria-disabled:tab0",
    "Anterior:aria-disabled:tab0",
    "Página 1:aria-disabled:tab0",
    "Página 4:aria-disabled:tab0",
    "Página 5:aria-disabled:tab0",
    "Próxima:aria-disabled:tab0"
  ],
  "ordemTab": [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 4",
    "Página 5",
    "Próxima"
  ]
}
```

celular ultima: após o sucesso:

```json
{
  "focus": "BODY",
  "controls": [
    "Por página:ativo:tab0",
    "Anterior:ativo:tab0",
    "Página 1:ativo:tab0",
    "Página 4:ativo:tab0",
    "Página 5:ativo:tab0",
    "Próxima:disabled:tab0"
  ],
  "ordemTab": [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 4",
    "Página 5"
  ]
}
```

celular repouso página 1:

```json
{
  "focus": "BODY",
  "controls": [
    "Por página:ativo:tab0",
    "Anterior:disabled:tab0",
    "Página 1:ativo:tab0",
    "Página 2:ativo:tab0",
    "Página 5:ativo:tab0",
    "Próxima:ativo:tab0"
  ],
  "ordemTab": [
    "Por página",
    "Página 1",
    "Página 2",
    "Página 5",
    "Próxima"
  ]
}
```

celular repouso página 5:

```json
{
  "focus": "BODY",
  "controls": [
    "Por página:ativo:tab0",
    "Anterior:ativo:tab0",
    "Página 1:ativo:tab0",
    "Página 4:ativo:tab0",
    "Página 5:ativo:tab0",
    "Próxima:disabled:tab0"
  ],
  "ordemTab": [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 4",
    "Página 5"
  ]
}
```

celular só índice retido:

```json
{
  "focus": "Próxima",
  "controls": [
    "Por página:ativo:tab0",
    "Anterior:disabled:tab0",
    "Página 1:ativo:tab0",
    "Página 2:ativo:tab0",
    "Página 5:ativo:tab0",
    "Próxima:ativo:tab0"
  ]
}
```

celular busca retida:

```json
{
  "focus": "Próxima",
  "controls": [
    "Por página:aria-disabled:tab0",
    "Anterior:aria-disabled:tab0",
    "Página 1:aria-disabled:tab0",
    "Página 2:aria-disabled:tab0",
    "Página 5:aria-disabled:tab0",
    "Próxima:aria-disabled:tab0"
  ],
  "focusAntes": "Próxima",
  "focusDepoisDosCliques": "Por página"
}
```

celular Por página retido:

```json
{
  "focus": "Por página",
  "controls": [
    "Por página:aria-disabled:tab0",
    "Anterior:aria-disabled:tab0",
    "Página 1:aria-disabled:tab0",
    "Página 2:aria-disabled:tab0",
    "Página 3:aria-disabled:tab0",
    "Próxima:aria-disabled:tab0"
  ],
  "ordemTab": [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3",
    "Próxima"
  ]
}
```

Órgãos da execução:

```json
[
  {
    "count": 45
  }
]
```
