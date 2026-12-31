# Jornada qa-pwa-expirado: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T21:51:28.065Z, duração 14 s.

### Passos

1. ok: Preparar setor e chamado (322 ms)
2. ok: chromium: app com service worker, sessão expira, reabrir pela start_url e entrar de novo (2909 ms): `01-chromium-pwa-expirado.png`
3. ok: firefox: app com service worker, sessão expira, reabrir pela start_url e entrar de novo (3536 ms): `02-firefox-pwa-expirado.png`
4. ok: webkit: app com service worker, sessão expira, reabrir pela start_url e entrar de novo (3117 ms): `03-webkit-pwa-expirado.png`
5. ok: webkit-iphone13: app com service worker, sessão expira, reabrir pela start_url e entrar de novo (3118 ms): `04-webkit-iphone13-pwa-expirado.png`

### Estado final observado

chromium PWA:

```json
{
  "startUrl": "/",
  "url": "/login",
  "js": "field index rolldown-runtime",
  "swControla": true,
  "depoisDoLogin": {
    "url": "/atendimentos",
    "js": "field index lazy-app rolldown-runtime",
    "erros": 0
  }
}
```

firefox PWA:

```json
{
  "startUrl": "/",
  "url": "/login",
  "js": "field index rolldown-runtime",
  "swControla": false,
  "depoisDoLogin": {
    "url": "/atendimentos",
    "js": "field index lazy-app rolldown-runtime",
    "erros": 0
  }
}
```

webkit PWA:

```json
{
  "startUrl": "/",
  "url": "/login",
  "js": "field index rolldown-runtime",
  "swControla": true,
  "depoisDoLogin": {
    "url": "/atendimentos",
    "js": "field index lazy-app rolldown-runtime",
    "erros": 0
  }
}
```

webkit-iphone13 PWA:

```json
{
  "startUrl": "/",
  "url": "/login",
  "js": "field index rolldown-runtime",
  "swControla": true,
  "depoisDoLogin": {
    "url": "/atendimentos",
    "js": "field index lazy-app rolldown-runtime",
    "erros": 0
  }
}
```

Divergências:

```json
[]
```
