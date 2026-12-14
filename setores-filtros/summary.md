# Jornada setores-filtros: PASSOU

Commit `a1f4c1da34726d483ceee0d4bc0a591477ebbe1c`, início 2026-12-14T22:13:55.875Z, duração 6 s.

### Passos

1. ok: Preparar setores com e-mail, legado e conexão (68 ms)
2. ok: A lista abre sem filtro, com o legado embaixo do nome (317 ms): `01-setores-sem-filtro.png`
3. ok: Filtra por Setor sem diferenciar acentos nem maiúsculas (488 ms): `02-filtro-setor.png`
4. ok: Combina filtros e remove só um pela etiqueta (1003 ms): `03-filtros-combinados.png`
5. ok: Filtra Número pelos dígitos do telefone (453 ms): `04-filtro-numero.png`
6. ok: Conexão filtra pelos estados da tela, valendo OU na lista (922 ms): `05-filtro-conexao.png`
7. ok: Limpar filtros e ordenar pela coluna (572 ms): `06-ordenado-decrescente.png`
8. ok: No celular, Filtros abre o painel com filtro e ordenação (895 ms): `07-celular-painel-filtros.png`
9. ok: Estado final no banco (176 ms)

### Estado final observado

Setores da jornada no banco:

```json
[
  {
    "name": "Setor 6436113 Contabilidade",
    "email": "contato.6436113@verifica.test",
    "legacy_sector": null,
    "connection_status": "disconnected"
  },
  {
    "name": "Setor 6436113 Fazenda",
    "email": "fazenda.6436113@verifica.test",
    "legacy_sector": null,
    "connection_status": "disconnected"
  },
  {
    "name": "Setor 6436113 Águias",
    "email": "financeiro.6436113@verifica.test",
    "legacy_sector": "LEG-AG",
    "connection_status": "connected"
  }
]
```
