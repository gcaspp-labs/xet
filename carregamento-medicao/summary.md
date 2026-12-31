# Jornada carregamento-medicao: PASSOU

Commit `6e6c522453361133924465918d65c97f9c60eb57`, início 2026-12-31T18:35:11.835Z, duração 205 s.

### Passos

1. ok: Preparar setor e chamado (316 ms)
2. ok: JavaScript do login: entrada + modulepreload e pedidos reais, gzip (1395 ms)
3. ok: Primeira abertura de /chamados/:id, cache frio, rede local, sem limite (16287 ms)
4. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 100 ms de latência, 10 Mbit/s (46413 ms)
5. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 300 ms de latência, 1,6 Mbit/s (138570 ms)
6. ok: Comparar com a base: /atendimentos/:id de chamado em andamento (1537 ms)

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
    "arquivosNoHtml": 4,
    "gzipHtml": 186909,
    "jsPedidos": 4,
    "gzipPedidos": 186909,
    "bytesTransferidosJs": 188703,
    "requisicoesTotais": 14
  }
}
```

Chamado, rede local, sem limite (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 237,
    "minMs": 231,
    "maxMs": 268,
    "temposMs": "268, 233, 245, 238, 251, 234, 236, 236, 245, 231",
    "requisicoesTotais": 32,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479367
  },
  "depois": {
    "medianaMs": 192,
    "minMs": 180,
    "maxMs": 308,
    "temposMs": "205, 308, 190, 184, 196, 189, 282, 193, 188, 180",
    "requisicoesTotais": 85,
    "requisicoesJs": 47,
    "css": 1,
    "gzipJs": 482317,
    "bytesTransferidosJs": 502147
  }
}
```

Chamado, rede limitada: 100 ms de latência, 10 Mbit/s (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 1425,
    "minMs": 1419,
    "maxMs": 1433,
    "temposMs": "1421, 1433, 1419, 1424, 1427, 1426, 1425, 1420, 1430, 1421",
    "requisicoesTotais": 35,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479284
  },
  "depois": {
    "medianaMs": 1936,
    "minMs": 1930,
    "maxMs": 1951,
    "temposMs": "1951, 1939, 1932, 1935, 1930, 1936, 1936, 1936, 1947, 1940",
    "requisicoesTotais": 79,
    "requisicoesJs": 47,
    "css": 1,
    "gzipJs": 482317,
    "bytesTransferidosJs": 502147
  }
}
```

Chamado, rede limitada: 300 ms de latência, 1,6 Mbit/s (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 4150,
    "minMs": 4142,
    "maxMs": 4222,
    "temposMs": "4211, 4145, 4152, 4146, 4211, 4142, 4144, 4222, 4213, 4147",
    "requisicoesTotais": 35,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479284
  },
  "depois": {
    "medianaMs": 6164,
    "minMs": 6150,
    "maxMs": 6182,
    "temposMs": "6160, 6167, 6154, 6164, 6150, 6154, 6164, 6163, 6164, 6182",
    "requisicoesTotais": 81,
    "requisicoesJs": 47,
    "css": 1,
    "gzipJs": 482317,
    "bytesTransferidosJs": 502147
  }
}
```

Base e PR:

```json
"ambos mostram Não encontrado (comportamento inalterado)"
```
