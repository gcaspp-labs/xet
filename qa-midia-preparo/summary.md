# Jornada qa-midia-preparo: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T22:09:38.554Z, duração 29 s.

### Passos

1. ok: Supervisor responsável por um chamado (335 ms)
2. ok: chromium: anexo e texto em preparo com versão nova publicada (6256 ms): `01-chromium-anexo-apos-falha-tardia.png`
3. ok: firefox: anexo e texto em preparo com versão nova publicada (6782 ms): `02-firefox-anexo-apos-falha-tardia.png`
4. ok: webkit: anexo e texto em preparo com versão nova publicada (7292 ms): `03-webkit-anexo-apos-falha-tardia.png`
5. ok: webkit-iphone13: anexo e texto em preparo com versão nova publicada (7217 ms): `04-webkit-iphone13-anexo-apos-falha-tardia.png`

### Estado final observado

chromium mídia em preparo:

```json
{
  "compositor": {
    "jsNovo": 0,
    "anexo": true
  },
  "falhaTardiaComCompositorAberto": {
    "pedidos": 1,
    "recargas": 0,
    "anexo": true,
    "texto": "texto chromium"
  },
  "saidaParaRotaComFalha": {
    "recargas": 1,
    "aviso": true,
    "compositor": 0
  },
  "volta": {
    "texto": true,
    "anexo": 0
  }
}
```

firefox mídia em preparo:

```json
{
  "compositor": {
    "jsNovo": 0,
    "anexo": true
  },
  "falhaTardiaComCompositorAberto": {
    "pedidos": 1,
    "recargas": 0,
    "anexo": true,
    "texto": "texto firefox"
  },
  "saidaParaRotaComFalha": {
    "recargas": 1,
    "aviso": true,
    "compositor": 0
  },
  "volta": {
    "texto": true,
    "anexo": 0
  }
}
```

webkit mídia em preparo:

```json
{
  "compositor": {
    "jsNovo": 0,
    "anexo": true
  },
  "falhaTardiaComCompositorAberto": {
    "pedidos": 1,
    "recargas": 0,
    "anexo": true,
    "texto": "texto webkit"
  },
  "saidaParaRotaComFalha": {
    "recargas": 1,
    "aviso": true,
    "compositor": 0
  },
  "volta": {
    "texto": true,
    "anexo": 0
  }
}
```

webkit-iphone13 mídia em preparo:

```json
{
  "compositor": {
    "jsNovo": 0,
    "anexo": true
  },
  "falhaTardiaComCompositorAberto": {
    "pedidos": 1,
    "recargas": 0,
    "anexo": true,
    "texto": "texto webkit-iphone13"
  },
  "saidaParaRotaComFalha": {
    "recargas": 1,
    "aviso": true,
    "compositor": 0
  },
  "volta": {
    "texto": true,
    "anexo": 0
  }
}
```

Divergências:

```json
[]
```
