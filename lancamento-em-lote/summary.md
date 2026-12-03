# Jornada lancamento-em-lote: PASSOU

Commit `f33772403ff71703e2e981b4bb691ef4240997fc`, início 2026-12-03T17:06:10.022Z, duração 10 s.

### Passos

1. ok: Preparar um setor com módulos, um órgão e um chamado encerrado sem de-para (1988 ms)
2. ok: Administrador abre Configurações › Sistema legado (544 ms): `01-tela-inicial.png`
3. ok: A data mostra a contagem e habilita o Subir lote (180 ms): `02-contagem.png`
4. ok: A confirmação diz quantos entram e o lote sobe (504 ms): `03-confirmacao.png`, `04-andamento-a-lancar.png`
5. ok: O robô pega a fila e o de-para faltando vira erro de cadastro (5175 ms): `05-erro-de-cadastro.png`
6. ok: Tentar de novo devolve o chamado para A lançar (232 ms): `06-depois-do-tentar-de-novo.png`
7. ok: Estado final no banco (234 ms)

### Estado final observado

Lançamento do chamado:

```json
{
  "status": "pending",
  "attempts": 0,
  "error_kind": null,
  "next_attempt_at": "2026-12-03T17:06:19.715405+00:00"
}
```

Contato do chamado:

```json
"Paulo Lançável"
```

Setor:

```json
"Setor 570023709"
```
