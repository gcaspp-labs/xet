# Jornada paginacao-foco-e-falha: PASSOU

Commit `2345a8b000a0ceb208b177bc221c478f7f62a5cc`, início 2027-01-02T02:10:24.132Z, duração 11 s.

### Passos

1. ok: Preparar 21 chamados encerrados no setor (928 ms)
2. ok: Teclado: Enter em Próxima e Anterior troca de página e mantém o foco no botão (381 ms): `01-foco-em-proxima-pagina-2.png`, `02-foco-em-proxima-pagina-3-desabilitada.png`
3. ok: Filtro na página 2 fica desabilitado, esgota as 4 tentativas e a consulta seguinte recupera (8028 ms): `03-filtro-pendente-desabilitada.png`, `04-falha-persistente-sem-paginacao.png`, `05-consulta-recuperada-foco-em-proxima.png`
4. ok: No celular o filtro pendente desabilita a paginação compacta e o teclado mantém o foco (723 ms): `06-celular-filtro-pendente-desabilitada.png`, `07-celular-pagina-2-foco-em-proxima.png`
5. ok: Estado final no banco e na API (96 ms)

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
