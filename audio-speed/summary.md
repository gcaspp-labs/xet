# Jornada audio-speed: PASSOU

Commit `cf6401023e73c65ad4c8f22577e821a2e001955a`, início 2026-12-16T12:58:54.204Z, duração 6 s.

### Passos

1. ok: Preparar setor conectado com um atendente e dois áudios válidos e um indisponível (682 ms)
2. ok: Atendente assume e vê o player com a pílula 1× (480 ms): `01-player-1x.png`
3. ok: A pílula cicla 1×, 1,5×, 2× e vale para todos os áudios (771 ms): `02-velocidade-1-5.png`, `03-velocidade-2.png`
4. ok: A troca durante a reprodução não pausa nem volta a posição (1112 ms): `04-troca-durante-reproducao.png`
5. ok: Recarregar mantém 2× e no celular o player cabe (782 ms): `05-celular-apos-recarregar.png`
6. ok: Estado final no banco (137 ms)

### Estado final observado

Mensagens recebidas de Maria:

```json
[
  {
    "type": "audio",
    "total": 3
  }
]
```
