# Jornada hipotese-semhelper: experimento em cópia descartável (não é o código do PR); retry recupera no WebKit

Commit `bf8a9a5baaec7531ff2e6a160acc8da7d165b3bd`, início 2026-12-31T19:48:09.282Z, duração 11 s.

### Passos

1. ok: Preparar setor e chamado (330 ms)
2. ok: webkit: arquivo ausente no servidor (404 real, sem interceptação); volta ao normal; Tentar novamente 3 vezes; depois recarregar (2604 ms)
3. ok: webkit: sem conexão; volta ao normal; Tentar novamente 3 vezes; depois recarregar (2555 ms)
4. ok: webkit-iphone13: arquivo ausente no servidor (404 real, sem interceptação); volta ao normal; Tentar novamente 3 vezes; depois recarregar (2509 ms)
5. ok: webkit-iphone13: sem conexão; volta ao normal; Tentar novamente 3 vezes; depois recarregar (2516 ms)

### Estado final observado

webkit, arquivo ausente no servidor (404 real, sem interceptação):

```json
{
  "retryRecuperou": true,
  "tentativas": 1,
  "pedidosComRespostaNosRetries": [
    200
  ]
}
```

webkit, sem conexão:

```json
{
  "retryRecuperou": true,
  "tentativas": 1,
  "pedidosComRespostaNosRetries": [
    200
  ]
}
```

webkit-iphone13, arquivo ausente no servidor (404 real, sem interceptação):

```json
{
  "retryRecuperou": true,
  "tentativas": 1,
  "pedidosComRespostaNosRetries": [
    200
  ]
}
```

webkit-iphone13, sem conexão:

```json
{
  "retryRecuperou": true,
  "tentativas": 1,
  "pedidosComRespostaNosRetries": [
    200
  ]
}
```
