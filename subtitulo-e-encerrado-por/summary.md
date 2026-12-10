# Jornada subtitulo-e-encerrado-por: PASSOU

Commit `bf4781e7430757b2a82346515c337b151cc1e43d`, início 2026-12-10T10:06:32.635Z, duração 6 s.

### Passos

1. ok: Preparar um setor com um chamado encerrado pelo atendente (1654 ms)
2. ok: Administrador vê o alcance de todos e quem encerrou na linha de erro (950 ms): `01-admin-todos-com-encerrado-por.png`, `02-admin-filtro-atendente.png`
3. ok: Supervisor vê o setor, e o filtro diz quem encerrou (799 ms): `03-supervisor-setor.png`, `04-supervisor-filtro-atendente.png`
4. ok: Atendente vê só os chamados que ele encerrou (421 ms): `05-atendente.png`
5. ok: Estado final no banco (468 ms)

### Estado final observado

Lançamento do chamado:

```json
{
  "status": "failed",
  "error_kind": "mapping_missing"
}
```

Quem encerrou:

```json
"Atendente1 192636227"
```

Setor:

```json
"Setor 192636227"
```
