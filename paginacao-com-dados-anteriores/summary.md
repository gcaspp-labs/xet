# Jornada paginacao-com-dados-anteriores: PASSOU

Commit `6bd4eb21aa70ce4150dbe1a59c28314fd5b973db`, início 2027-01-02T01:52:24.986Z, duração 5 s.

### Passos

1. ok: Preparar 21 chamados encerrados no setor (826 ms)
2. ok: Abrir Atendimentos na página 2 (374 ms): `01-pagina-2-antes-do-filtro.png`
3. ok: Aplicar filtro na página 2 retém a resposta e desabilita a paginação (399 ms): `02-filtro-pendente-desabilitada.png`
4. ok: Falha da consulta mantém a paginação desabilitada, e a resposta válida libera Próxima para a página 2 (1390 ms): `03-falha-desabilitada.png`, `04-resposta-atual-pagina-1.png`, `05-resultado-filtrado-pagina-2.png`
5. ok: No celular o filtro na página 2 desabilita a paginação compacta (861 ms): `06-celular-filtro-pendente-desabilitada.png`, `07-celular-pagina-1.png`, `08-celular-pagina-2.png`
6. ok: Estado final no banco e na API (83 ms)

### Estado final observado

Chamados encerrados do setor (banco):

```json
"[{\"total\":21}]"
```

Filtro Status no legado página 1 na API:

```json
"HTTP 200"
```

Total e página da API:

```json
"total=21, page=1"
```
