# Jornada qa-raiz: PASSOU

Commit `0fda3ca08fd0e37e50c49755fe9b203facbdd839`, início 2027-01-01T00:05:04.067Z, duração 152 s.

### Passos

1. ok: / e /login sem sessão, HTTP/2, cache frio, 100 ms e 300 ms: tempo até o formulário e JS pedido (151547 ms)

### Estado final observado

Entrada sem sessão:

```json
{
  "100 ms, 10 Mbit/s /": {
    "base": {
      "medianaMs": 922,
      "arquivos": 1,
      "gzip": 478620
    },
    "head": {
      "medianaMs": 930,
      "arquivos": 3,
      "gzip": 185251
    }
  },
  "100 ms, 10 Mbit/s /login": {
    "base": {
      "medianaMs": 921,
      "arquivos": 1,
      "gzip": 478620
    },
    "head": {
      "medianaMs": 453,
      "arquivos": 3,
      "gzip": 185251
    }
  },
  "300 ms, 1,6 Mbit/s /": {
    "base": {
      "medianaMs": 3703,
      "arquivos": 1,
      "gzip": 478620
    },
    "head": {
      "medianaMs": 2140,
      "arquivos": 3,
      "gzip": 185251
    }
  },
  "300 ms, 1,6 Mbit/s /login": {
    "base": {
      "medianaMs": 3649,
      "arquivos": 1,
      "gzip": 478620
    },
    "head": {
      "medianaMs": 2137,
      "arquivos": 3,
      "gzip": 185251
    }
  }
}
```
