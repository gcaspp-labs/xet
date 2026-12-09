# Jornada lancamento-em-lote: PASSOU

Commit `4dd84f644d74c0bf227dde616d0e7804f2c45b64`, início 2026-12-09T20:12:57.872Z, duração 9 s.

### Passos

1. ok: Preparar um setor com módulos, um órgão e um chamado encerrado sem de-para (1108 ms)
2. ok: Administrador abre Configurações › Sistema legado (466 ms): `01-tela-inicial.png`
3. ok: A data mostra a contagem e habilita o Subir lote (170 ms): `02-contagem.png`
4. ok: A confirmação diz quantos entram e o lote sobe (473 ms): `03-confirmacao.png`, `04-andamento-a-lancar.png`
5. ok: O robô pega a fila e o de-para faltando vira erro de cadastro (5181 ms): `05-erro-de-cadastro.png`
6. ok: Tentar de novo devolve o chamado para A lançar (203 ms): `06-depois-do-tentar-de-novo.png`
7. ok: Estado final no banco (140 ms)

### Estado final observado

Lançamento do chamado:

```json
{
  "status": "pending",
  "attempts": 0,
  "error_kind": null,
  "next_attempt_at": "2026-12-09T20:13:06.237829+00:00"
}
```

Contato do chamado:

```json
"Paulo Lançável"
```

Setor:

```json
"Setor 177873545"
```
