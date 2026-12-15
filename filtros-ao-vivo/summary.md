# Jornada filtros-ao-vivo: PASSOU

Commit `1fa9f07d5816769eceb196f7aef7af9e1efea487`, início 2026-12-15T23:30:01.951Z, duração 10 s.

### Passos

1. ok: Preparar dois setores, órgãos e chamados na fila, em atendimento e pendentes (3598 ms)
2. ok: Administrador vê as três abas com todos os setores e o setor em cada linha (789 ms): `01-abas-sem-filtro.png`
3. ok: Filtro Setor (administrador) recorta as três abas e tira o setor das linhas (743 ms): `02-setor-filtrado.png`
4. ok: Responsável filtra só Em atendimento; Fila e Pendentes não mudam (684 ms): `03-responsavel-filtrado.png`
5. ok: Órgão filtra Fila e Em atendimento, e Pendentes continua igual (1076 ms): `04-orgao-filtrado.png`
6. ok: Mudar Setor, Responsável ou Órgão limpa as páginas das abas, inclusive recolhido (1163 ms): `05-paginas-limpar.png`
7. ok: Estado final no banco (331 ms)

### Estado final observado

Chamados por setor e situação (banco):

```json
"[{\"sector_id\":7,\"status\":\"queued\",\"n\":1},{\"sector_id\":7,\"status\":\"in_progress\",\"n\":2},{\"sector_id\":7,\"status\":\"pending\",\"n\":1},{\"sector_id\":8,\"status\":\"queued\",\"n\":1},{\"sector_id\":8,\"status\":\"in_progress\",\"n\":1},{\"sector_id\":8,\"status\":\"pending\",\"n\":1}]"
```
