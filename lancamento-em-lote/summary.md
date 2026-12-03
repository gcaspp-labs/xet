# Jornada lancamento-em-lote: PASSOU

Commit `4b82c70f61cb40789edf8d12bd677971bc2a51f1`, início 2026-12-03T20:29:25.362Z, duração 10 s.

### Passos

1. ok: Preparar um setor com módulos, um órgão e um chamado encerrado sem de-para (1439 ms)
2. ok: Administrador abre Configurações › Sistema legado (550 ms): `01-tela-inicial.png`
3. ok: A data mostra a contagem e habilita o Subir lote (176 ms): `02-contagem.png`
4. ok: A confirmação diz quantos entram e o lote sobe (531 ms): `03-confirmacao.png`, `04-andamento-a-lancar.png`
5. ok: O robô pega a fila e o de-para faltando vira erro de cadastro (5186 ms): `05-erro-de-cadastro.png`
6. ok: Tentar de novo devolve o chamado para A lançar (252 ms): `06-depois-do-tentar-de-novo.png`
7. ok: Estado final no banco (139 ms)

### Estado final observado

Lançamento do chamado:

```json
{
  "status": "pending",
  "attempts": 0,
  "error_kind": null,
  "next_attempt_at": "2026-12-03T20:29:34.489739+00:00"
}
```

Contato do chamado:

```json
"Paulo Lançável"
```

Setor:

```json
"Setor 765362152"
```
