# Jornada carregamento-medicao-precisa: PASSOU

Commit `e957c48e2834b062c8c3e0ebfa997c845b6a3bb6`, início 2026-12-31T22:18:16.812Z, duração 328 s.

### Passos

1. ok: Preparar setor e chamado (322 ms)
2. ok: JavaScript do login: entrada + modulepreload e pedidos reais, gzip (1487 ms)
3. ok: Primeira abertura de /chamados/:id, cache frio, rede local, sem limite (35280 ms)
4. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 100 ms de latência, 10 Mbit/s (74388 ms)
5. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 300 ms de latência, 1,6 Mbit/s (216896 ms)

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
    "gzipHtml": 185058,
    "jsPedidos": 3,
    "gzipPedidos": 185058,
    "bytesTransferidosJs": 185728,
    "requisicoesTotais": 13
  }
}
```

Chamado, rede local, sem limite (20 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 234,
    "minMs": 215,
    "maxMs": 263,
    "temposMs": "255, 220, 231, 215, 216, 242, 238, 235, 263, 254, 216, 257, 235, 232, 223, 231, 230, 263, 247, 228",
    "requisicoesTotais": 34,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479133,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 235,
    "minMs": 211,
    "maxMs": 259,
    "temposMs": "238, 240, 224, 235, 242, 253, 239, 235, 211, 254, 227, 223, 237, 235, 235, 259, 216, 220, 225, 251",
    "requisicoesTotais": 36,
    "requisicoesJs": 4,
    "css": 1,
    "gzipJs": 466588,
    "bytesTransferidosJs": 467568,
    "protocolo": "h2"
  }
}
```

Chamado, rede limitada: 100 ms de latência, 10 Mbit/s (20 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 981,
    "minMs": 955,
    "maxMs": 997,
    "temposMs": "985, 988, 976, 989, 989, 957, 955, 956, 981, 968, 981, 988, 973, 978, 957, 997, 981, 984, 989, 991",
    "requisicoesTotais": 33,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479165,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 1084,
    "minMs": 1055,
    "maxMs": 1101,
    "temposMs": "1055, 1090, 1089, 1101, 1085, 1059, 1066, 1081, 1101, 1065, 1090, 1077, 1086, 1065, 1082, 1098, 1089, 1087, 1079, 1076",
    "requisicoesTotais": 36,
    "requisicoesJs": 4,
    "css": 1,
    "gzipJs": 466588,
    "bytesTransferidosJs": 467591,
    "protocolo": "h2"
  }
}
```

Chamado, rede limitada: 300 ms de latência, 1,6 Mbit/s (20 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 3916,
    "minMs": 3896,
    "maxMs": 3947,
    "temposMs": "3920, 3911, 3898, 3920, 3923, 3928, 3906, 3916, 3896, 3908, 3919, 3920, 3916, 3947, 3913, 3918, 3910, 3907, 3909, 3926",
    "requisicoesTotais": 33,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478621,
    "bytesTransferidosJs": 479133,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 4283,
    "minMs": 4262,
    "maxMs": 4307,
    "temposMs": "4284, 4307, 4265, 4273, 4285, 4287, 4280, 4284, 4279, 4262, 4284, 4273, 4295, 4278, 4278, 4284, 4279, 4281, 4288, 4286",
    "requisicoesTotais": 36,
    "requisicoesJs": 4,
    "css": 1,
    "gzipJs": 466588,
    "bytesTransferidosJs": 467591,
    "protocolo": "h2"
  }
}
```
