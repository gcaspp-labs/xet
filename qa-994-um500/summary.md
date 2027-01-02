# Jornada qa-994-um500: PASSOU

Commit `8056483bfd24dd7dda3b061a93e9afc8c3af2882`, início 2027-01-02T02:56:08.827Z, duração 3 s.

### Passos

1. ok: Preparar 25 órgãos (190 ms)
2. ok: Um 500 na troca só de página: registrar foco e controles (2259 ms): `01-nova-tentativa.png`, `02-depois.png`

### Estado final observado

durante a nova tentativa:

```json
{
  "url": "/orgaos?pagina=3",
  "footer": "Página 2 de 5 · 50 órgãos",
  "enabled": [],
  "size": "bloqueado",
  "focus": "BODY"
}
```

depois da resposta:

```json
{
  "url": "/orgaos?pagina=3",
  "footer": "Página 3 de 5 · 50 órgãos",
  "enabled": [
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 4",
    "Página 5",
    "Página 1",
    "Página 3",
    "Página 5",
    "Próxima"
  ],
  "size": "livre",
  "focus": "BODY"
}
```
