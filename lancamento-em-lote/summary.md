# Jornada lancamento-em-lote: PASSOU

Commit `aecc6f8714d6aa754881e1f2bbc1ac2fc35e27b1`, início 2026-12-11T13:31:24.204Z, duração 8 s.

### Passos

1. ok: Preparar um setor com módulos, um órgão e um chamado encerrado sem de-para (601 ms)
2. ok: Administrador abre Configurações › Sistema legado (434 ms): `01-tela-inicial.png`
3. ok: A data mostra a contagem e habilita o Subir lote (109 ms): `02-contagem.png`
4. ok: A confirmação diz quantos entram e o lote sobe (233 ms): `03-confirmacao.png`, `04-andamento-a-lancar.png`
5. ok: O robô pega a fila e o de-para faltando vira erro de cadastro (5531 ms): `05-erro-de-cadastro.png`
6. ok: Tentar de novo devolve o chamado para Na fila (165 ms): `06-depois-do-tentar-de-novo.png`
7. ok: Estado final no banco (72 ms)

### Estado final observado

Lançamento do chamado:

```json
{
  "status": "pending",
  "attempts": 0,
  "error_kind": null,
  "next_attempt_at": "2026-12-11T13:31:31.767177+00:00"
}
```

Contato do chamado:

```json
"Paulo Lançável"
```

Setor:

```json
"Setor 884205458"
```
