# Jornada carregamento-medicao-precisa: PASSOU

Commit `0fda3ca08fd0e37e50c49755fe9b203facbdd839`, início 2026-12-31T23:59:44.366Z, duração 319 s.

### Passos

1. ok: Preparar setor e chamado (319 ms)
2. ok: JavaScript do login: entrada + modulepreload e pedidos reais, gzip (1464 ms)
3. ok: Primeira abertura de /chamados/:id, cache frio, rede local, sem limite (34570 ms)
4. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 100 ms de latência, 10 Mbit/s (72168 ms)
5. ok: Primeira abertura de /chamados/:id, cache frio, rede limitada: 300 ms de latência, 1,6 Mbit/s (210834 ms)

### Estado final observado

Login:

```json
{
  "antes": {
    "arquivosNoHtml": 1,
    "gzipHtml": 478620,
    "jsPedidos": 1,
    "gzipPedidos": 478620,
    "bytesTransferidosJs": 479132,
    "requisicoesTotais": 11
  },
  "depois": {
    "arquivosNoHtml": 3,
    "gzipHtml": 185251,
    "jsPedidos": 3,
    "gzipPedidos": 185251,
    "bytesTransferidosJs": 185912,
    "requisicoesTotais": 13
  }
}
```

Chamado, rede local, sem limite (20 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 231,
    "minMs": 213,
    "maxMs": 262,
    "temposMs": "251, 228, 243, 231, 225, 229, 231, 228, 214, 225, 239, 236, 262, 231, 213, 226, 242, 244, 225, 237",
    "requisicoesTotais": 32,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478620,
    "bytesTransferidosJs": 479123,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 216,
    "minMs": 199,
    "maxMs": 240,
    "temposMs": "227, 199, 218, 201, 214, 225, 225, 217, 200, 206, 207, 215, 223, 221, 201, 216, 208, 212, 217, 240",
    "requisicoesTotais": 35,
    "requisicoesJs": 4,
    "css": 1,
    "gzipJs": 466651,
    "bytesTransferidosJs": 467622,
    "protocolo": "h2"
  }
}
```

Chamado, rede limitada: 100 ms de latência, 10 Mbit/s (20 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 976,
    "minMs": 958,
    "maxMs": 998,
    "temposMs": "996, 974, 989, 958, 963, 967, 998, 977, 977, 981, 958, 967, 966, 984, 984, 985, 964, 983, 970, 972",
    "requisicoesTotais": 32,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478620,
    "bytesTransferidosJs": 479132,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 974,
    "minMs": 950,
    "maxMs": 993,
    "temposMs": "983, 962, 965, 970, 986, 983, 987, 993, 974, 954, 962, 965, 976, 964, 977, 971, 950, 975, 979, 974",
    "requisicoesTotais": 36,
    "requisicoesJs": 4,
    "css": 1,
    "gzipJs": 466651,
    "bytesTransferidosJs": 467622,
    "protocolo": "h2"
  }
}
```

Chamado, rede limitada: 300 ms de latência, 1,6 Mbit/s (20 execuções alternadas):

```json
{
  "antes": {
    "medianaMs": 3916,
    "minMs": 3889,
    "maxMs": 3949,
    "temposMs": "3911, 3922, 3921, 3921, 3917, 3909, 3906, 3890, 3913, 3941, 3889, 3949, 3924, 3908, 3900, 3903, 3915, 3918, 3923, 3929",
    "requisicoesTotais": 33,
    "requisicoesJs": 1,
    "css": 1,
    "gzipJs": 478620,
    "bytesTransferidosJs": 479123,
    "protocolo": "h2"
  },
  "depois": {
    "medianaMs": 3964,
    "minMs": 3933,
    "maxMs": 3982,
    "temposMs": "3963, 3971, 3965, 3969, 3951, 3956, 3958, 3951, 3959, 3978, 3968, 3951, 3933, 3963, 3982, 3969, 3967, 3970, 3964, 3953",
    "requisicoesTotais": 36,
    "requisicoesJs": 4,
    "css": 1,
    "gzipJs": 466651,
    "bytesTransferidosJs": 467622,
    "protocolo": "h2"
  }
}
```
