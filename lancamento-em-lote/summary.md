# Jornada lancamento-em-lote: PASSOU

Commit `7106d3d0a37e366cd026763ec7996ec6cfaa6a83`, início 2026-12-10T13:24:41.975Z, duração 9 s.

### Passos

1. ok: Preparar um setor com módulos, um órgão e um chamado encerrado sem de-para (1090 ms)
2. ok: Administrador abre Configurações › Sistema legado (489 ms): `01-tela-inicial.png`
3. ok: A data mostra a contagem e habilita o Subir lote (190 ms): `02-contagem.png`
4. ok: A confirmação diz quantos entram e o lote sobe (484 ms): `03-confirmacao.png`, `04-andamento-a-lancar.png`
5. ok: O robô pega a fila e o de-para faltando vira erro de cadastro (5168 ms): `05-erro-de-cadastro.png`
6. ok: Tentar de novo devolve o chamado para Na fila (195 ms): `06-depois-do-tentar-de-novo.png`
7. ok: Estado final no banco (126 ms)

### Estado final observado

Lançamento do chamado:

```json
{
  "status": "pending",
  "attempts": 0,
  "error_kind": null,
  "next_attempt_at": "2026-12-10T13:24:50.307013+00:00"
}
```

Contato do chamado:

```json
"Paulo Lançável"
```

Setor:

```json
"Setor 081976141"
```
