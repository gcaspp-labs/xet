# Jornada usuarios-filtros: PASSOU

Commit `2a481630c60dcf48bbcb6c782d0f3d2736c6c4dc`, início 2026-12-14T20:08:37.465Z, duração 11 s.

### Passos

1. ok: Preparar setores e usuários com papéis, setores e situações variados (3058 ms)
2. ok: Administrador abre Configurações › Usuários pelo menu (405 ms)
3. ok: Busca soma com os filtros e a lista começa com 10 por página (215 ms): `01-lista-inicial.png`
4. ok: Filtro Usuário procura trecho do e-mail e deixa o funil e a etiqueta (676 ms): `02-filtro-usuario.png`
5. ok: Papel filtra por Atendente e Administrador (OU) (691 ms): `03-filtro-papel.png`
6. ok: Setor combina com Papel e inclui Todos (sem setor) (687 ms): `04-filtro-setor-combinado.png`
7. ok: Situação Inativo mostra só o supervisor inativo (649 ms): `05-filtro-situacao.png`
8. ok: Escolher 20 por página e ordenar por Papel fica no endereço e sobrevive ao recarregar (1414 ms): `06-tamanho-ordem-recarga.png`
9. ok: Limpar filtros volta à lista completa e zera etiquetas e funis (262 ms): `07-limpar-filtros.png`
10. ok: No celular, Filtros abre o painel, aplica Supervisor e mostra a contagem e a legenda (763 ms): `08-painel-celular.png`
11. ok: Estado final no banco (336 ms)

### Estado final observado

Usuários da equipe criada:

```json
[
  {
    "total": 13,
    "ativos": 12,
    "inativos": 1
  }
]
```

Inativos no primeiro setor:

```json
[
  {
    "name": "Equipe917466496 Supervisor"
  }
]
```
