# Jornada orgaos-filtros: PASSOU

Commit `945c3c62c4d19124a179ac63044e79728b41ccb0`, início 2026-12-14T19:20:04.883Z, duração 7 s.

### Passos

1. ok: Preparar setor, municípios e órgãos (789 ms)
2. ok: Abrir Órgãos em 10 por página e filtrar Órgão pelo cabeçalho (912 ms): `01-filtro-orgao.png`
3. ok: Filtrar CNPJ por trecho formatado e encontrar só o órgão com CNPJ (399 ms)
4. ok: Filtrar Município por vários valores e somar com Órgão e busca (1115 ms): `02-filtros-combinados.png`
5. ok: Tamanho de página, ordem e filtros sobrevivem ao recarregar (1252 ms)
6. ok: No celular, o botão Filtros traz a contagem e abre filtros e ordenação (1342 ms): `03-painel-filtros-celular.png`, `04-celular-filtrado.png`
7. ok: Estado final no banco (262 ms)

### Estado final observado

Órgãos preparados nesta execução:

```json
[
  {
    "name": "Conselho 004884431",
    "cnpj": null,
    "municipality": "Salto"
  },
  {
    "name": "Câmara 004884431",
    "cnpj": "04885243000105",
    "municipality": "Itu"
  },
  {
    "name": "Escola 004884431",
    "cnpj": null,
    "municipality": "Salto"
  },
  {
    "name": "Fundo 004884431",
    "cnpj": null,
    "municipality": "Peruíbe"
  },
  {
    "name": "Prefeitura 004884431",
    "cnpj": "04886198000103",
    "municipality": "Itu"
  }
]
```

Total de órgãos com o identificador da jornada:

```json
[
  {
    "total": 5
  }
]
```
