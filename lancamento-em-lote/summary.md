# Jornada lancamento-em-lote: PASSOU

Commit `d7cdd7d823d2b8410da1e6b7ec365b78824ef391`, início 2026-12-17T23:19:13.222Z, duração 9 s.

### Passos

1. ok: Preparar um setor com módulos, um órgão e um chamado encerrado sem de-para (974 ms)
2. ok: Administrador abre Configurações › Sistema legado (521 ms): `01-tela-inicial.png`
3. ok: A data mostra a contagem e habilita o Subir lote (221 ms): `02-contagem.png`
4. ok: A confirmação diz quantos entram e o lote sobe (445 ms): `03-confirmacao.png`, `04-andamento-a-lancar.png`
5. ok: O robô pega a fila e o de-para faltando vira erro de cadastro (5205 ms): `05-erro-de-cadastro.png`
6. ok: Tentar de novo devolve o chamado para Na fila (158 ms): `06-depois-do-tentar-de-novo.png`
7. ok: Estado final no banco (113 ms)

### Estado final observado

Lançamento do chamado:

```json
{
  "status": "pending",
  "attempts": 0,
  "error_kind": null,
  "next_attempt_at": "2026-12-17T23:19:21.47911+00:00"
}
```

Contato do chamado:

```json
"Paulo Lançável"
```

Setor:

```json
"Setor 553222673"
```
