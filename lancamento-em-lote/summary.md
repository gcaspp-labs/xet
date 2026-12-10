# Jornada lancamento-em-lote: PASSOU

Commit `ef0e6629609ca9920a94f8ce196f59cdb9375721`, início 2026-12-10T01:45:04.229Z, duração 9 s.

### Passos

1. ok: Preparar um setor com módulos, um órgão e um chamado encerrado sem de-para (1537 ms)
2. ok: Administrador abre Configurações › Sistema legado (442 ms): `01-tela-inicial.png`
3. ok: A data mostra a contagem e habilita o Subir lote (157 ms): `02-contagem.png`
4. ok: A confirmação diz quantos entram e o lote sobe (466 ms): `03-confirmacao.png`, `04-andamento-a-lancar.png`
5. ok: O robô pega a fila e o de-para faltando vira erro de cadastro (5221 ms): `05-erro-de-cadastro.png`
6. ok: Tentar de novo devolve o chamado para Na fila (224 ms): `06-depois-do-tentar-de-novo.png`
7. ok: Estado final no banco (247 ms)

### Estado final observado

Lançamento do chamado:

```json
{
  "status": "pending",
  "attempts": 0,
  "error_kind": null,
  "next_attempt_at": "2026-12-10T01:45:12.960735+00:00"
}
```

Contato do chamado:

```json
"Paulo Lançável"
```

Setor:

```json
"Setor 104230817"
```
