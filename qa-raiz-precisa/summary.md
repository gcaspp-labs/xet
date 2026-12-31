# Jornada qa-raiz-precisa: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T22:23:45.545Z, duração 230 s.

### Passos

1. ok: / e /login sem sessão, HTTP/2, cache frio, 100 ms e 300 ms: tempo até o formulário e JS pedido (229992 ms)

### Estado final observado

Entrada sem sessão:

```json
{
  "100 ms, 10 Mbit/s /": {
    "base": {
      "medianaMs": 831,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 553,
      "arquivos": 3,
      "gzip": 185058
    }
  },
  "100 ms, 10 Mbit/s /login": {
    "base": {
      "medianaMs": 715,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 446,
      "arquivos": 3,
      "gzip": 185058
    }
  },
  "100 ms, 10 Mbit/s / (sessão expirada)": {
    "base": {
      "medianaMs": 828,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 553,
      "arquivos": 3,
      "gzip": 185058
    }
  },
  "300 ms, 1,6 Mbit/s /": {
    "base": {
      "medianaMs": 3543,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 2043,
      "arquivos": 3,
      "gzip": 185058
    }
  },
  "300 ms, 1,6 Mbit/s /login": {
    "base": {
      "medianaMs": 3231,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 1732,
      "arquivos": 3,
      "gzip": 185058
    }
  },
  "300 ms, 1,6 Mbit/s / (sessão expirada)": {
    "base": {
      "medianaMs": 3547,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 2042,
      "arquivos": 3,
      "gzip": 185058
    }
  }
}
```
