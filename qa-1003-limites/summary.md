# Jornada qa-1003-limites: PASSOU

Commit `9852c781e52709f4b40e79782d431b34bc214c05`, início 2027-01-02T11:52:18.614Z, duração 36 s.

### Passos

1. ok: Preparar setor e 41 órgãos (5 páginas) (416 ms)
2. ok: Computador 1→2 por Próxima (3511 ms): `01-retry-bloqueado.png`, `02-recuperado.png`
3. ok: Computador 5→4 por Anterior (limite oposto) (3504 ms): `03-retry-bloqueado.png`, `04-recuperado.png`
4. ok: Celular 1→2 por Próxima (3185 ms): `05-retry-bloqueado.png`, `06-recuperado.png`
5. ok: Celular 5→4 por Anterior (limite oposto) (3182 ms): `07-retry-bloqueado.png`, `08-recuperado.png`
6. ok: Computador 1→2 pelo número (3365 ms): `09-retry-bloqueado.png`, `10-recuperado.png`
7. ok: Por página 20 a partir da página 1: 500 transitório, dados retidos (3283 ms): `11-por-pagina-retido-1.png`
8. ok: Por página 20 a partir da página 5: 500 transitório, dados retidos (3178 ms): `12-por-pagina-retido-5.png`
9. ok: Reconsulta com erro e dados retidos; bloqueio na recuperação (11817 ms): `13-erro-com-dados-retidos.png`, `14-recuperacao-retida.png`, `15-recuperado.png`
10. ok: Estado final no banco e na API (87 ms)

### Estado final observado

Computador 1→2 por Próxima — repouso:

```json
[
  [
    "Anterior: disabled=true aria=null tabIndex=0",
    "Página 1: disabled=false aria=null tabIndex=0",
    "Página 2: disabled=false aria=null tabIndex=0",
    "Página 3: disabled=false aria=null tabIndex=0",
    "Página 4: disabled=false aria=null tabIndex=0",
    "Página 5: disabled=false aria=null tabIndex=0",
    "Página 1: disabled=false aria=null tabIndex=0",
    "Página 2: disabled=false aria=null tabIndex=0",
    "Página 5: disabled=false aria=null tabIndex=0",
    "Próxima: disabled=false aria=null tabIndex=0"
  ],
  [
    "Por página",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 4",
    "Página 5",
    "Próxima"
  ]
]
```

Computador 1→2 por Próxima — durante o retry:

```json
[
  [
    "Anterior: disabled=true aria=null tabIndex=0",
    "Página 1: disabled=false aria=true tabIndex=0",
    "Página 2: disabled=false aria=true tabIndex=0",
    "Página 3: disabled=false aria=true tabIndex=0",
    "Página 4: disabled=false aria=true tabIndex=0",
    "Página 5: disabled=false aria=true tabIndex=0",
    "Página 1: disabled=false aria=true tabIndex=0",
    "Página 2: disabled=false aria=true tabIndex=0",
    "Página 5: disabled=false aria=true tabIndex=0",
    "Próxima: disabled=false aria=true tabIndex=0"
  ],
  [
    "Por página",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 4",
    "Página 5",
    "Próxima"
  ]
]
```

Computador 1→2 por Próxima — recuperado:

```json
[
  [
    "Anterior: disabled=false aria=null tabIndex=0",
    "Página 1: disabled=false aria=null tabIndex=0",
    "Página 2: disabled=false aria=null tabIndex=0",
    "Página 3: disabled=false aria=null tabIndex=0",
    "Página 4: disabled=false aria=null tabIndex=0",
    "Página 5: disabled=false aria=null tabIndex=0",
    "Página 1: disabled=false aria=null tabIndex=0",
    "Página 2: disabled=false aria=null tabIndex=0",
    "Página 5: disabled=false aria=null tabIndex=0",
    "Próxima: disabled=false aria=null tabIndex=0"
  ],
  [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 4",
    "Página 5",
    "Próxima"
  ]
]
```

Computador 5→4 por Anterior (limite oposto) — repouso:

```json
[
  [
    "Anterior: disabled=false aria=null tabIndex=0",
    "Página 1: disabled=false aria=null tabIndex=0",
    "Página 2: disabled=false aria=null tabIndex=0",
    "Página 3: disabled=false aria=null tabIndex=0",
    "Página 4: disabled=false aria=null tabIndex=0",
    "Página 5: disabled=false aria=null tabIndex=0",
    "Página 1: disabled=false aria=null tabIndex=0",
    "Página 4: disabled=false aria=null tabIndex=0",
    "Página 5: disabled=false aria=null tabIndex=0",
    "Próxima: disabled=true aria=null tabIndex=0"
  ],
  [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 4",
    "Página 5"
  ]
]
```

Computador 5→4 por Anterior (limite oposto) — durante o retry:

```json
[
  [
    "Anterior: disabled=false aria=true tabIndex=0",
    "Página 1: disabled=false aria=true tabIndex=0",
    "Página 2: disabled=false aria=true tabIndex=0",
    "Página 3: disabled=false aria=true tabIndex=0",
    "Página 4: disabled=false aria=true tabIndex=0",
    "Página 5: disabled=false aria=true tabIndex=0",
    "Página 1: disabled=false aria=true tabIndex=0",
    "Página 4: disabled=false aria=true tabIndex=0",
    "Página 5: disabled=false aria=true tabIndex=0",
    "Próxima: disabled=true aria=null tabIndex=0"
  ],
  [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 4",
    "Página 5"
  ]
]
```

Computador 5→4 por Anterior (limite oposto) — recuperado:

```json
[
  [
    "Anterior: disabled=false aria=null tabIndex=0",
    "Página 1: disabled=false aria=null tabIndex=0",
    "Página 2: disabled=false aria=null tabIndex=0",
    "Página 3: disabled=false aria=null tabIndex=0",
    "Página 4: disabled=false aria=null tabIndex=0",
    "Página 5: disabled=false aria=null tabIndex=0",
    "Página 1: disabled=false aria=null tabIndex=0",
    "Página 4: disabled=false aria=null tabIndex=0",
    "Página 5: disabled=false aria=null tabIndex=0",
    "Próxima: disabled=false aria=null tabIndex=0"
  ],
  [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 4",
    "Página 5",
    "Próxima"
  ]
]
```

Celular 1→2 por Próxima — repouso:

```json
[
  [
    "Anterior: disabled=true aria=null tabIndex=0",
    "Página 1: disabled=false aria=null tabIndex=0",
    "Página 2: disabled=false aria=null tabIndex=0",
    "Página 3: disabled=false aria=null tabIndex=0",
    "Página 4: disabled=false aria=null tabIndex=0",
    "Página 5: disabled=false aria=null tabIndex=0",
    "Página 1: disabled=false aria=null tabIndex=0",
    "Página 2: disabled=false aria=null tabIndex=0",
    "Página 5: disabled=false aria=null tabIndex=0",
    "Próxima: disabled=false aria=null tabIndex=0"
  ],
  [
    "Por página",
    "Página 1",
    "Página 2",
    "Página 5",
    "Próxima"
  ]
]
```

Celular 1→2 por Próxima — durante o retry:

```json
[
  [
    "Anterior: disabled=true aria=null tabIndex=0",
    "Página 1: disabled=false aria=true tabIndex=0",
    "Página 2: disabled=false aria=true tabIndex=0",
    "Página 3: disabled=false aria=true tabIndex=0",
    "Página 4: disabled=false aria=true tabIndex=0",
    "Página 5: disabled=false aria=true tabIndex=0",
    "Página 1: disabled=false aria=true tabIndex=0",
    "Página 2: disabled=false aria=true tabIndex=0",
    "Página 5: disabled=false aria=true tabIndex=0",
    "Próxima: disabled=false aria=true tabIndex=0"
  ],
  [
    "Por página",
    "Página 1",
    "Página 2",
    "Página 5",
    "Próxima"
  ]
]
```

Celular 1→2 por Próxima — recuperado:

```json
[
  [
    "Anterior: disabled=false aria=null tabIndex=0",
    "Página 1: disabled=false aria=null tabIndex=0",
    "Página 2: disabled=false aria=null tabIndex=0",
    "Página 3: disabled=false aria=null tabIndex=0",
    "Página 4: disabled=false aria=null tabIndex=0",
    "Página 5: disabled=false aria=null tabIndex=0",
    "Página 1: disabled=false aria=null tabIndex=0",
    "Página 2: disabled=false aria=null tabIndex=0",
    "Página 5: disabled=false aria=null tabIndex=0",
    "Próxima: disabled=false aria=null tabIndex=0"
  ],
  [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 5",
    "Próxima"
  ]
]
```

Celular 5→4 por Anterior (limite oposto) — repouso:

```json
[
  [
    "Anterior: disabled=false aria=null tabIndex=0",
    "Página 1: disabled=false aria=null tabIndex=0",
    "Página 2: disabled=false aria=null tabIndex=0",
    "Página 3: disabled=false aria=null tabIndex=0",
    "Página 4: disabled=false aria=null tabIndex=0",
    "Página 5: disabled=false aria=null tabIndex=0",
    "Página 1: disabled=false aria=null tabIndex=0",
    "Página 4: disabled=false aria=null tabIndex=0",
    "Página 5: disabled=false aria=null tabIndex=0",
    "Próxima: disabled=true aria=null tabIndex=0"
  ],
  [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 4",
    "Página 5"
  ]
]
```

Celular 5→4 por Anterior (limite oposto) — durante o retry:

```json
[
  [
    "Anterior: disabled=false aria=true tabIndex=0",
    "Página 1: disabled=false aria=true tabIndex=0",
    "Página 2: disabled=false aria=true tabIndex=0",
    "Página 3: disabled=false aria=true tabIndex=0",
    "Página 4: disabled=false aria=true tabIndex=0",
    "Página 5: disabled=false aria=true tabIndex=0",
    "Página 1: disabled=false aria=true tabIndex=0",
    "Página 4: disabled=false aria=true tabIndex=0",
    "Página 5: disabled=false aria=true tabIndex=0",
    "Próxima: disabled=true aria=null tabIndex=0"
  ],
  [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 4",
    "Página 5"
  ]
]
```

Celular 5→4 por Anterior (limite oposto) — recuperado:

```json
[
  [
    "Anterior: disabled=false aria=null tabIndex=0",
    "Página 1: disabled=false aria=null tabIndex=0",
    "Página 2: disabled=false aria=null tabIndex=0",
    "Página 3: disabled=false aria=null tabIndex=0",
    "Página 4: disabled=false aria=null tabIndex=0",
    "Página 5: disabled=false aria=null tabIndex=0",
    "Página 1: disabled=false aria=null tabIndex=0",
    "Página 4: disabled=false aria=null tabIndex=0",
    "Página 5: disabled=false aria=null tabIndex=0",
    "Próxima: disabled=false aria=null tabIndex=0"
  ],
  [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 4",
    "Página 5",
    "Próxima"
  ]
]
```

Computador 1→2 pelo número — repouso:

```json
[
  [
    "Anterior: disabled=true aria=null tabIndex=0",
    "Página 1: disabled=false aria=null tabIndex=0",
    "Página 2: disabled=false aria=null tabIndex=0",
    "Página 3: disabled=false aria=null tabIndex=0",
    "Página 4: disabled=false aria=null tabIndex=0",
    "Página 5: disabled=false aria=null tabIndex=0",
    "Página 1: disabled=false aria=null tabIndex=0",
    "Página 2: disabled=false aria=null tabIndex=0",
    "Página 5: disabled=false aria=null tabIndex=0",
    "Próxima: disabled=false aria=null tabIndex=0"
  ],
  [
    "Por página",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 4",
    "Página 5",
    "Próxima"
  ]
]
```

Computador 1→2 pelo número — durante o retry:

```json
[
  [
    "Anterior: disabled=true aria=null tabIndex=0",
    "Página 1: disabled=false aria=true tabIndex=0",
    "Página 2: disabled=false aria=true tabIndex=0",
    "Página 3: disabled=false aria=true tabIndex=0",
    "Página 4: disabled=false aria=true tabIndex=0",
    "Página 5: disabled=false aria=true tabIndex=0",
    "Página 1: disabled=false aria=true tabIndex=0",
    "Página 2: disabled=false aria=true tabIndex=0",
    "Página 5: disabled=false aria=true tabIndex=0",
    "Próxima: disabled=false aria=true tabIndex=0"
  ],
  [
    "Por página",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 4",
    "Página 5",
    "Próxima"
  ]
]
```

Computador 1→2 pelo número — recuperado:

```json
[
  [
    "Anterior: disabled=false aria=null tabIndex=0",
    "Página 1: disabled=false aria=null tabIndex=0",
    "Página 2: disabled=false aria=null tabIndex=0",
    "Página 3: disabled=false aria=null tabIndex=0",
    "Página 4: disabled=false aria=null tabIndex=0",
    "Página 5: disabled=false aria=null tabIndex=0",
    "Página 1: disabled=false aria=null tabIndex=0",
    "Página 2: disabled=false aria=null tabIndex=0",
    "Página 5: disabled=false aria=null tabIndex=0",
    "Próxima: disabled=false aria=null tabIndex=0"
  ],
  [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 4",
    "Página 5",
    "Próxima"
  ]
]
```

Por página da 1 — durante o retry:

```json
[
  [
    "Anterior: disabled=true aria=null tabIndex=0",
    "Página 1: disabled=false aria=true tabIndex=0",
    "Página 2: disabled=false aria=true tabIndex=0",
    "Página 3: disabled=false aria=true tabIndex=0",
    "Página 1: disabled=false aria=true tabIndex=0",
    "Página 2: disabled=false aria=true tabIndex=0",
    "Página 3: disabled=false aria=true tabIndex=0",
    "Próxima: disabled=false aria=true tabIndex=0"
  ],
  [
    "Por página",
    "Página 1",
    "Página 2",
    "Página 3",
    "Próxima"
  ]
]
```

Por página da 5 — durante o retry:

```json
[
  [
    "Anterior: disabled=false aria=true tabIndex=0",
    "Página 1: disabled=false aria=true tabIndex=0",
    "Página 2: disabled=false aria=true tabIndex=0",
    "Página 3: disabled=false aria=true tabIndex=0",
    "Página 1: disabled=false aria=true tabIndex=0",
    "Página 2: disabled=false aria=true tabIndex=0",
    "Página 3: disabled=false aria=true tabIndex=0",
    "Próxima: disabled=true aria=null tabIndex=0"
  ],
  [
    "Por página",
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3"
  ]
]
```

Erro definitivo com cache:

```json
[
  [
    "Anterior: disabled=true aria=null tabIndex=0",
    "Página 1: disabled=false aria=true tabIndex=0",
    "Página 2: disabled=false aria=true tabIndex=0",
    "Página 3: disabled=false aria=true tabIndex=0",
    "Página 4: disabled=false aria=true tabIndex=0",
    "Página 5: disabled=false aria=true tabIndex=0",
    "Página 1: disabled=false aria=true tabIndex=0",
    "Página 2: disabled=false aria=true tabIndex=0",
    "Página 5: disabled=false aria=true tabIndex=0",
    "Próxima: disabled=false aria=true tabIndex=0"
  ],
  [
    "Por página",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 4",
    "Página 5",
    "Próxima"
  ]
]
```

Recuperação retida:

```json
[
  [
    "Anterior: disabled=true aria=null tabIndex=0",
    "Página 1: disabled=false aria=true tabIndex=0",
    "Página 2: disabled=false aria=true tabIndex=0",
    "Página 3: disabled=false aria=true tabIndex=0",
    "Página 4: disabled=false aria=true tabIndex=0",
    "Página 5: disabled=false aria=true tabIndex=0",
    "Página 1: disabled=false aria=true tabIndex=0",
    "Página 2: disabled=false aria=true tabIndex=0",
    "Página 5: disabled=false aria=true tabIndex=0",
    "Próxima: disabled=false aria=true tabIndex=0"
  ],
  [
    "Por página",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 4",
    "Página 5",
    "Próxima"
  ]
]
```

Órgãos no banco:

```json
[
  {
    "total": 41
  }
]
```

API:

```json
"total=41"
```
