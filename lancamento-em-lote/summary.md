# Jornada lancamento-em-lote: PASSOU

Commit `8897ba1ff5da7a4010e678b02eb52cbdcb60fbdd`, início 2026-12-15T00:12:52.508Z, duração 9 s.

### Passos

1. ok: Preparar um setor com módulos, um órgão e um chamado encerrado sem de-para (1053 ms)
2. ok: Administrador abre Configurações › Sistema legado (528 ms): `01-tela-inicial.png`
3. ok: A data mostra a contagem e habilita o Subir lote (179 ms): `02-contagem.png`
4. ok: A confirmação diz quantos entram e o lote sobe (453 ms): `03-confirmacao.png`, `04-andamento-a-lancar.png`
5. ok: O robô pega a fila e o de-para faltando vira erro de cadastro (5164 ms): `05-erro-de-cadastro.png`
6. ok: Tentar de novo devolve o chamado para Na fila (199 ms): `06-depois-do-tentar-de-novo.png`
7. ok: Estado final no banco (145 ms)

### Estado final observado

Lançamento do chamado:

```json
{
  "status": "pending",
  "attempts": 0,
  "error_kind": null,
  "next_attempt_at": "2026-12-15T00:13:00.813274+00:00"
}
```

Contato do chamado:

```json
"Paulo Lançável"
```

Setor:

```json
"Setor 572509747"
```
