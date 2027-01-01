# Jornada qa-webkit-retry: PASSOU

Commit `0fda3ca08fd0e37e50c49755fe9b203facbdd839`, início 2026-12-31T23:51:01.880Z, duração 191 s.

### Passos

1. ok: Preparar setor e chamado (311 ms)
2. ok: chromium: 404 real; 3 retries com a falha ativa, restaura, retry na mesma aba (20567 ms): `01-chromium-recuperou-lazy-admin-0.png`, `02-chromium-recuperou-lazy-admin-1.png`, `03-chromium-recuperou-lazy-app-2.png`, `04-chromium-recuperou-lazy-app-3.png`, `05-chromium-recuperou-lazy-app-4.png`
3. ok: chromium: sem conexão; 3 retries com a falha ativa, restaura, retry na mesma aba (4540 ms)
4. ok: chromium: abort interceptado; 3 retries com a falha ativa, restaura, retry na mesma aba (20350 ms)
5. ok: firefox: 404 real; 3 retries com a falha ativa, restaura, retry na mesma aba (21689 ms): `06-firefox-recuperou-lazy-admin-0.png`, `07-firefox-recuperou-lazy-admin-1.png`, `08-firefox-recuperou-lazy-app-2.png`, `09-firefox-recuperou-lazy-app-3.png`, `10-firefox-recuperou-lazy-app-4.png`
6. ok: firefox: sem conexão; 3 retries com a falha ativa, restaura, retry na mesma aba (4764 ms)
7. ok: firefox: abort interceptado; 3 retries com a falha ativa, restaura, retry na mesma aba (21631 ms)
8. ok: webkit: 404 real; 3 retries com a falha ativa, restaura, retry na mesma aba (21790 ms): `11-webkit-recuperou-lazy-admin-0.png`, `12-webkit-recuperou-lazy-admin-1.png`, `13-webkit-recuperou-lazy-app-2.png`, `14-webkit-recuperou-lazy-app-3.png`, `15-webkit-recuperou-lazy-app-4.png`
9. ok: webkit: sem conexão; 3 retries com a falha ativa, restaura, retry na mesma aba (4868 ms)
10. ok: webkit: abort interceptado; 3 retries com a falha ativa, restaura, retry na mesma aba (21419 ms)
11. ok: webkit-iphone13: 404 real; 3 retries com a falha ativa, restaura, retry na mesma aba (21873 ms): `16-webkit-iphone13-recuperou-lazy-admin-0.png`, `17-webkit-iphone13-recuperou-lazy-admin-1.png`, `18-webkit-iphone13-recuperou-lazy-app-2.png`, `19-webkit-iphone13-recuperou-lazy-app-3.png`, `20-webkit-iphone13-recuperou-lazy-app-4.png`
12. ok: webkit-iphone13: sem conexão; 3 retries com a falha ativa, restaura, retry na mesma aba (4838 ms)
13. ok: webkit-iphone13: abort interceptado; 3 retries com a falha ativa, restaura, retry na mesma aba (21463 ms)

### Estado final observado

chromium 404 real:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-admin",
    "modo": "link direto",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/contatos",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 6,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/chamados/:id",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 6,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto /",
    "to": "/",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  }
]
```

chromium sem conexão:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  }
]
```

chromium abort interceptado:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-admin",
    "modo": "link direto",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/contatos",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 6,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/chamados/:id",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 6,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto /",
    "to": "/",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  }
]
```

firefox 404 real:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-admin",
    "modo": "link direto",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/contatos",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 6,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/chamados/:id",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 6,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto /",
    "to": "/",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  }
]
```

firefox sem conexão:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  }
]
```

firefox abort interceptado:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-admin",
    "modo": "link direto",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/contatos",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 6,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/chamados/:id",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 6,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto /",
    "to": "/",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  }
]
```

webkit 404 real:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-admin",
    "modo": "link direto",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/contatos",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 6,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/chamados/:id",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 6,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto /",
    "to": "/",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  }
]
```

webkit sem conexão:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  }
]
```

webkit abort interceptado:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-admin",
    "modo": "link direto",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/contatos",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 6,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/chamados/:id",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 6,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto /",
    "to": "/",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  }
]
```

webkit-iphone13 404 real:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-admin",
    "modo": "link direto",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/contatos",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 6,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/chamados/:id",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 6,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto /",
    "to": "/",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  }
]
```

webkit-iphone13 sem conexão:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  }
]
```

webkit-iphone13 abort interceptado:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-admin",
    "modo": "link direto",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/contatos",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 6,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto",
    "to": "/chamados/:id",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 6,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto /",
    "to": "/",
    "aviso": true,
    "recuperou": true,
    "cliquesAposRestaurar": 1,
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": false
  }
]
```
