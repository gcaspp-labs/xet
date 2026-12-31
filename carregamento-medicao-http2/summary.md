# Jornada carregamento-medicao-http2: PASSOU

Commit `f35c6c176190e0e8ed921146275143267ee4caa4`, início 2026-12-31T20:53:54.651Z, duração 159 s.

### Passos

1. ok: Preparar setor e chamado (322 ms)
2. ok: JavaScript do login: entrada + modulepreload e pedidos reais, gzip (1451 ms)
3. ok: Primeira abertura de /chamados/:id, cache frio, rede local, sem limite (16919 ms)
4. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 100 ms de latência, 10 Mbit/s (35600 ms)
5. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 300 ms de latência, 1,6 Mbit/s (104722 ms)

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
    "arquivosNoHtml": 2,
    "gzipHtml": 184170,
    "jsPedidos": 2,
    "gzipPedidos": 184170,
    "bytesTransferidosJs": 184800,
    "requisicoesTotais": 12
  }
}
```

Chamado, rede local, sem limite (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 258,
    "minMs": 245,
    "maxMs": 284,
    "temposMs": "284, 267, 252, 260, 263, 259, 257, 255, 245, 251",
    "requisicoesTotais": 32,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479124,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 293,
    "minMs": 279,
    "maxMs": 321,
    "temposMs": "284, 293, 295, 293, 279, 321, 300, 292, 285, 289",
    "requisicoesTotais": 34,
    "requisicoesJs": 3,
    "css": 1,
    "gzipJs": 464357,
    "bytesTransferidosJs": 465298,
    "protocolo": "h2"
  }
}
```

Chamado, rede limitada: 100 ms de latência, 10 Mbit/s (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 1433,
    "minMs": 1426,
    "maxMs": 1436,
    "temposMs": "1435, 1431, 1434, 1434, 1436, 1432, 1426, 1431, 1433, 1432",
    "requisicoesTotais": 32,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479133,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 1438,
    "minMs": 1433,
    "maxMs": 1445,
    "temposMs": "1437, 1441, 1437, 1445, 1438, 1433, 1438, 1441, 1442, 1434",
    "requisicoesTotais": 35,
    "requisicoesJs": 3,
    "css": 1,
    "gzipJs": 464357,
    "bytesTransferidosJs": 465298,
    "protocolo": "h2"
  }
}
```

Chamado, rede limitada: 300 ms de latência, 1,6 Mbit/s (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 4211,
    "minMs": 4144,
    "maxMs": 4225,
    "temposMs": "4152, 4224, 4225, 4212, 4221, 4144, 4145, 4212, 4153, 4210",
    "requisicoesTotais": 32,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479133,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 4153,
    "minMs": 4144,
    "maxMs": 4159,
    "temposMs": "4145, 4146, 4159, 4153, 4155, 4144, 4153, 4155, 4159, 4144",
    "requisicoesTotais": 34,
    "requisicoesJs": 3,
    "css": 1,
    "gzipJs": 464357,
    "bytesTransferidosJs": 465298,
    "protocolo": "h2"
  }
}
```
