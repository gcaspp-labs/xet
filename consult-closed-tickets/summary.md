# Jornada consult-closed-tickets: PASSOU

Commit `4d97fc445643ac2ef6a53354c53c7c0a328c1172`, início 2026-12-15T22:05:40.001Z, duração 17 s.

### Passos

1. ok: Preparar dois setores, órgãos, contatos e chamados encerrados (3563 ms)
2. ok: Atendente abre Atendimentos: só encerrados, mais recentes primeiro, situação de cada um (569 ms): `01-lista-atendente.png`
3. ok: Busca e filtros no cabeçalho: texto sem acento, responsável, módulo, assunto e período (3973 ms): `02-filtro-modulo-e-etiqueta.png`, `03-assunto-com-sugestao.png`, `04-periodo-sem-resultado.png`
4. ok: Ordem e endereço: escolher Contato crescente ordena e guarda; recarregar mantém (1013 ms): `05-ordem-e-busca-no-endereco.png`
5. ok: Clicar na linha abre a ficha só leitura em /atendimentos/:id (346 ms): `06-ficha.png`
6. ok: No celular, o botão Filtros mostra a contagem e filtra pelo painel (736 ms): `07-celular-painel-filtros.png`
7. ok: Administrador: coluna Setor, Responsável e Módulos travados até escolher o setor (2806 ms): `08-admin-travado.png`, `09-admin-filtrado.png`
8. ok: Estado final no banco e na API (1419 ms)

### Estado final observado

Chamados encerrados do setor (banco):

```json
"[{\"closure_type\":\"transferred\",\"has_closed_at\":true},{\"closure_type\":\"cancelled\",\"has_closed_at\":true},{\"closure_type\":\"resolved\",\"has_closed_at\":true},{\"closure_type\":\"resolved\",\"has_closed_at\":true}]"
```

Chamados abertos do setor, fora da lista (banco):

```json
"[{\"n\":1}]"
```

Filtro de situação na API:

```json
"HTTP 200"
```

Filtro desconhecido na API:

```json
"HTTP 400"
```

Setor de outro, para atendente:

```json
"HTTP 403"
```
