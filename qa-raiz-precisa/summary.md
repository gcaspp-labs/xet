# Jornada qa-raiz-precisa: PASSOU

Commit `0fda3ca08fd0e37e50c49755fe9b203facbdd839`, início 2027-01-01T00:07:42.012Z, duração 230 s.

### Passos

1. ok: / e /login sem sessão, HTTP/2, cache frio, 100 ms e 300 ms: tempo até o formulário e JS pedido (230001 ms)

### Estado final observado

Entrada sem sessão:

```json
{
  "100 ms, 10 Mbit/s /": {
    "base": {
      "medianaMs": 832,
      "arquivos": 1,
      "gzip": 478620
    },
    "head": {
      "medianaMs": 552,
      "arquivos": 3,
      "gzip": 185251
    }
  },
  "100 ms, 10 Mbit/s /login": {
    "base": {
      "medianaMs": 708,
      "arquivos": 1,
      "gzip": 478620
    },
    "head": {
      "medianaMs": 450,
      "arquivos": 3,
      "gzip": 185251
    }
  },
  "100 ms, 10 Mbit/s / (sessão expirada)": {
    "base": {
      "medianaMs": 819,
      "arquivos": 1,
      "gzip": 478620
    },
    "head": {
      "medianaMs": 552,
      "arquivos": 3,
      "gzip": 185251
    }
  },
  "300 ms, 1,6 Mbit/s /": {
    "base": {
      "medianaMs": 3543,
      "arquivos": 1,
      "gzip": 478620
    },
    "head": {
      "medianaMs": 2040,
      "arquivos": 3,
      "gzip": 185251
    }
  },
  "300 ms, 1,6 Mbit/s /login": {
    "base": {
      "medianaMs": 3231,
      "arquivos": 1,
      "gzip": 478620
    },
    "head": {
      "medianaMs": 1734,
      "arquivos": 3,
      "gzip": 185251
    }
  },
  "300 ms, 1,6 Mbit/s / (sessão expirada)": {
    "base": {
      "medianaMs": 3548,
      "arquivos": 1,
      "gzip": 478620
    },
    "head": {
      "medianaMs": 2037,
      "arquivos": 3,
      "gzip": 185251
    }
  }
}
```
