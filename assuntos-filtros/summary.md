# Jornada assuntos-filtros: PASSOU

Commit `f04afeb8ca6e845a94ae3299d2c58afbcd2a7d99`, início 2026-12-14T23:37:16.077Z, duração 6 s.

### Passos

1. ok: Preparar setor, módulos e assuntos (475 ms)
2. ok: A lista abre com 10 por página e a escolha de tamanho vai ao endereço (991 ms): `01-lista-10-por-pagina.png`, `02-lista-20-por-pagina.png`
3. ok: Filtrar por Módulo pelo cabeçalho, com ativos, desativado e Sem módulo (525 ms): `03-filtro-modulo.png`
4. ok: Filtrar por Assunto e somar com a busca de solução (445 ms): `04-filtro-assunto-com-busca.png`
5. ok: Limpar filtros e filtrar Sem módulo (634 ms): `05-sem-modulo-vazio.png`
6. ok: No celular, o botão Filtros abre os mesmos filtros e a ordenação (1068 ms): `06-celular-filtros.png`
7. ok: Estado final no banco (257 ms)

### Estado final observado

Assuntos do setor:

```json
[
  {
    "name": "Admissão",
    "module": "Folha",
    "solutions": 1
  },
  {
    "name": "Contracheque",
    "module": "Folha",
    "solutions": 2
  },
  {
    "name": "Férias",
    "module": "Patrimônio",
    "solutions": 2
  },
  {
    "name": "Lista 01",
    "module": "Folha",
    "solutions": 0
  },
  {
    "name": "Lista 02",
    "module": "Folha",
    "solutions": 0
  },
  {
    "name": "Lista 03",
    "module": "Folha",
    "solutions": 0
  },
  {
    "name": "Lista 04",
    "module": "Folha",
    "solutions": 0
  },
  {
    "name": "Lista 05",
    "module": "Folha",
    "solutions": 0
  },
  {
    "name": "Lista 06",
    "module": "Folha",
    "solutions": 0
  },
  {
    "name": "Lista 07",
    "module": "Folha",
    "solutions": 0
  },
  {
    "name": "Lista 08",
    "module": "Folha",
    "solutions": 0
  }
]
```

Módulos do setor:

```json
[
  {
    "name": "Antiga",
    "active": false
  },
  {
    "name": "Folha",
    "active": true
  },
  {
    "name": "Patrimônio",
    "active": true
  }
]
```
