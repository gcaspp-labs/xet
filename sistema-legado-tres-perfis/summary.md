# Jornada sistema-legado-tres-perfis: PASSOU

Commit `ef0e6629609ca9920a94f8ce196f59cdb9375721`, início 2026-12-10T01:45:13.754Z, duração 12 s.

### Passos

1. ok: Preparar um setor, um órgão e um chamado encerrado sem de-para (1881 ms)
2. ok: Administrador vê o automático e o filtro de qualquer usuário (544 ms): `01-admin-tela.png`
3. ok: O filtro por quem encerrou recorta a contagem e o lote (744 ms): `02-admin-filtro-contagem.png`
4. ok: O robô pega a fila e o de-para faltando vira erro (5129 ms): `03-admin-erro-com-manual.png`
5. ok: Supervisor vê o setor, o filtro e o Tentar de novo (1230 ms): `04-supervisor-erros.png`
6. ok: Atendente vê só os chamados dele e marca Lançado manualmente (1330 ms): `05-atendente-erro.png`, `06-janela-manual.png`, `07-depois-de-marcar.png`
7. ok: Estado final no banco (233 ms)

### Estado final observado

Lançamento do chamado:

```json
{
  "status": "manual",
  "legacy_number": "900002",
  "marked_by_id": 5,
  "marked_at": "2026-12-10T01:45:25.351805+00:00"
}
```

Atendente que encerrou:

```json
"Atendente1 113754964"
```

Setor:

```json
"Setor 113754964"
```
