# Jornada lancamento-em-lote: PASSOU

Commit `8647c3b3ce0b99441e98c72c9f29561295702432`, início 2026-12-05T17:04:12.051Z, duração 7 s.

### Passos

1. ok: Preparar um setor com módulos, um órgão e um chamado encerrado sem de-para (540 ms)
2. ok: Administrador abre Configurações › Sistema legado (344 ms): `01-tela-inicial.png`
3. ok: A data mostra a contagem e habilita o Subir lote (101 ms): `02-contagem.png`
4. ok: A confirmação diz quantos entram e o lote sobe (296 ms): `03-confirmacao.png`, `04-andamento-a-lancar.png`
5. ok: O robô pega a fila e o de-para faltando vira erro de cadastro (5065 ms): `05-erro-de-cadastro.png`
6. ok: Tentar de novo devolve o chamado para A lançar (211 ms): `06-depois-do-tentar-de-novo.png`
7. ok: Estado final no banco (72 ms)

### Estado final observado

Lançamento do chamado:

```json
{
  "status": "pending",
  "attempts": 0,
  "error_kind": null,
  "next_attempt_at": "2026-12-05T17:04:18.982149+00:00"
}
```

Contato do chamado:

```json
"Paulo Lançável"
```

Setor:

```json
"Setor 252052642"
```
