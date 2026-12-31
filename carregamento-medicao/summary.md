# Jornada carregamento-medicao: PASSOU

Commit `bf8a9a5baaec7531ff2e6a160acc8da7d165b3bd`, início 2026-12-31T19:26:49.475Z, duração 178 s.

### Passos

1. ok: Preparar setor e chamado (307 ms)
2. ok: JavaScript do login: entrada + modulepreload e pedidos reais, gzip (1385 ms)
3. ok: Primeira abertura de /chamados/:id, cache frio, rede local, sem limite (16258 ms)
4. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 100 ms de latência, 10 Mbit/s (38352 ms)
5. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 300 ms de latência, 1,6 Mbit/s (120035 ms)
6. ok: Comparar com a base: /atendimentos/:id de chamado em andamento (1498 ms)

### Estado final observado

Login:

```json
{
  "antes": {
    "arquivosNoHtml": 1,
    "gzipHtml": 478621,
    "jsPedidos": 1,
    "gzipPedidos": 478621,
    "bytesTransferidosJs": 479367,
    "requisicoesTotais": 11
  },
  "depois": {
    "arquivosNoHtml": 3,
    "gzipHtml": 185151,
    "jsPedidos": 3,
    "gzipPedidos": 185151,
    "bytesTransferidosJs": 186565,
    "requisicoesTotais": 13
  }
}
```

Chamado, rede local, sem limite (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 244,
    "minMs": 232,
    "maxMs": 265,
    "temposMs": "246, 243, 250, 245, 249, 234, 232, 265, 243, 243",
    "requisicoesTotais": 32,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479367
  },
  "depois": {
    "medianaMs": 212,
    "minMs": 199,
    "maxMs": 228,
    "temposMs": "216, 212, 213, 217, 208, 208, 212, 199, 202, 228",
    "requisicoesTotais": 36,
    "requisicoesJs": 5,
    "css": 1,
    "gzipJs": 469328,
    "bytesTransferidosJs": 471689
  }
}
```

Chamado, rede limitada: 100 ms de latência, 10 Mbit/s (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 1427,
    "minMs": 1419,
    "maxMs": 1437,
    "temposMs": "1426, 1437, 1431, 1431, 1428, 1422, 1433, 1425, 1420, 1419",
    "requisicoesTotais": 35,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479284
  },
  "depois": {
    "medianaMs": 957,
    "minMs": 919,
    "maxMs": 979,
    "temposMs": "946, 964, 959, 951, 961, 957, 919, 954, 957, 979",
    "requisicoesTotais": 39,
    "requisicoesJs": 5,
    "css": 1,
    "gzipJs": 469328,
    "bytesTransferidosJs": 471689
  }
}
```

Chamado, rede limitada: 300 ms de latência, 1,6 Mbit/s (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 4161,
    "minMs": 4133,
    "maxMs": 4216,
    "temposMs": "4143, 4143, 4209, 4216, 4151, 4143, 4170, 4133, 4215, 4216",
    "requisicoesTotais": 35,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479284
  },
  "depois": {
    "medianaMs": 3665,
    "minMs": 3652,
    "maxMs": 4170,
    "temposMs": "4170, 3654, 4145, 3664, 3665, 3658, 4168, 3652, 3658, 4149",
    "requisicoesTotais": 39,
    "requisicoesJs": 5,
    "css": 1,
    "gzipJs": 469328,
    "bytesTransferidosJs": 471689
  }
}
```

Base e PR:

```json
"ambos mostram Não encontrado (comportamento inalterado)"
```
