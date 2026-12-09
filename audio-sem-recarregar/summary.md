# Jornada audio-sem-recarregar: PASSOU

Commit `f7540ef74287c22b7873061e2a9911651a024d51`, início 2026-12-09T16:50:27.340Z, duração 6 s.

### Passos

1. ok: Preparar setor conectado, atendente e um chamado na fila (493 ms)
2. ok: Entrar pela tela de login (535 ms)
3. ok: Abrir o chamado e assumir (595 ms)
4. ok: Gravar e enviar o áudio pelo compositor (2397 ms): `01-audio-enviando.png`
5. ok: A confirmação não troca a fonte nem baixa o áudio de novo (1774 ms): `02-audio-enviado.png`
6. ok: Estado final no banco (151 ms)

### Estado final observado

Mensagem de áudio gravada no chamado:

```json
{
  "type": "audio",
  "body": null,
  "media_id": 3,
  "mime_type": "audio/ogg; codecs=opus"
}
```

Requisições do player a /api/media:

```json
[]
```
