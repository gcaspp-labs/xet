# Jornada lancamento-em-lote: PASSOU

Commit `aa2026e9455a3948ced3eaa1c0c77c242c802d9d`, início 2026-12-09T23:52:59.879Z, duração 57 s.

### Passos

1. ok: Preparar um setor com módulos, um órgão e um chamado encerrado sem de-para (1170 ms)
2. ok: Administrador abre Configurações › Sistema legado (503 ms): `01-tela-inicial.png`
3. ok: A data mostra a contagem e habilita o Subir lote (191 ms): `02-contagem.png`
4. ok: A confirmação diz quantos entram e o lote sobe (399 ms): `03-confirmacao.png`, `04-andamento-a-lancar.png`
5. ok: O robô pega a fila e o de-para faltando vira erro de cadastro (5244 ms): `05-erro-de-cadastro.png`
6. ok: Tentar de novo devolve o chamado para A lançar (231 ms): `06-depois-do-tentar-de-novo.png`
7. ok: Estado final no banco (143 ms)

### Estado final observado

Lançamento do chamado:

```json
{
  "status": "pending",
  "attempts": 0,
  "error_kind": null,
  "next_attempt_at": "2026-12-09T23:53:56.200683+00:00"
}
```

Contato do chamado:

```json
"Paulo Lançável"
```

Setor:

```json
"Setor 379880451"
```
