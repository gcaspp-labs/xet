# Jornada carregamento-medicao-http2: PASSOU

Commit `bf8a9a5baaec7531ff2e6a160acc8da7d165b3bd`, início 2026-12-31T19:24:14.919Z, duração 154 s.

### Passos

1. ok: Preparar setor e chamado (371 ms)
2. ok: JavaScript do login: entrada + modulepreload e pedidos reais, gzip (1433 ms)
3. ok: Primeira abertura de /chamados/:id, cache frio, rede local, sem limite (16517 ms)
4. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 100 ms de latência, 10 Mbit/s (34019 ms)
5. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 300 ms de latência, 1,6 Mbit/s (101851 ms)

### Estado final observado

Login:

```json
{
  "antes": {
    "arquivosNoHtml": 1,
    "gzipHtml": 478621,
    "jsPedidos": 1,
    "gzipPedidos": 478621,
    "bytesTransferidosJs": 479165,
    "requisicoesTotais": 11
  },
  "depois": {
    "arquivosNoHtml": 3,
    "gzipHtml": 185151,
    "jsPedidos": 3,
    "gzipPedidos": 185151,
    "bytesTransferidosJs": 185746,
    "requisicoesTotais": 13
  }
}
```

Chamado, rede local, sem limite (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 253,
    "minMs": 243,
    "maxMs": 259,
    "temposMs": "251, 247, 246, 243, 259, 258, 256, 248, 254, 254",
    "requisicoesTotais": 32,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479133,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 224,
    "minMs": 202,
    "maxMs": 276,
    "temposMs": "218, 263, 225, 276, 269, 212, 202, 206, 222, 264",
    "requisicoesTotais": 36,
    "requisicoesJs": 5,
    "css": 1,
    "gzipJs": 469328,
    "bytesTransferidosJs": 470282,
    "protocolo": "h2"
  }
}
```

Chamado, rede limitada: 100 ms de latência, 10 Mbit/s (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 1428,
    "minMs": 1423,
    "maxMs": 1434,
    "temposMs": "1427, 1429, 1431, 1425, 1428, 1426, 1423, 1432, 1434, 1426",
    "requisicoesTotais": 33,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479133,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 951,
    "minMs": 919,
    "maxMs": 958,
    "temposMs": "941, 952, 956, 956, 920, 958, 949, 952, 948, 919",
    "requisicoesTotais": 37,
    "requisicoesJs": 5,
    "css": 1,
    "gzipJs": 469328,
    "bytesTransferidosJs": 470282,
    "protocolo": "h2"
  }
}
```

Chamado, rede limitada: 300 ms de latência, 1,6 Mbit/s (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 4150,
    "minMs": 4142,
    "maxMs": 4217,
    "temposMs": "4147, 4149, 4216, 4142, 4207, 4150, 4142, 4210, 4143, 4217",
    "requisicoesTotais": 33,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479133,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 3663,
    "minMs": 3650,
    "maxMs": 4151,
    "temposMs": "3653, 3653, 3650, 3669, 3665, 4151, 3653, 3661, 3664, 3666",
    "requisicoesTotais": 37,
    "requisicoesJs": 5,
    "css": 1,
    "gzipJs": 469328,
    "bytesTransferidosJs": 470305,
    "protocolo": "h2"
  }
}
```
