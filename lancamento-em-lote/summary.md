# Jornada lancamento-em-lote: PASSOU

Commit `b6166c3523e9cc3931abb69692d84c618028a2c4`, início 2026-12-09T19:47:48.892Z, duração 10 s.

### Passos

1. ok: Preparar um setor com módulos, um órgão e um chamado encerrado sem de-para (1909 ms)
2. ok: Administrador abre Configurações › Sistema legado (530 ms): `01-tela-inicial.png`
3. ok: A data mostra a contagem e habilita o Subir lote (165 ms): `02-contagem.png`
4. ok: A confirmação diz quantos entram e o lote sobe (462 ms): `03-confirmacao.png`, `04-andamento-a-lancar.png`
5. ok: O robô pega a fila e o de-para faltando vira erro de cadastro (5129 ms): `05-erro-de-cadastro.png`
6. ok: Tentar de novo devolve o chamado para A lançar (188 ms): `06-depois-do-tentar-de-novo.png`
7. ok: Estado final no banco (224 ms)

### Estado final observado

Lançamento do chamado:

```json
{
  "status": "pending",
  "attempts": 0,
  "error_kind": null,
  "next_attempt_at": "2026-12-09T19:47:58.198677+00:00"
}
```

Contato do chamado:

```json
"Paulo Lançável"
```

Setor:

```json
"Setor 668891472"
```
