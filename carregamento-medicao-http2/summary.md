# Jornada carregamento-medicao-http2: PASSOU

Commit `fbc69110962d46c9e48bdf952d48234aa867f8ab`, início 2026-12-31T21:27:10.653Z, duração 160 s.

### Passos

1. ok: Preparar setor e chamado (288 ms)
2. ok: JavaScript do login: entrada + modulepreload e pedidos reais, gzip (1435 ms)
3. ok: Primeira abertura de /chamados/:id, cache frio, rede local, sem limite (17024 ms)
4. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 100 ms de latência, 10 Mbit/s (35849 ms)
5. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 300 ms de latência, 1,6 Mbit/s (104833 ms)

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
    "gzipHtml": 185002,
    "jsPedidos": 3,
    "gzipPedidos": 185002,
    "bytesTransferidosJs": 185672,
    "requisicoesTotais": 13
  }
}
```

Chamado, rede local, sem limite (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 256,
    "minMs": 244,
    "maxMs": 283,
    "temposMs": "244, 245, 253, 259, 251, 268, 244, 275, 283, 269",
    "requisicoesTotais": 33,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479133,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 293,
    "minMs": 269,
    "maxMs": 331,
    "temposMs": "288, 285, 283, 269, 304, 289, 296, 331, 303, 313",
    "requisicoesTotais": 35,
    "requisicoesJs": 4,
    "css": 1,
    "gzipJs": 465306,
    "bytesTransferidosJs": 466286,
    "protocolo": "h2"
  }
}
```

Chamado, rede limitada: 100 ms de latência, 10 Mbit/s (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 1430,
    "minMs": 1425,
    "maxMs": 1447,
    "temposMs": "1447, 1430, 1425, 1430, 1429, 1427, 1429, 1430, 1430, 1430",
    "requisicoesTotais": 33,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479133,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 1437,
    "minMs": 1432,
    "maxMs": 1453,
    "temposMs": "1453, 1432, 1437, 1438, 1445, 1437, 1436, 1434, 1437, 1443",
    "requisicoesTotais": 36,
    "requisicoesJs": 4,
    "css": 1,
    "gzipJs": 465306,
    "bytesTransferidosJs": 466286,
    "protocolo": "h2"
  }
}
```

Chamado, rede limitada: 300 ms de latência, 1,6 Mbit/s (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 4149,
    "minMs": 4139,
    "maxMs": 4225,
    "temposMs": "4146, 4139, 4218, 4143, 4223, 4152, 4225, 4139, 4146, 4204",
    "requisicoesTotais": 33,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479133,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 4154,
    "minMs": 4140,
    "maxMs": 4167,
    "temposMs": "4156, 4147, 4151, 4153, 4162, 4161, 4144, 4167, 4140, 4155",
    "requisicoesTotais": 36,
    "requisicoesJs": 4,
    "css": 1,
    "gzipJs": 465306,
    "bytesTransferidosJs": 466309,
    "protocolo": "h2"
  }
}
```
