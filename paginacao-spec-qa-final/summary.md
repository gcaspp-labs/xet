# Jornada paginacao-spec-qa-final: PASSOU

Commit `56f30bda8a7076d460516f2b5f31ee007b7d8002`, início 2027-01-02T02:27:00.558Z, duração 12 s.

### Passos

1. ok: Preparar 21 chamados encerrados no setor (802 ms)
2. ok: Teclado: foco permanece em Próxima, Anterior e nos números; limites usam disabled nativo (428 ms): `01-foco-em-proxima-pagina-2.png`
3. ok: Troca só de página com resposta retida mantém os controles como antes (423 ms): `02-troca-so-de-pagina-retida-controles-anteriores.png`
4. ok: Por página com resposta retida mantém o foco e não abre nem troca o tamanho (656 ms): `03-por-pagina-retido-foco-bloqueado.png`
5. ok: No celular Por página também mantém o foco bloqueado na resposta retida (554 ms): `04-celular-por-pagina-retido-foco-bloqueado.png`
6. ok: Filtro pendente, quatro tentativas 500, erro final e recuperação pela consulta seguinte (8323 ms): `05-filtro-pendente-desabilitada.png`, `06-falha-persistente-sem-paginacao.png`, `07-consulta-recuperada-foco-em-proxima.png`
7. ok: Estado final no banco e na API (96 ms)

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
