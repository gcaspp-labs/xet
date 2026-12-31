# Jornada qa-foco-rascunho: PASSOU

Commit `eaf0b180fa43dbb27dd7c48871e4259d61ae3f52`, início 2026-12-31T20:32:39.976Z, duração 56 s.

### Passos

1. ok: Preparar setor e chamado (313 ms)
2. ok: chromium: foco por teclado e anúncio na falha, retry falho e recuperação (1339 ms): `01-chromium-carregando.png`
3. ok: chromium: deploy v1→v2→v3 com rascunho no chamado (2886 ms): `02-chromium-rascunho-apos-deploy.png`
4. ok: chromium: chunk sempre ausente, versão nova x version.json indisponível (8588 ms)
5. ok: firefox: foco por teclado e anúncio na falha, retry falho e recuperação (1768 ms): `03-firefox-carregando.png`
6. ok: firefox: deploy v1→v2→v3 com rascunho no chamado (3387 ms): `04-firefox-rascunho-apos-deploy.png`
7. ok: firefox: chunk sempre ausente, versão nova x version.json indisponível (9036 ms)
8. ok: webkit: foco por teclado e anúncio na falha, retry falho e recuperação (1540 ms): `05-webkit-carregando.png`
9. ok: webkit: deploy v1→v2→v3 com rascunho no chamado (3163 ms): `06-webkit-rascunho-apos-deploy.png`
10. ok: webkit: chunk sempre ausente, versão nova x version.json indisponível (9344 ms)
11. ok: webkit-iphone13: foco por teclado e anúncio na falha, retry falho e recuperação (1475 ms): `07-webkit-iphone13-carregando.png`
12. ok: webkit-iphone13: deploy v1→v2→v3 com rascunho no chamado (3165 ms): `08-webkit-iphone13-rascunho-apos-deploy.png`
13. ok: webkit-iphone13: chunk sempre ausente, versão nova x version.json indisponível (9267 ms)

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
