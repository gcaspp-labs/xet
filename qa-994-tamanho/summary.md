# Jornada qa-994-tamanho: PASSOU

Commit `8056483bfd24dd7dda3b061a93e9afc8c3af2882`, início 2027-01-02T02:55:57.208Z, duração 11 s.

### Passos

1. ok: Preparar 22 pessoas (a lista de Usuários) (2598 ms)
2. ok: computador orgaos: Por página 10→20 retido mantém foco e não aceita interação (696 ms): `01-computador-orgaos-retido.png`
3. ok: computador usuarios: Por página 10→20 retido mantém foco e não aceita interação (688 ms): `02-computador-usuarios-retido.png`
4. ok: computador contatos: Por página 10→20 retido mantém foco e não aceita interação (764 ms): `03-computador-contatos-retido.png`
5. ok: computador atendimentos: Por página 10→20 retido mantém foco e não aceita interação (734 ms): `04-computador-atendimentos-retido.png`
6. ok: celular orgaos: Por página 10→20 retido mantém foco e não aceita interação (584 ms): `05-celular-orgaos-retido.png`
7. ok: celular usuarios: Por página 10→20 retido mantém foco e não aceita interação (825 ms): `06-celular-usuarios-retido.png`
8. ok: celular contatos: Por página 10→20 retido mantém foco e não aceita interação (665 ms): `07-celular-contatos-retido.png`
9. ok: celular atendimentos: Por página 10→20 retido mantém foco e não aceita interação (645 ms): `08-celular-atendimentos-retido.png`

### Estado final observado

computador orgaos retido:

```json
{
  "url": "/orgaos?tamanho=20",
  "footer": "Página 1 de 2 · 25 órgãos",
  "enabled": [],
  "size": "bloqueado",
  "focus": "Por página"
}
```

computador orgaos Tab depois da resposta:

```json
{
  "url": "/orgaos?tamanho=20",
  "footer": "Página 1 de 2 · 25 órgãos",
  "enabled": [
    "Página 1",
    "Página 2",
    "Página 1",
    "Página 2",
    "Próxima"
  ],
  "size": "livre",
  "focus": "Página 1"
}
```

computador usuarios retido:

```json
{
  "url": "/admin/usuarios?tamanho=20",
  "footer": "Página 1 de 2 · 25 usuários",
  "enabled": [],
  "size": "bloqueado",
  "focus": "Por página"
}
```

computador usuarios Tab depois da resposta:

```json
{
  "url": "/admin/usuarios?tamanho=20",
  "footer": "Página 1 de 2 · 25 usuários",
  "enabled": [
    "Página 1",
    "Página 2",
    "Página 1",
    "Página 2",
    "Próxima"
  ],
  "size": "livre",
  "focus": "Página 1"
}
```

computador contatos retido:

```json
{
  "url": "/contatos?tamanho=20",
  "footer": "Página 1 de 2 · 21 contatos",
  "enabled": [],
  "size": "bloqueado",
  "focus": "Por página"
}
```

computador contatos Tab depois da resposta:

```json
{
  "url": "/contatos?tamanho=20",
  "footer": "Página 1 de 2 · 21 contatos",
  "enabled": [
    "Página 1",
    "Página 2",
    "Página 1",
    "Página 2",
    "Próxima"
  ],
  "size": "livre",
  "focus": "Página 1"
}
```

computador atendimentos retido:

```json
{
  "url": "/atendimentos?tamanho=20",
  "footer": "Página 1 de 2 · 21 chamados",
  "enabled": [],
  "size": "bloqueado",
  "focus": "Por página"
}
```

computador atendimentos Tab depois da resposta:

```json
{
  "url": "/atendimentos?tamanho=20",
  "footer": "Página 1 de 2 · 21 chamados",
  "enabled": [
    "Página 1",
    "Página 2",
    "Página 1",
    "Página 2",
    "Próxima"
  ],
  "size": "livre",
  "focus": "Página 1"
}
```

celular orgaos retido:

```json
{
  "url": "/orgaos?tamanho=20",
  "footer": "Página 1 de 2 · 25 órgãos",
  "enabled": [],
  "size": "bloqueado",
  "focus": "Por página"
}
```

celular orgaos Tab depois da resposta:

```json
{
  "url": "/orgaos?tamanho=20",
  "footer": "Página 1 de 2 · 25 órgãos",
  "enabled": [
    "Página 1",
    "Página 2",
    "Página 1",
    "Página 2",
    "Próxima"
  ],
  "size": "livre",
  "focus": "Página 1"
}
```

celular usuarios retido:

```json
{
  "url": "/admin/usuarios?tamanho=20",
  "footer": "Página 1 de 2 · 25 usuários",
  "enabled": [],
  "size": "bloqueado",
  "focus": "Por página"
}
```

celular usuarios Tab depois da resposta:

```json
{
  "url": "/admin/usuarios?tamanho=20",
  "footer": "Página 1 de 2 · 25 usuários",
  "enabled": [
    "Página 1",
    "Página 2",
    "Página 1",
    "Página 2",
    "Próxima"
  ],
  "size": "livre",
  "focus": "Página 1"
}
```

celular contatos retido:

```json
{
  "url": "/contatos?tamanho=20",
  "footer": "Página 1 de 2 · 21 contatos",
  "enabled": [],
  "size": "bloqueado",
  "focus": "Por página"
}
```

celular contatos Tab depois da resposta:

```json
{
  "url": "/contatos?tamanho=20",
  "footer": "Página 1 de 2 · 21 contatos",
  "enabled": [
    "Página 1",
    "Página 2",
    "Página 1",
    "Página 2",
    "Próxima"
  ],
  "size": "livre",
  "focus": "Página 1"
}
```

celular atendimentos retido:

```json
{
  "url": "/atendimentos?tamanho=20",
  "footer": "Página 1 de 2 · 21 chamados",
  "enabled": [],
  "size": "bloqueado",
  "focus": "Por página"
}
```

celular atendimentos Tab depois da resposta:

```json
{
  "url": "/atendimentos?tamanho=20",
  "footer": "Página 1 de 2 · 21 chamados",
  "enabled": [
    "Página 1",
    "Página 2",
    "Página 1",
    "Página 2",
    "Próxima"
  ],
  "size": "livre",
  "focus": "Página 1"
}
```
