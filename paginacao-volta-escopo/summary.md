# Jornada paginacao-volta-escopo: PASSOU

Commit `8056483bfd24dd7dda3b061a93e9afc8c3af2882`, início 2027-01-02T02:45:53.357Z, duração 12 s.

### Passos

1. ok: Preparar 21 chamados encerrados no setor (905 ms)
2. ok: Limpar filtro antes da resposta mantém dados da página 2 com a paginação desabilitada (768 ms): `01-limpar-antes-da-resposta-desabilitada.png`, `02-dados-atuais-chegaram-foco-em-proxima.png`
3. ok: Limpar filtro depois de esgotar as tentativas só libera com os dados atuais (8119 ms): `03-limpar-apos-erro-desabilitada.png`, `04-dados-atuais-apos-erro.png`
4. ok: Preservados: troca só de página retida e foco bloqueado em Por página (925 ms): `05-troca-so-de-pagina-retida-controles-anteriores.png`, `06-por-pagina-retido-foco-bloqueado.png`
5. ok: Volta rápida ao escopo anterior com cache válido libera os dados da página 1 (679 ms): `07-volta-escopo-com-cache-valido.png`
6. ok: Estado final no banco e na API (93 ms)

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
