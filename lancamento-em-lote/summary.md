# Jornada lancamento-em-lote: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:33:38.943Z, duração 9 s.

### Passos

1. ok: Preparar um setor com módulos, um órgão e um chamado encerrado sem de-para (1545 ms)
2. ok: Administrador abre Configurações › Sistema legado (599 ms): `01-tela-inicial.png`
3. ok: A data mostra a contagem e habilita o Subir lote (198 ms): `02-contagem.png`
4. ok: A confirmação diz quantos entram e o lote sobe (431 ms): `03-confirmacao.png`, `04-andamento-a-lancar.png`
5. ok: O robô pega a fila e o de-para faltando vira erro de cadastro (5288 ms): `05-erro-de-cadastro.png`
6. ok: Tentar de novo devolve o chamado para Na fila (304 ms): `06-depois-do-tentar-de-novo.png`
7. ok: Estado final no banco (215 ms)

### Estado final observado

Lançamento do chamado:

```json
{
  "status": "pending",
  "attempts": 0,
  "error_kind": null,
  "next_attempt_at": "2026-12-10T15:33:47.844615+00:00"
}
```

Contato do chamado:

```json
"Paulo Lançável"
```

Setor:

```json
"Setor 818944826"
```
