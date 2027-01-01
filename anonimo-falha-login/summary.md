# Jornada anonimo-falha-login: PASSOU

Commit `3760223df12a2b06846106a439b2b36cc6e2b5db`, início 2027-01-01T03:00:23.410Z, duração 11 s.

### Passos

1. ok: Preparar setor, pessoas e um chamado assumido (434 ms)
2. ok: chromium: link direto sem sessão com módulo falhando ou preso, depois login (2267 ms)
3. ok: firefox: link direto sem sessão com módulo falhando ou preso, depois login (4085 ms)
4. ok: webkit: link direto sem sessão com módulo falhando ou preso, depois login (3048 ms)
5. ok: Nenhum cenário falhou (1 ms)

### Estado final observado

Anônimo com módulo falhando ou preso, depois login:

```json
[
  {
    "engine": "chromium",
    "name": "anonimo parametrizada",
    "mode": "abort",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  },
  {
    "engine": "chromium",
    "name": "anonimo estatica",
    "mode": "abort",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  },
  {
    "engine": "chromium",
    "name": "anonimo parametrizada",
    "mode": "preso",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  },
  {
    "engine": "chromium",
    "name": "anonimo estatica",
    "mode": "preso",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  },
  {
    "engine": "firefox",
    "name": "anonimo parametrizada",
    "mode": "abort",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  },
  {
    "engine": "firefox",
    "name": "anonimo estatica",
    "mode": "abort",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  },
  {
    "engine": "firefox",
    "name": "anonimo parametrizada",
    "mode": "preso",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  },
  {
    "engine": "firefox",
    "name": "anonimo estatica",
    "mode": "preso",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  },
  {
    "engine": "webkit",
    "name": "anonimo parametrizada",
    "mode": "abort",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  },
  {
    "engine": "webkit",
    "name": "anonimo estatica",
    "mode": "abort",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  },
  {
    "engine": "webkit",
    "name": "anonimo parametrizada",
    "mode": "preso",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  },
  {
    "engine": "webkit",
    "name": "anonimo estatica",
    "mode": "preso",
    "ok": true,
    "errors": [],
    "dest": "/atendimentos"
  }
]
```
