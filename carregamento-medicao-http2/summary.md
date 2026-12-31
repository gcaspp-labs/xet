# Jornada carregamento-medicao-http2: PASSOU

Commit `eaf0b180fa43dbb27dd7c48871e4259d61ae3f52`, início 2026-12-31T20:35:04.522Z, duração 159 s.

### Passos

1. ok: Preparar setor e chamado (318 ms)
2. ok: JavaScript do login: entrada + modulepreload e pedidos reais, gzip (1447 ms)
3. ok: Primeira abertura de /chamados/:id, cache frio, rede local, sem limite (16847 ms)
4. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 100 ms de latência, 10 Mbit/s (35586 ms)
5. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 300 ms de latência, 1,6 Mbit/s (104646 ms)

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
    "medianaMs": 250,
    "minMs": 241,
    "maxMs": 274,
    "temposMs": "263, 274, 246, 241, 249, 249, 263, 245, 251, 251",
    "requisicoesTotais": 32,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479133,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 293,
    "minMs": 278,
    "maxMs": 305,
    "temposMs": "293, 294, 293, 301, 292, 293, 278, 285, 305, 291",
    "requisicoesTotais": 39,
    "requisicoesJs": 3,
    "css": 1,
    "gzipJs": 464358,
    "bytesTransferidosJs": 465299,
    "protocolo": "h2"
  }
}
```

Chamado, rede limitada: 100 ms de latência, 10 Mbit/s (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 1429,
    "minMs": 1424,
    "maxMs": 1439,
    "temposMs": "1434, 1433, 1433, 1430, 1439, 1425, 1426, 1424, 1428, 1427",
    "requisicoesTotais": 33,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479174,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 1437,
    "minMs": 1430,
    "maxMs": 1441,
    "temposMs": "1440, 1436, 1433, 1434, 1431, 1441, 1437, 1430, 1439, 1440",
    "requisicoesTotais": 35,
    "requisicoesJs": 3,
    "css": 1,
    "gzipJs": 464358,
    "bytesTransferidosJs": 465299,
    "protocolo": "h2"
  }
}
```

Chamado, rede limitada: 300 ms de latência, 1,6 Mbit/s (10 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 4150,
    "minMs": 4140,
    "maxMs": 4214,
    "temposMs": "4155, 4212, 4152, 4140, 4214, 4144, 4144, 4200, 4148, 4143",
    "requisicoesTotais": 33,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479133,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 4147,
    "minMs": 4142,
    "maxMs": 4162,
    "temposMs": "4159, 4145, 4142, 4152, 4147, 4143, 4145, 4162, 4161, 4146",
    "requisicoesTotais": 35,
    "requisicoesJs": 3,
    "css": 1,
    "gzipJs": 464358,
    "bytesTransferidosJs": 465299,
    "protocolo": "h2"
  }
}
```
