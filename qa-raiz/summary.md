# Jornada qa-raiz: PASSOU

Commit `fbc69110962d46c9e48bdf952d48234aa867f8ab`, início 2026-12-31T21:34:03.880Z, duração 161 s.

### Passos

1. ok: / e /login sem sessão, HTTP/2, cache frio, 100 ms e 300 ms: tempo até o formulário e JS pedido (160403 ms)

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
      "arquivos": 4,
      "gzip": 465306
    }
  },
  "100 ms, 10 Mbit/s /login": {
    "base": {
      "medianaMs": 920,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 945,
      "arquivos": 3,
      "gzip": 185002
    }
  },
  "300 ms, 1,6 Mbit/s /": {
    "base": {
      "medianaMs": 3647,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 2132,
      "arquivos": 4,
      "gzip": 465306
    }
  },
  "300 ms, 1,6 Mbit/s /login": {
    "base": {
      "medianaMs": 3648,
      "arquivos": 1,
      "gzip": 478621
    },
    "head": {
      "medianaMs": 2135,
      "arquivos": 3,
      "gzip": 185002
    }
  }
}
```
