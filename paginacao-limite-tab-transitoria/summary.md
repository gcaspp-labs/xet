# Jornada paginacao-limite-tab-transitoria: PASSOU

Commit `9852c781e52709f4b40e79782d431b34bc214c05`, início 2027-01-02T11:46:57.452Z, duração 2 s.

### Passos

1. ok: Preparar setor e 41 órgãos para cinco páginas (356 ms)
2. ok: 500 transitório em 1→2 mantém foco em Próxima, Anterior fora do Tab e bloqueio até a resposta (1370 ms): `01-retry-foco-em-proxima-anterior-fora-do-tab.png`, `02-resposta-valida-foco-em-proxima.png`
3. ok: Estado final no banco e na API (78 ms)

### Estado final observado

Órgãos criados (banco):

```json
"[{\"total\":41}]"
```

Consulta de órgãos na API:

```json
"HTTP 200"
```

Total e páginas da API:

```json
"total=41, page=1"
```
