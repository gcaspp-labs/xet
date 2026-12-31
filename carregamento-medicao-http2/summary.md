# Jornada carregamento-medicao-http2: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T21:55:36.424Z, duração 325 s.

### Passos

1. ok: Preparar setor e chamado (309 ms)
2. ok: JavaScript do login: entrada + modulepreload e pedidos reais, gzip (1417 ms)
3. ok: Primeira abertura de /chamados/:id, cache frio, rede local, sem limite (33749 ms)
4. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 100 ms de latência, 10 Mbit/s (73450 ms)
5. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 300 ms de latência, 1,6 Mbit/s (216101 ms)

### Estado final observado

Login:

```json
{
  "antes": {
    "arquivosNoHtml": 1,
    "gzipHtml": 478621,
    "jsPedidos": 1,
    "gzipPedidos": 478621,
    "bytesTransferidosJs": 479133,
    "requisicoesTotais": 11
  },
  "depois": {
    "arquivosNoHtml": 3,
    "gzipHtml": 185059,
    "jsPedidos": 3,
    "gzipPedidos": 185059,
    "bytesTransferidosJs": 185729,
    "requisicoesTotais": 13
  }
}
```

Chamado, rede local, sem limite (20 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 254,
    "minMs": 241,
    "maxMs": 274,
    "temposMs": "254, 241, 246, 262, 246, 259, 274, 255, 258, 256, 248, 246, 247, 243, 254, 263, 263, 246, 245, 261",
    "requisicoesTotais": 32,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479133,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 295,
    "minMs": 262,
    "maxMs": 318,
    "temposMs": "297, 298, 298, 292, 289, 263, 302, 311, 277, 289, 308, 307, 262, 266, 318, 287, 293, 305, 272, 303",
    "requisicoesTotais": 35,
    "requisicoesJs": 4,
    "css": 1,
    "gzipJs": 466587,
    "bytesTransferidosJs": 467567,
    "protocolo": "h2"
  }
}
```

Chamado, rede limitada: 100 ms de latência, 10 Mbit/s (20 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 1429,
    "minMs": 1424,
    "maxMs": 1440,
    "temposMs": "1433, 1427, 1427, 1434, 1432, 1429, 1429, 1429, 1428, 1431, 1440, 1429, 1437, 1425, 1434, 1424, 1426, 1433, 1427, 1424",
    "requisicoesTotais": 33,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479133,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 1461,
    "minMs": 1449,
    "maxMs": 1480,
    "temposMs": "1460, 1456, 1464, 1461, 1452, 1467, 1465, 1470, 1480, 1463, 1457, 1455, 1468, 1468, 1454, 1460, 1449, 1460, 1467, 1452",
    "requisicoesTotais": 36,
    "requisicoesJs": 4,
    "css": 1,
    "gzipJs": 466587,
    "bytesTransferidosJs": 467526,
    "protocolo": "h2"
  }
}
```

Chamado, rede limitada: 300 ms de latência, 1,6 Mbit/s (20 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 4152,
    "minMs": 4139,
    "maxMs": 4214,
    "temposMs": "4151, 4214, 4139, 4211, 4151, 4150, 4143, 4153, 4143, 4149, 4158, 4147, 4149, 4143, 4153, 4210, 4152, 4213, 4153, 4156",
    "requisicoesTotais": 33,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479133,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 4652,
    "minMs": 4639,
    "maxMs": 4663,
    "temposMs": "4656, 4660, 4641, 4643, 4652, 4650, 4648, 4663, 4639, 4657, 4652, 4653, 4652, 4644, 4654, 4646, 4647, 4650, 4659, 4660",
    "requisicoesTotais": 36,
    "requisicoesJs": 4,
    "css": 1,
    "gzipJs": 466587,
    "bytesTransferidosJs": 467581,
    "protocolo": "h2"
  }
}
```
