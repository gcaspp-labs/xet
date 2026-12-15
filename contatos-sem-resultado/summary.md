# Jornada contatos-sem-resultado: PASSOU

Commit `5f9f4e8fb5636c2cd0acfc769a4ad1588c692ed1`, início 2026-12-15T12:49:24.971Z, duração 5 s.

### Passos

1. ok: Preparar setor, órgãos e contato (641 ms)
2. ok: Contatos: filtrar por órgão sem contato mantém cabeçalho e menus (862 ms): `01-contatos-sem-resultado.png`
3. ok: Contatos: limpar o filtro devolve a linha (223 ms): `02-contatos-filtro-limpo.png`
4. ok: No celular, cartões da lista mostram Nenhum contato encontrado (337 ms): `03-contatos-celular-sem-resultado.png`
5. ok: Novo chamado no computador: busca sem resultado mantém cabeçalho e menus (749 ms): `04-novo-chamado-sem-resultado.png`, `05-novo-chamado-com-resultado.png`
6. ok: No celular, cartões da janela Novo chamado mostram Nenhum contato encontrado (304 ms): `06-novo-chamado-celular-sem-resultado.png`
7. ok: Estado final no banco (336 ms)

### Estado final observado

Contato preparado (banco):

```json
[
  {
    "name": "Maria 964973745",
    "phone": "5511964974418"
  }
]
```

Chamados do setor (banco):

```json
[]
```
