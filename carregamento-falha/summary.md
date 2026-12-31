# Jornada carregamento-falha: FALHOU no WebKit (retry não recupera); Chromium e Firefox passaram

Commit `bf8a9a5baaec7531ff2e6a160acc8da7d165b3bd`, início 2026-12-31T19:42:12.028Z, duração 159 s.

### Passos

1. ok: Preparar setor e chamado (329 ms)
2. ok: chromium: falha única de cada arquivo sob demanda (link direto e navegação interna), retry recupera (9070 ms)
3. ok: chromium: foco por teclado, anúncio, falha persistente sem recarga (967 ms): `01-chromium-carregando.png`
4. ok: chromium: cache: rota já carregada e página do mesmo chunk sem "Carregando…" (375 ms)
5. ok: chromium: 404 real (arquivo ausente, mesma versão) e volta do arquivo: retry recupera (1141 ms)
6. ok: chromium: deploy real v1→v2→v3 (atendente em chamado abre Sistema legado): uma recarga por deploy, rascunho preservado (2695 ms): `02-chromium-rascunho-apos-deploy.png`
7. ok: chromium: versão nova mas chunk segue ausente: uma única recarga e aviso estável; version.json indisponível: nenhuma (8573 ms)
8. ok: firefox: falha única de cada arquivo sob demanda (link direto e navegação interna), retry recupera (10054 ms)
9. ok: firefox: foco por teclado, anúncio, falha persistente sem recarga (1172 ms): `03-firefox-carregando.png`
10. ok: firefox: cache: rota já carregada e página do mesmo chunk sem "Carregando…" (678 ms)
11. ok: firefox: 404 real (arquivo ausente, mesma versão) e volta do arquivo: retry recupera (1321 ms)
12. ok: firefox: deploy real v1→v2→v3 (atendente em chamado abre Sistema legado): uma recarga por deploy, rascunho preservado (3163 ms): `04-firefox-rascunho-apos-deploy.png`
13. ok: firefox: versão nova mas chunk segue ausente: uma única recarga e aviso estável; version.json indisponível: nenhuma (9543 ms)
14. ok: webkit: falha única de cada arquivo sob demanda (link direto e navegação interna), retry recupera (26196 ms)
15. ok: webkit: foco por teclado, anúncio, falha persistente sem recarga (8153 ms)
16. ok: webkit: cache: rota já carregada e página do mesmo chunk sem "Carregando…" (715 ms)
17. ok: webkit: 404 real (arquivo ausente, mesma versão) e volta do arquivo: retry recupera (7376 ms)
18. ok: webkit: deploy real v1→v2→v3 (atendente em chamado abre Sistema legado): uma recarga por deploy, rascunho preservado (3171 ms): `05-webkit-rascunho-apos-deploy.png`
19. ok: webkit: versão nova mas chunk segue ausente: uma única recarga e aviso estável; version.json indisponível: nenhuma (9264 ms)
20. ok: webkit-iphone13: falha única de cada arquivo sob demanda (link direto e navegação interna), retry recupera (25672 ms)
21. ok: webkit-iphone13: foco por teclado, anúncio, falha persistente sem recarga (8097 ms)
22. ok: webkit-iphone13: cache: rota já carregada e página do mesmo chunk sem "Carregando…" (624 ms)
23. ok: webkit-iphone13: 404 real (arquivo ausente, mesma versão) e volta do arquivo: retry recupera (7330 ms)
24. ok: webkit-iphone13: deploy real v1→v2→v3 (atendente em chamado abre Sistema legado): uma recarga por deploy, rascunho preservado (3194 ms): `06-webkit-iphone13-rascunho-apos-deploy.png`
25. ok: webkit-iphone13: versão nova mas chunk segue ausente: uma única recarga e aviso estável; version.json indisponível: nenhuma (9188 ms)

### Estado final observado

chromium:

```json
{
  "falhaUnica": [
    {
      "prefix": "lazy-app",
      "modo": "link direto",
      "aviso": false,
      "recuperou": true,
      "pedidos": 2,
      "recargas": 0
    },
    {
      "prefix": "connection",
      "modo": "link direto",
      "aviso": false,
      "recuperou": true,
      "pedidos": 2,
      "recargas": 0
    },
    {
      "prefix": "lazy-admin",
      "modo": "navegação",
      "aviso": true,
      "recuperou": true,
      "pedidos": 2,
      "recargas": 0
    },
    {
      "prefix": "lazy-admin",
      "modo": "link direto",
      "aviso": true,
      "recuperou": true,
      "pedidos": 2,
      "recargas": 0
    }
  ],
  "foco": {
    "naPrimeiraFalha": "BODY \"\n    Recolher menuGCASPPCentra\"",
    "aposRetryFalho": "BUTTON \"Tentar novamente\"",
    "durante": "DIV[status] \"Carregando…\"",
    "recuperou": true,
    "depois": "H1 \"Usuários\"",
    "recargas": 0
  },
  "cache": {
    "avisosDeCarregamento": 0,
    "novosPedidosJs": 0
  },
  "real404": {
    "recargas": 0,
    "retryRecuperou": true
  },
  "deploy": {
    "recargasNoDeployV2": 1,
    "recargasNoDeployV3": 0,
    "rascunhoPreservado": true
  },
  "guarda": [
    {
      "caso": "versão nova",
      "recargas": 1,
      "pedidosDoChunk": 4
    },
    {
      "caso": "version.json 500",
      "recargas": 0,
      "pedidosDoChunk": 3
    }
  ]
}
```

firefox:

```json
{
  "falhaUnica": [
    {
      "prefix": "lazy-app",
      "modo": "link direto",
      "aviso": false,
      "recuperou": true,
      "pedidos": 2,
      "recargas": 0
    },
    {
      "prefix": "connection",
      "modo": "link direto",
      "aviso": false,
      "recuperou": true,
      "pedidos": 2,
      "recargas": 0
    },
    {
      "prefix": "lazy-admin",
      "modo": "navegação",
      "aviso": true,
      "recuperou": true,
      "pedidos": 2,
      "recargas": 0
    },
    {
      "prefix": "lazy-admin",
      "modo": "link direto",
      "aviso": true,
      "recuperou": true,
      "pedidos": 2,
      "recargas": 0
    }
  ],
  "foco": {
    "naPrimeiraFalha": "BODY \"\n    Recolher menuGCASPPCentra\"",
    "aposRetryFalho": "BUTTON \"Tentar novamente\"",
    "durante": "DIV[status] \"Carregando…\"",
    "recuperou": true,
    "depois": "H1 \"Usuários\"",
    "recargas": 0
  },
  "cache": {
    "avisosDeCarregamento": 0,
    "novosPedidosJs": 0
  },
  "real404": {
    "recargas": 0,
    "retryRecuperou": true
  },
  "deploy": {
    "recargasNoDeployV2": 1,
    "recargasNoDeployV3": 0,
    "rascunhoPreservado": true
  },
  "guarda": [
    {
      "caso": "versão nova",
      "recargas": 1,
      "pedidosDoChunk": 4
    },
    {
      "caso": "version.json 500",
      "recargas": 0,
      "pedidosDoChunk": 3
    }
  ]
}
```

webkit:

```json
{
  "falhaUnica": [
    {
      "prefix": "lazy-app",
      "modo": "link direto",
      "aviso": true,
      "recuperou": false,
      "pedidos": 1,
      "recargas": 0
    },
    {
      "prefix": "connection",
      "modo": "link direto",
      "aviso": true,
      "recuperou": false,
      "pedidos": 1,
      "recargas": 0
    },
    {
      "prefix": "lazy-admin",
      "modo": "navegação",
      "aviso": true,
      "recuperou": false,
      "pedidos": 1,
      "recargas": 0
    },
    {
      "prefix": "lazy-admin",
      "modo": "link direto",
      "aviso": true,
      "recuperou": false,
      "pedidos": 1,
      "recargas": 0
    }
  ],
  "foco": {
    "naPrimeiraFalha": "BODY \"\n    Recolher menuGCASPPCentra\"",
    "aposRetryFalho": "BUTTON \"Tentar novamente\"",
    "durante": "sem estado de carregamento",
    "recuperou": false,
    "depois": "BUTTON \"Tentar novamente\"",
    "recargas": 0
  },
  "cache": {
    "avisosDeCarregamento": 0,
    "novosPedidosJs": 0
  },
  "real404": {
    "recargas": 0,
    "retryRecuperou": false
  },
  "deploy": {
    "recargasNoDeployV2": 1,
    "recargasNoDeployV3": 0,
    "rascunhoPreservado": true
  },
  "guarda": [
    {
      "caso": "versão nova",
      "recargas": 1,
      "pedidosDoChunk": 3
    },
    {
      "caso": "version.json 500",
      "recargas": 0,
      "pedidosDoChunk": 1
    }
  ]
}
```

webkit-iphone13:

```json
{
  "falhaUnica": [
    {
      "prefix": "lazy-app",
      "modo": "link direto",
      "aviso": true,
      "recuperou": false,
      "pedidos": 1,
      "recargas": 0
    },
    {
      "prefix": "connection",
      "modo": "link direto",
      "aviso": true,
      "recuperou": false,
      "pedidos": 1,
      "recargas": 0
    },
    {
      "prefix": "lazy-admin",
      "modo": "navegação",
      "aviso": true,
      "recuperou": false,
      "pedidos": 1,
      "recargas": 0
    },
    {
      "prefix": "lazy-admin",
      "modo": "link direto",
      "aviso": true,
      "recuperou": false,
      "pedidos": 1,
      "recargas": 0
    }
  ],
  "foco": {
    "naPrimeiraFalha": "BODY \"\n    Abrir menuGCASPPCentral d\"",
    "aposRetryFalho": "BUTTON \"Tentar novamente\"",
    "durante": "sem estado de carregamento",
    "recuperou": false,
    "depois": "BUTTON \"Tentar novamente\"",
    "recargas": 0
  },
  "cache": {
    "avisosDeCarregamento": 0,
    "novosPedidosJs": 0
  },
  "real404": {
    "recargas": 0,
    "retryRecuperou": false
  },
  "deploy": {
    "recargasNoDeployV2": 1,
    "recargasNoDeployV3": 0,
    "rascunhoPreservado": true
  },
  "guarda": [
    {
      "caso": "versão nova",
      "recargas": 1,
      "pedidosDoChunk": 2
    },
    {
      "caso": "version.json 500",
      "recargas": 0,
      "pedidosDoChunk": 1
    }
  ]
}
```
