# Jornada carregamento-firefox: PASSOU

Commit `6e6c522453361133924465918d65c97f9c60eb57`, início 2026-12-31T18:39:08.300Z, duração 4 s.

### Passos

1. ok: Preparar setor e chamado (354 ms)
2. ok: Firefox: falha única da página Contatos e Tentar novamente (1836 ms): `01-firefox-retry-contatos.png`
3. ok: Firefox: falha única da página Chamados e Tentar novamente (1290 ms): `02-firefox-retry-chamados.png`

### Estado final observado

Firefox página Contatos:

```json
{
  "retryRecuperou": true,
  "pedidosDoChunk": 2,
  "recargas": 0
}
```

Firefox página Chamados:

```json
{
  "retryRecuperou": true,
  "pedidosDoChunk": 2,
  "recargas": 0
}
```
