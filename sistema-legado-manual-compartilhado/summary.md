# Jornada sistema-legado-manual-compartilhado: PASSOU

Commit `bad2f2c5e1b31406c506703f4f98eaca8a5c9d59`, início 2026-12-10T09:08:32.871Z, duração 10 s.

### Passos

1. ok: Preparar um setor, um órgão e um chamado encerrado sem de-para (1133 ms)
2. ok: Administrador põe o chamado na fila e o robô devolve erro (5897 ms): `01-01-admin-erro-com-manual.png`
3. ok: Atendente marca Lançado manualmente pela janela compartilhada (2052 ms): `02-02-janela-compartilhada.png`, `03-03-recusa-no-aviso-da-pagina.png`, `04-04-depois-de-marcar.png`
4. ok: Estado final no banco (127 ms)

### Estado final observado

Lançamento do chamado:

```json
{
  "status": "manual",
  "legacy_number": "900002",
  "marked_by_id": 5,
  "marked_at": "2026-12-10T09:08:42.662323+00:00"
}
```

Atendente que encerrou:

```json
"Atendente1 712872015"
```
