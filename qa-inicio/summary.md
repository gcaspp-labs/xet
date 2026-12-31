# Jornada qa-inicio: PASSOU

Commit `fbc69110962d46c9e48bdf952d48234aa867f8ab`, início 2026-12-31T21:17:29.873Z, duração 47 s.

### Passos

1. ok: Preparar setor e chamado (353 ms)
2. ok: Chunks do build (38 ms)
3. ok: chromium: chunks na entrada sem sessão (/, /login, rota protegida) (4138 ms)
4. ok: chromium: / (start_url) pede lazy-app antes de a sessão responder (387 ms)
5. ok: chromium: permissão das rotas de administração por link direto (5362 ms)
6. ok: firefox: chunks na entrada sem sessão (/, /login, rota protegida) (5396 ms)
7. ok: firefox: / (start_url) pede lazy-app antes de a sessão responder (577 ms)
8. ok: firefox: permissão das rotas de administração por link direto (6739 ms)
9. ok: webkit: chunks na entrada sem sessão (/, /login, rota protegida) (4825 ms)
10. ok: webkit: / (start_url) pede lazy-app antes de a sessão responder (562 ms)
11. ok: webkit: permissão das rotas de administração por link direto (6268 ms)
12. ok: webkit-iphone13: chunks na entrada sem sessão (/, /login, rota protegida) (4627 ms)
13. ok: webkit-iphone13: / (start_url) pede lazy-app antes de a sessão responder (431 ms)
14. ok: webkit-iphone13: permissão das rotas de administração por link direto (6005 ms)

### Estado final observado

chunks:

```json
[
  {
    "arquivo": "field-BWBQuGGR.js",
    "gzip": 113701
  },
  {
    "arquivo": "index-BDe8QVJW.js",
    "gzip": 70872
  },
  {
    "arquivo": "lazy-admin-BODC7_e_.js",
    "gzip": 23592
  },
  {
    "arquivo": "lazy-app-Bx2rWNTt.js",
    "gzip": 280304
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
    "head": "field index lazy-app rolldown-runtime"
  },
  "/chamados/:id": {
    "base": "index",
    "head": "field index lazy-app rolldown-runtime"
  }
}
```

chromium / com sessão:

```json
{
  "pedidoAntesDoMe": true,
  "url": "/dashboard",
  "chunks": "field index lazy-admin lazy-app rolldown-runtime"
}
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
    "head": "field index lazy-app rolldown-runtime"
  },
  "/chamados/:id": {
    "base": "index",
    "head": "field index lazy-app rolldown-runtime"
  }
}
```

firefox / com sessão:

```json
{
  "pedidoAntesDoMe": true,
  "url": "/dashboard",
  "chunks": "field index lazy-admin lazy-app rolldown-runtime"
}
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
    "head": "field index lazy-app rolldown-runtime"
  },
  "/chamados/:id": {
    "base": "index",
    "head": "field index lazy-app rolldown-runtime"
  }
}
```

webkit / com sessão:

```json
{
  "pedidoAntesDoMe": true,
  "url": "/dashboard",
  "chunks": "field index lazy-admin lazy-app rolldown-runtime"
}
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
    "head": "field index lazy-app rolldown-runtime"
  },
  "/chamados/:id": {
    "base": "index",
    "head": "field index lazy-app rolldown-runtime"
  }
}
```

webkit-iphone13 / com sessão:

```json
{
  "pedidoAntesDoMe": true,
  "url": "/dashboard",
  "chunks": "field index lazy-admin lazy-app rolldown-runtime"
}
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
