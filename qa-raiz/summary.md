# Jornada qa-raiz: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T21:51:41.975Z, duração 230 s.

### Passos

1. ok: / e /login sem sessão, HTTP/2, cache frio, 100 ms e 300 ms: tempo até o formulário e JS pedido (230025 ms)

### Estado final observado

Entrada sem sessão:

```json
{
  "100 ms, 10 Mbit/s /": {
    "base": {
      "medianaMs": 923,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 931,
      "arquivos": 3,
      "gzip": 185059
    }
  },
  "100 ms, 10 Mbit/s /login": {
    "base": {
      "medianaMs": 920,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 961,
      "arquivos": 3,
      "gzip": 185059
    }
  },
  "100 ms, 10 Mbit/s / (sessão expirada)": {
    "base": {
      "medianaMs": 920,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 930,
      "arquivos": 3,
      "gzip": 185059
    }
  },
  "300 ms, 1,6 Mbit/s /": {
    "base": {
      "medianaMs": 3641,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 2130,
      "arquivos": 3,
      "gzip": 185059
    }
  },
  "300 ms, 1,6 Mbit/s /login": {
    "base": {
      "medianaMs": 3647,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 2130,
      "arquivos": 3,
      "gzip": 185059
    }
  },
  "300 ms, 1,6 Mbit/s / (sessão expirada)": {
    "base": {
      "medianaMs": 3637,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 2134,
      "arquivos": 3,
      "gzip": 185059
    }
  }
}
```
