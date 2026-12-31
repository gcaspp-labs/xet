# Jornada qa-midia-preparo: PASSOU

Commit `fbc69110962d46c9e48bdf952d48234aa867f8ab`, início 2026-12-31T21:30:59.473Z, duração 29 s.

### Passos

1. ok: Supervisor responsável por um chamado (297 ms)
2. ok: chromium: anexo e texto em preparo com versão nova publicada (6233 ms): `01-chromium-anexo-apos-falha-tardia.png`
3. ok: firefox: anexo e texto em preparo com versão nova publicada (6841 ms): `02-firefox-anexo-apos-falha-tardia.png`
4. ok: webkit: anexo e texto em preparo com versão nova publicada (7291 ms): `03-webkit-anexo-apos-falha-tardia.png`
5. ok: webkit-iphone13: anexo e texto em preparo com versão nova publicada (7244 ms): `04-webkit-iphone13-anexo-apos-falha-tardia.png`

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
