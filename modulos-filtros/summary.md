# Jornada modulos-filtros: PASSOU

Commit `ebc3078261bea6ae33dbb0833150f4739565f0b2`, início 2026-12-14T22:31:24.457Z, duração 10 s.

### Passos

1. ok: Preparar um setor com três módulos, dois inativos, e o de-para do ativo (443 ms)
2. ok: Módulos abrem sem filtro, em ordem de nome, com a linha No legado visível para o administrador (1113 ms): `01-modulos-sem-filtro.png`
3. ok: Módulo filtra por trecho sem diferenciar maiúsculas nem acentos, com funil e etiqueta (550 ms): `02-filtro-modulo-sem-acento.png`
4. ok: Situação soma com Módulo; sem linha, o cabeçalho fica e aparece "Nenhum módulo encontrado." (888 ms): `03-filtros-combinados-vazio.png`
5. ok: Situação marca Ativo e Inativo, o menu limpa o filtro e "Limpar filtros" volta a lista inteira (1319 ms)
6. ok: Ordenar por Módulo e Situação acontece na lista carregada, sem chamada nova à API (1185 ms): `04-ordenado-situacao-decrescente.png`
7. ok: No celular, o botão Filtros com contagem abre os mesmos filtros e a ordenação (2916 ms): `05-celular-painel-filtros.png`, `06-celular-limpo.png`
8. ok: Estado final: os módulos do setor continuam os mesmos no banco e na API (150 ms)

### Estado final observado

requisicoes_get_modulos_durante_interacoes:

```json
0
```

modules:

```json
[
  {
    "id": 1,
    "name": "Módulo 484458518 Contabilidade",
    "active": true
  },
  {
    "id": 2,
    "name": "Módulo 484458518 Folha de pagamento",
    "active": false
  },
  {
    "id": 3,
    "name": "Módulo 484458518 Tributos",
    "active": false
  }
]
```

api_modules:

```json
[
  {
    "name": "Módulo 484458518 Contabilidade",
    "active": true
  },
  {
    "name": "Módulo 484458518 Folha de pagamento",
    "active": false
  },
  {
    "name": "Módulo 484458518 Tributos",
    "active": false
  }
]
```
