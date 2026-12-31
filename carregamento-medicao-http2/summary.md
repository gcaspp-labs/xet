# Jornada carregamento-medicao-http2: PASSOU

Commit `6e6c522453361133924465918d65c97f9c60eb57`, início 2026-12-31T18:39:24.574Z, duração 174 s.

### Passos

1. ok: Preparar setor e chamado (305 ms)
2. ok: JavaScript do login: entrada + modulepreload e pedidos reais, gzip (1443 ms)
3. ok: Primeira abertura de /chamados/:id, cache frio, rede local, sem limite (16128 ms)
4. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 100 ms de latência, 10 Mbit/s (38571 ms)
5. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 300 ms de latência, 1,6 Mbit/s (117829 ms)

### Estado final observado

Login:

```json
{
  "antes": {
    "arquivosNoHtml": 1,
    "gzipHtml": 478621,
    "jsPedidos": 1,
    "gzipPedidos": 478621,
    "bytesTransferidosJs": 497911,
    "requisicoesTotais": 11
  },
  "depois": {
    "arquivosNoHtml": 4,
    "gzipHtml": 186909,
    "jsPedidos": 4,
    "gzipPedidos": 186909,
    "bytesTransferidosJs": 197512,
    "requisicoesTotais": 14
  }
}
```

Chamado, rede local, sem limite (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 298,
    "minMs": 229,
    "maxMs": 308,
    "temposMs": "308, 288, 306, 303, 295, 288, 279, 229, 301, 300",
    "requisicoesTotais": 32,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 497911,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 188,
    "minMs": 183,
    "maxMs": 282,
    "temposMs": "282, 183, 188, 195, 200, 185, 190, 188, 184, 186",
    "requisicoesTotais": 80,
    "requisicoesJs": 47,
    "css": 1,
    "gzipJs": 482317,
    "bytesTransferidosJs": 513573,
    "protocolo": "h2"
  }
}
```

Chamado, rede limitada: 100 ms de latência, 10 Mbit/s (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 1425,
    "minMs": 1421,
    "maxMs": 1432,
    "temposMs": "1424, 1432, 1425, 1423, 1431, 1430, 1425, 1428, 1421, 1425",
    "requisicoesTotais": 33,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 497911,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 1441,
    "minMs": 1436,
    "maxMs": 1471,
    "temposMs": "1448, 1436, 1436, 1438, 1442, 1471, 1445, 1441, 1441, 1440",
    "requisicoesTotais": 81,
    "requisicoesJs": 47,
    "css": 1,
    "gzipJs": 482317,
    "bytesTransferidosJs": 513541,
    "protocolo": "h2"
  }
}
```

Chamado, rede limitada: 300 ms de latência, 1,6 Mbit/s (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 4176,
    "minMs": 4152,
    "maxMs": 4204,
    "temposMs": "4161, 4178, 4166, 4152, 4183, 4174, 4182, 4167, 4204, 4188",
    "requisicoesTotais": 33,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 497911,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 5173,
    "minMs": 5163,
    "maxMs": 5692,
    "temposMs": "5172, 5170, 5655, 5692, 5169, 5184, 5163, 5173, 5165, 5174",
    "requisicoesTotais": 81,
    "requisicoesJs": 47,
    "css": 1,
    "gzipJs": 482317,
    "bytesTransferidosJs": 513539,
    "protocolo": "h2"
  }
}
```
