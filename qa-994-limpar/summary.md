# Jornada qa-994-limpar: PASSOU

Commit `8056483bfd24dd7dda3b061a93e9afc8c3af2882`, início 2027-01-02T02:55:04.691Z, duração 52 s.

### Passos

1. ok: Preparar 21 chamados encerrados e 25 órgãos (859 ms)
2. ok: computador atendimentos: limpar antes da resposta mantém bloqueio (1520 ms): `01-computador-atendimentos-limpar-antes.png`
3. ok: computador atendimentos: limpar após erro mantém bloqueio (8798 ms): `02-computador-atendimentos-limpar-apos-erro.png`
4. ok: computador atendimentos: voltar com cache válido libera com a página 1 (900 ms): `03-computador-atendimentos-cache-valido.png`
5. ok: computador atendimentos: voltar pelo histórico do navegador com filtro pendente (1571 ms): `04-computador-atendimentos-historico.png`
6. ok: computador atendimentos: troca só de página retida mantém controles e foco (460 ms): `05-computador-atendimentos-so-pagina.png`
7. ok: computador orgaos: limpar antes da resposta mantém bloqueio (1264 ms): `06-computador-orgaos-limpar-antes.png`
8. ok: computador orgaos: limpar após erro mantém bloqueio (8480 ms): `07-computador-orgaos-limpar-apos-erro.png`
9. ok: computador orgaos: voltar com cache válido libera com a página 1 (609 ms): `08-computador-orgaos-cache-valido.png`
10. ok: computador orgaos: voltar pelo histórico do navegador com filtro pendente (1196 ms): `09-computador-orgaos-historico.png`
11. ok: computador orgaos: troca só de página retida mantém controles e foco (347 ms): `10-computador-orgaos-so-pagina.png`
12. ok: celular atendimentos: limpar antes da resposta mantém bloqueio (1545 ms): `11-celular-atendimentos-limpar-antes.png`
13. ok: celular atendimentos: limpar após erro mantém bloqueio (8756 ms): `12-celular-atendimentos-limpar-apos-erro.png`
14. ok: celular atendimentos: voltar com cache válido libera com a página 1 (823 ms): `13-celular-atendimentos-cache-valido.png`
15. ok: celular atendimentos: voltar pelo histórico do navegador com filtro pendente (1465 ms): `14-celular-atendimentos-historico.png`
16. ok: celular atendimentos: troca só de página retida mantém controles e foco (401 ms): `15-celular-atendimentos-so-pagina.png`
17. ok: celular orgaos: limpar antes da resposta mantém bloqueio (1151 ms): `16-celular-orgaos-limpar-antes.png`
18. ok: celular orgaos: limpar após erro mantém bloqueio (8501 ms): `17-celular-orgaos-limpar-apos-erro.png`
19. ok: celular orgaos: voltar com cache válido libera com a página 1 (454 ms): `18-celular-orgaos-cache-valido.png`
20. ok: celular orgaos: voltar pelo histórico do navegador com filtro pendente (1156 ms): `19-celular-orgaos-historico.png`
21. ok: celular orgaos: troca só de página retida mantém controles e foco (411 ms): `20-celular-orgaos-so-pagina.png`

### Estado final observado

computador atendimentos limpar antes:

```json
{
  "url": "/atendimentos",
  "footer": "Página 2 de 3 · 21 chamados",
  "enabled": [],
  "size": "bloqueado",
  "focus": "Por página"
}
```

computador atendimentos limpar após erro:

```json
{
  "url": "/atendimentos",
  "footer": "Página 2 de 3 · 21 chamados",
  "enabled": [],
  "size": "bloqueado",
  "focus": "Por página"
}
```

computador atendimentos cache válido:

```json
{
  "url": "/atendimentos",
  "footer": "Página 1 de 3 · 21 chamados",
  "enabled": [
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 1",
    "Página 2",
    "Página 3",
    "Próxima"
  ],
  "size": "livre",
  "focus": "BODY"
}
```

computador atendimentos após voltar do navegador:

```json
{
  "url": "/atendimentos?pagina=2",
  "footer": "Página 2 de 3 · 21 chamados",
  "enabled": [
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 1",
    "Página 2",
    "Página 3",
    "Próxima"
  ],
  "size": "livre",
  "focus": "Por página"
}
```

computador atendimentos troca só de página:

```json
{
  "url": "/atendimentos?pagina=3",
  "footer": "Página 2 de 3 · 21 chamados",
  "enabled": [
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 1",
    "Página 2",
    "Página 3",
    "Próxima"
  ],
  "size": "livre",
  "focus": "Próxima"
}
```

computador orgaos limpar antes:

```json
{
  "url": "/orgaos",
  "footer": "Página 2 de 3 · 25 órgãos",
  "enabled": [],
  "size": "bloqueado",
  "focus": "Por página"
}
```

computador orgaos limpar após erro:

```json
{
  "url": "/orgaos",
  "footer": "Página 2 de 3 · 25 órgãos",
  "enabled": [],
  "size": "bloqueado",
  "focus": "Por página"
}
```

computador orgaos cache válido:

```json
{
  "url": "/orgaos",
  "footer": "Página 1 de 3 · 25 órgãos",
  "enabled": [
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 1",
    "Página 2",
    "Página 3",
    "Próxima"
  ],
  "size": "livre",
  "focus": "Buscar órgãos"
}
```

computador orgaos após voltar do navegador:

```json
{
  "url": "/orgaos",
  "footer": "Página 1 de 3 · 25 órgãos",
  "enabled": [
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 1",
    "Página 2",
    "Página 3",
    "Próxima"
  ],
  "size": "livre",
  "focus": "Por página"
}
```

computador orgaos troca só de página:

```json
{
  "url": "/orgaos?pagina=3",
  "footer": "Página 2 de 3 · 25 órgãos",
  "enabled": [
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 1",
    "Página 2",
    "Página 3",
    "Próxima"
  ],
  "size": "livre",
  "focus": "Próxima"
}
```

celular atendimentos limpar antes:

```json
{
  "url": "/atendimentos",
  "footer": "Página 2 de 3 · 21 chamados",
  "enabled": [],
  "size": "bloqueado",
  "focus": "Por página"
}
```

celular atendimentos limpar após erro:

```json
{
  "url": "/atendimentos",
  "footer": "Página 2 de 3 · 21 chamados",
  "enabled": [],
  "size": "bloqueado",
  "focus": "Por página"
}
```

celular atendimentos cache válido:

```json
{
  "url": "/atendimentos",
  "footer": "Página 1 de 3 · 21 chamados",
  "enabled": [
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 1",
    "Página 2",
    "Página 3",
    "Próxima"
  ],
  "size": "livre",
  "focus": "BODY"
}
```

celular atendimentos após voltar do navegador:

```json
{
  "url": "/atendimentos?pagina=2",
  "footer": "Página 2 de 3 · 21 chamados",
  "enabled": [
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 1",
    "Página 2",
    "Página 3",
    "Próxima"
  ],
  "size": "livre",
  "focus": "Por página"
}
```

celular atendimentos troca só de página:

```json
{
  "url": "/atendimentos?pagina=3",
  "footer": "Página 2 de 3 · 21 chamados",
  "enabled": [
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 1",
    "Página 2",
    "Página 3",
    "Próxima"
  ],
  "size": "livre",
  "focus": "Próxima"
}
```

celular orgaos limpar antes:

```json
{
  "url": "/orgaos",
  "footer": "Página 2 de 3 · 25 órgãos",
  "enabled": [],
  "size": "bloqueado",
  "focus": "Por página"
}
```

celular orgaos limpar após erro:

```json
{
  "url": "/orgaos",
  "footer": "Página 2 de 3 · 25 órgãos",
  "enabled": [],
  "size": "bloqueado",
  "focus": "Por página"
}
```

celular orgaos cache válido:

```json
{
  "url": "/orgaos",
  "footer": "Página 1 de 3 · 25 órgãos",
  "enabled": [
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 1",
    "Página 2",
    "Página 3",
    "Próxima"
  ],
  "size": "livre",
  "focus": "Buscar órgãos"
}
```

celular orgaos após voltar do navegador:

```json
{
  "url": "/orgaos",
  "footer": "Página 1 de 3 · 25 órgãos",
  "enabled": [
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 1",
    "Página 2",
    "Página 3",
    "Próxima"
  ],
  "size": "livre",
  "focus": "Por página"
}
```

celular orgaos troca só de página:

```json
{
  "url": "/orgaos?pagina=3",
  "footer": "Página 2 de 3 · 25 órgãos",
  "enabled": [
    "Anterior",
    "Página 1",
    "Página 2",
    "Página 3",
    "Página 1",
    "Página 2",
    "Página 3",
    "Próxima"
  ],
  "size": "livre",
  "focus": "Próxima"
}
```
