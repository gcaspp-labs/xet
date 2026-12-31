# Jornada qa-webkit-antes: PASSOU

Commit `eaf0b180fa43dbb27dd7c48871e4259d61ae3f52`, início 2026-12-31T20:39:22.035Z, duração 54 s.

### Passos

1. ok: Preparar setor e chamado (326 ms)
2. ok: webkit: 404 real; 3 retries com a falha ativa, restaura, retry na mesma aba (28121 ms): `01-webkit-preso-lazy-admin.png`, `02-webkit-recuperou-lazy-admin-1.png`, `03-webkit-recuperou-lazy-app-2.png`, `04-webkit-recuperou-lazy-app-3.png`, `05-webkit-preso-lazy-app.png`
3. ok: webkit-iphone13: 404 real; 3 retries com a falha ativa, restaura, retry na mesma aba (24974 ms): `06-webkit-iphone13-preso-lazy-admin.png`, `07-webkit-iphone13-recuperou-lazy-admin-1.png`, `08-webkit-iphone13-recuperou-lazy-app-2.png`, `09-webkit-iphone13-recuperou-lazy-app-3.png`, `10-webkit-iphone13-recuperou-lazy-app-4.png`

### Estado final observado

webkit 404 real:

```json
[
  {
    "prefix": "lazy-admin",
    "modo": "navegação",
    "to": "/admin/usuarios",
    "aviso": true,
    "recuperou": false,
    "cliquesAposRestaurar": 3,
    "pedidosDoChunk": 1,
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
    "pedidosDoChunk": 5,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
  },
  {
    "prefix": "lazy-app",
    "modo": "link direto /",
    "to": "/",
    "aviso": true,
    "recuperou": false,
    "cliquesAposRestaurar": 3,
    "pedidosDoChunk": 1,
    "recargas": 0,
    "errosDePagina": 0,
    "sw": true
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
    "recuperou": false,
    "cliquesAposRestaurar": 3,
    "pedidosDoChunk": 1,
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
    "pedidosDoChunk": 5,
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

## Atenção

Controle negativo: este item roda o build do commit **anterior** `bf8a9a5b` (servido por Caddy), não o commit verificado. "Preso" é o esperado aqui e prova que o roteiro detecta o defeito.
