# Jornada lancamento-em-lote: PASSOU

Commit `bf4781e7430757b2a82346515c337b151cc1e43d`, início 2026-12-10T10:05:18.899Z, duração 34 s.

### Passos

1. ok: Preparar um setor com módulos, um órgão e um chamado encerrado sem de-para (1638 ms)
2. ok: Administrador abre Configurações › Sistema legado (485 ms): `01-tela-inicial.png`
3. ok: A data mostra a contagem e habilita o Subir lote (230 ms): `02-contagem.png`
4. ok: A confirmação diz quantos entram e o lote sobe (484 ms): `03-confirmacao.png`, `04-andamento-a-lancar.png`
5. ok: O robô pega a fila e o de-para faltando vira erro de cadastro (5147 ms): `05-erro-de-cadastro.png`
6. ok: Tentar de novo devolve o chamado para Na fila (221 ms): `06-depois-do-tentar-de-novo.png`
7. ok: Estado final no banco (251 ms)

### Estado final observado

Lançamento do chamado:

```json
{
  "status": "pending",
  "attempts": 0,
  "error_kind": null,
  "next_attempt_at": "2026-12-10T10:05:52.438042+00:00"
}
```

Contato do chamado:

```json
"Paulo Lançável"
```

Setor:

```json
"Setor 118900738"
```
