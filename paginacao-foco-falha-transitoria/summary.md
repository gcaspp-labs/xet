# Jornada paginacao-foco-falha-transitoria: PASSOU

Commit `48ea16da2748ca65726a8123fe17d743261d4206`, início 2027-01-02T11:12:43.821Z, duração 3 s.

### Passos

1. ok: Preparar setor e 41 órgãos para cinco páginas (373 ms)
2. ok: Falha transitória na troca só de página mantém Próxima bloqueada, focada e focada depois da resposta (1361 ms): `01-retry-foco-em-proxima-bloqueada.png`, `02-resposta-valida-foco-em-proxima.png`
3. ok: Estado final no banco e na API (64 ms)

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
