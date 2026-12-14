# Jornada modulos-filtros: PASSOU

Commit `0b99cc08acc09fb30021fcac6b7150415b900aaa`, início 2026-12-14T23:24:38.162Z, duração 11 s.

### Passos

1. ok: Preparar um setor com três módulos, dois inativos, e o de-para do ativo (432 ms)
2. ok: Módulos abrem sem filtro, em ordem de nome, com a linha No legado visível para o administrador (993 ms): `01-modulos-sem-filtro.png`
3. ok: Módulo filtra por trecho sem diferenciar maiúsculas nem acentos, com funil e etiqueta (510 ms): `02-filtro-modulo-sem-acento.png`
4. ok: Situação soma com Módulo; sem linha, o cabeçalho fica e aparece "Nenhum módulo encontrado." (887 ms): `03-filtros-combinados-vazio.png`
5. ok: Situação marca Ativo e Inativo, o menu limpa o filtro e "Limpar filtros" volta a lista inteira (1202 ms)
6. ok: Busca geral procura no legado, não no nome do módulo (283 ms): `04-busca-geral-legado.png`
7. ok: Ordenar por Módulo e Situação acontece na lista carregada, sem chamada nova à API (1183 ms): `05-ordenado-situacao-decrescente.png`
8. ok: No celular, o botão Filtros com contagem abre os mesmos filtros e a ordenação (2986 ms): `06-celular-painel-filtros.png`, `07-celular-limpo.png`
9. ok: Setor sem módulos mostra Nenhum módulo cadastrado mesmo com filtro no endereço (1032 ms): `08-setor-sem-modulos-com-filtro.png`
10. ok: Estado final: os módulos do setor continuam os mesmos no banco e na API (192 ms)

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
    "name": "Módulo 678163998 Contabilidade",
    "active": true
  },
  {
    "id": 2,
    "name": "Módulo 678163998 Folha de pagamento",
    "active": false
  },
  {
    "id": 3,
    "name": "Módulo 678163998 Tributos",
    "active": false
  }
]
```

api_modules:

```json
[
  {
    "name": "Módulo 678163998 Contabilidade",
    "active": true
  },
  {
    "name": "Módulo 678163998 Folha de pagamento",
    "active": false
  },
  {
    "name": "Módulo 678163998 Tributos",
    "active": false
  }
]
```
