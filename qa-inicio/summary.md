# Jornada qa-inicio: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T21:49:11.484Z, duração 136 s.

### Passos

1. ok: Preparar setor e chamado (335 ms)
2. ok: Chunks do build (36 ms)
3. ok: chromium: chunks na entrada sem sessão (/, /login, rota protegida) (7356 ms)
4. ok: chromium: lazy-app só depois de /auth/me confirmar sessão válida; nada com 401, 500 ou falha de rede (18846 ms)
5. ok: chromium: permissão das rotas de administração por link direto (5464 ms)
6. ok: firefox: chunks na entrada sem sessão (/, /login, rota protegida) (9374 ms)
7. ok: firefox: lazy-app só depois de /auth/me confirmar sessão válida; nada com 401, 500 ou falha de rede (19526 ms)
8. ok: firefox: permissão das rotas de administração por link direto (6431 ms)
9. ok: webkit: chunks na entrada sem sessão (/, /login, rota protegida) (8322 ms)
10. ok: webkit: lazy-app só depois de /auth/me confirmar sessão válida; nada com 401, 500 ou falha de rede (19564 ms)
11. ok: webkit: permissão das rotas de administração por link direto (6243 ms)
12. ok: webkit-iphone13: chunks na entrada sem sessão (/, /login, rota protegida) (8370 ms)
13. ok: webkit-iphone13: lazy-app só depois de /auth/me confirmar sessão válida; nada com 401, 500 ou falha de rede (19486 ms)
14. ok: webkit-iphone13: permissão das rotas de administração por link direto (5984 ms)

### Estado final observado

chunks:

```json
[
  {
    "arquivo": "field-BWBQuGGR.js",
    "gzip": 113701
  },
  {
    "arquivo": "index-CvpY9HQe.js",
    "gzip": 70929
  },
  {
    "arquivo": "lazy-admin-C-MZxBvE.js",
    "gzip": 24039
  },
  {
    "arquivo": "lazy-app-wK_Ayfj_.js",
    "gzip": 281528
  },
  {
    "arquivo": "rolldown-runtime-XKyaHtl9.js",
    "gzip": 429
  }
]
```

chromium entrada sem sessão:

```json
{
  "/login": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/chamados/:id": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/ (sessão expirada no banco)": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/chamados/:id (sessão expirada no banco)": {
    "base": "index",
    "head": "field index rolldown-runtime"
  }
}
```

chromium prefetch:

```json
[
  {
    "caso": "válida /",
    "lazyAntesDoMe": 0,
    "lazyDepois": 2,
    "url": "/dashboard"
  },
  {
    "caso": "válida link direto",
    "lazyAntesDoMe": 0,
    "lazyDepois": 1,
    "url": "/chamados/:id"
  },
  {
    "caso": "me 401",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  },
  {
    "caso": "me 500",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  },
  {
    "caso": "me falha de rede",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  }
]
```

chromium permissão:

```json
{
  "atendente": [
    "/dashboard -> /atendimentos lazy-admin=false",
    "/modulos -> /atendimentos lazy-admin=false",
    "/assuntos -> /atendimentos lazy-admin=false",
    "/classificacoes -> /atendimentos lazy-admin=false",
    "/conexao -> /atendimentos lazy-admin=false",
    "/admin/setores -> /atendimentos lazy-admin=false",
    "/admin/usuarios -> /atendimentos lazy-admin=false"
  ],
  "supervisor": [
    "/admin/usuarios -> /dashboard lazy-admin=true"
  ]
}
```

firefox entrada sem sessão:

```json
{
  "/login": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/chamados/:id": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/ (sessão expirada no banco)": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/chamados/:id (sessão expirada no banco)": {
    "base": "index",
    "head": "field index rolldown-runtime"
  }
}
```

firefox prefetch:

```json
[
  {
    "caso": "válida /",
    "lazyAntesDoMe": 0,
    "lazyDepois": 2,
    "url": "/dashboard"
  },
  {
    "caso": "válida link direto",
    "lazyAntesDoMe": 0,
    "lazyDepois": 1,
    "url": "/chamados/:id"
  },
  {
    "caso": "me 401",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  },
  {
    "caso": "me 500",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  },
  {
    "caso": "me falha de rede",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  }
]
```

firefox permissão:

```json
{
  "atendente": [
    "/dashboard -> /atendimentos lazy-admin=false",
    "/modulos -> /atendimentos lazy-admin=false",
    "/assuntos -> /atendimentos lazy-admin=false",
    "/classificacoes -> /atendimentos lazy-admin=false",
    "/conexao -> /atendimentos lazy-admin=false",
    "/admin/setores -> /atendimentos lazy-admin=false",
    "/admin/usuarios -> /atendimentos lazy-admin=false"
  ],
  "supervisor": [
    "/admin/usuarios -> /dashboard lazy-admin=true"
  ]
}
```

webkit entrada sem sessão:

```json
{
  "/login": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/chamados/:id": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/ (sessão expirada no banco)": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/chamados/:id (sessão expirada no banco)": {
    "base": "index",
    "head": "field index rolldown-runtime"
  }
}
```

webkit prefetch:

```json
[
  {
    "caso": "válida /",
    "lazyAntesDoMe": 0,
    "lazyDepois": 2,
    "url": "/dashboard"
  },
  {
    "caso": "válida link direto",
    "lazyAntesDoMe": 0,
    "lazyDepois": 1,
    "url": "/chamados/:id"
  },
  {
    "caso": "me 401",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  },
  {
    "caso": "me 500",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  },
  {
    "caso": "me falha de rede",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  }
]
```

webkit permissão:

```json
{
  "atendente": [
    "/dashboard -> /atendimentos lazy-admin=false",
    "/modulos -> /atendimentos lazy-admin=false",
    "/assuntos -> /atendimentos lazy-admin=false",
    "/classificacoes -> /atendimentos lazy-admin=false",
    "/conexao -> /atendimentos lazy-admin=false",
    "/admin/setores -> /atendimentos lazy-admin=false",
    "/admin/usuarios -> /atendimentos lazy-admin=false"
  ],
  "supervisor": [
    "/admin/usuarios -> /dashboard lazy-admin=true"
  ]
}
```

webkit-iphone13 entrada sem sessão:

```json
{
  "/login": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/chamados/:id": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/ (sessão expirada no banco)": {
    "base": "index",
    "head": "field index rolldown-runtime"
  },
  "/chamados/:id (sessão expirada no banco)": {
    "base": "index",
    "head": "field index rolldown-runtime"
  }
}
```

webkit-iphone13 prefetch:

```json
[
  {
    "caso": "válida /",
    "lazyAntesDoMe": 0,
    "lazyDepois": 2,
    "url": "/dashboard"
  },
  {
    "caso": "válida link direto",
    "lazyAntesDoMe": 0,
    "lazyDepois": 1,
    "url": "/chamados/:id"
  },
  {
    "caso": "me 401",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  },
  {
    "caso": "me 500",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  },
  {
    "caso": "me falha de rede",
    "lazyAntesDoMe": 0,
    "lazyDepois": 0,
    "url": "/login"
  }
]
```

webkit-iphone13 permissão:

```json
{
  "atendente": [
    "/dashboard -> /atendimentos lazy-admin=false",
    "/modulos -> /atendimentos lazy-admin=false",
    "/assuntos -> /atendimentos lazy-admin=false",
    "/classificacoes -> /atendimentos lazy-admin=false",
    "/conexao -> /atendimentos lazy-admin=false",
    "/admin/setores -> /atendimentos lazy-admin=false",
    "/admin/usuarios -> /atendimentos lazy-admin=false"
  ],
  "supervisor": [
    "/admin/usuarios -> /dashboard lazy-admin=true"
  ]
}
```

Divergências:

```json
[]
```
