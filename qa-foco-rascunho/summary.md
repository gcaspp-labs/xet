# Jornada qa-foco-rascunho: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T22:08:41.743Z, duração 57 s.

### Passos

1. ok: Preparar setor e chamado (308 ms)
2. ok: chromium: foco por teclado e anúncio na falha, retry falho e recuperação (1295 ms): `01-chromium-carregando.png`
3. ok: chromium: deploy v1→v2→v3 com rascunho no chamado (2823 ms): `02-chromium-rascunho-apos-deploy.png`
4. ok: chromium: chunk sempre ausente, versão nova x version.json indisponível (8789 ms)
5. ok: firefox: foco por teclado e anúncio na falha, retry falho e recuperação (1923 ms): `03-firefox-carregando.png`
6. ok: firefox: deploy v1→v2→v3 com rascunho no chamado (3446 ms): `04-firefox-rascunho-apos-deploy.png`
7. ok: firefox: chunk sempre ausente, versão nova x version.json indisponível (9190 ms)
8. ok: webkit: foco por teclado e anúncio na falha, retry falho e recuperação (1556 ms): `05-webkit-carregando.png`
9. ok: webkit: deploy v1→v2→v3 com rascunho no chamado (3254 ms): `06-webkit-rascunho-apos-deploy.png`
10. ok: webkit: chunk sempre ausente, versão nova x version.json indisponível (9326 ms)
11. ok: webkit-iphone13: foco por teclado e anúncio na falha, retry falho e recuperação (1556 ms): `07-webkit-iphone13-carregando.png`
12. ok: webkit-iphone13: deploy v1→v2→v3 com rascunho no chamado (3210 ms): `08-webkit-iphone13-rascunho-apos-deploy.png`
13. ok: webkit-iphone13: chunk sempre ausente, versão nova x version.json indisponível (9237 ms)

### Estado final observado

chromium:

```json
{
  "foco": {
    "naPrimeiraFalha": "BODY \"\n    Recolher menuGCASPPCentra\"",
    "aposRetryFalho": "BUTTON \"Tentar novamente\"",
    "durante": "DIV[status] \"Carregando…\"",
    "depois": "H1 \"Usuários\""
  },
  "cache": {
    "avisos": 0,
    "novosJs": 0
  },
  "deploy": {
    "v2": 1,
    "v3": 0
  },
  "guarda": [
    {
      "caso": "versão nova",
      "recargas": 1,
      "pedidos": 4
    },
    {
      "caso": "version.json 500",
      "recargas": 0,
      "pedidos": 3
    }
  ]
}
```

firefox:

```json
{
  "foco": {
    "naPrimeiraFalha": "BODY \"\n    Recolher menuGCASPPCentra\"",
    "aposRetryFalho": "BUTTON \"Tentar novamente\"",
    "durante": "DIV[status] \"Carregando…\"",
    "depois": "H1 \"Usuários\""
  },
  "cache": {
    "avisos": 1,
    "novosJs": 0
  },
  "deploy": {
    "v2": 1,
    "v3": 0
  },
  "guarda": [
    {
      "caso": "versão nova",
      "recargas": 1,
      "pedidos": 4
    },
    {
      "caso": "version.json 500",
      "recargas": 0,
      "pedidos": 3
    }
  ]
}
```

webkit:

```json
{
  "foco": {
    "naPrimeiraFalha": "BODY \"\n    Recolher menuGCASPPCentra\"",
    "aposRetryFalho": "BUTTON \"Tentar novamente\"",
    "durante": "DIV[status] \"Carregando…\"",
    "depois": "H1 \"Usuários\""
  },
  "cache": {
    "avisos": 1,
    "novosJs": 0
  },
  "deploy": {
    "v2": 1,
    "v3": 0
  },
  "guarda": [
    {
      "caso": "versão nova",
      "recargas": 1,
      "pedidos": 4
    },
    {
      "caso": "version.json 500",
      "recargas": 0,
      "pedidos": 3
    }
  ]
}
```

webkit-iphone13:

```json
{
  "foco": {
    "naPrimeiraFalha": "BODY \"\n    Abrir menuGCASPPCentral d\"",
    "aposRetryFalho": "BUTTON \"Tentar novamente\"",
    "durante": "DIV[status] \"Carregando…\"",
    "depois": "H1 \"Usuários\""
  },
  "cache": {
    "avisos": 1,
    "novosJs": 0
  },
  "deploy": {
    "v2": 1,
    "v3": 0
  },
  "guarda": [
    {
      "caso": "versão nova",
      "recargas": 1,
      "pedidos": 4
    },
    {
      "caso": "version.json 500",
      "recargas": 0,
      "pedidos": 3
    }
  ]
}
```
