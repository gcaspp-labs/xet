# Jornada status-no-legado-na-listagem: PASSOU

Commit `214645e3f3b6c4b9085bdfc2d91a77d1dcf2c8a2`, início 2026-12-09T03:50:53.172Z, duração 3 s.

### Passos

1. ok: Preparar setor com de-para, órgão e seis atendimentos encerrados (1289 ms)
2. ok: Colocar quatro na fila e o robô lançar, errar e reservar um (102 ms)
3. ok: Administrador recebe os seis estados na listagem (43 ms)
4. ok: Atendente recebe a mesma listagem sem bloco do legado (34 ms)
5. ok: Atendente abre Atendimentos: a lista continua como hoje (275 ms): `01-lista-de-atendimentos.png`
6. ok: Estado final no banco (128 ms)

### Estado final observado

legacyLaunch por protocolo, como administrador:

```json
"[{\"protocol\":\"2026-000012\",\"state\":\"notApplicable\"},{\"protocol\":\"2026-000011\",\"state\":\"failed\"},{\"protocol\":\"2026-000010\",\"state\":\"launched\"},{\"protocol\":\"2026-000009\",\"state\":\"sending\"},{\"protocol\":\"2026-000008\",\"state\":\"queued\"},{\"protocol\":\"2026-000007\",\"state\":\"notSent\"}]"
```

legacyLaunch como atendente:

```json
"[null,null,null,null,null,null]"
```

Lançamentos no banco:

```json
"[{\"protocol\":\"2026-000008\",\"status\":\"pending\"},{\"protocol\":\"2026-000009\",\"status\":\"pending\"},{\"protocol\":\"2026-000010\",\"status\":\"launched\"},{\"protocol\":\"2026-000011\",\"status\":\"failed\"}]"
```
