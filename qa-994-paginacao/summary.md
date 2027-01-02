# Jornada qa-994-paginacao: PASSOU

Commit `6bd4eb21aa70ce4150dbe1a59c28314fd5b973db`, início 2027-01-02T01:59:44.658Z, duração 27 s.

### Passos

1. ok: Preparar 21 chamados encerrados, 23 contatos, órgãos e usuários (3791 ms)
2. ok: Computador: filtro na página 2 com resposta retida mantém dados e desabilita tudo (801 ms): `01-desktop-pendente.png`
3. ok: Computador: depois do erro 500 os dados anteriores ficam e a paginação segue desabilitada (2262 ms): `02-desktop-apos-falha.png`
4. ok: Computador: só com a resposta válida a paginação volta; Próxima vai à 2 (262 ms): `03-desktop-resposta-valida.png`
5. ok: Computador: busca que muda o total: controles seguem o total recebido (586 ms): `04-desktop-total-novo.png`
6. ok: Celular: filtro na página 2 com resposta retida mantém dados e desabilita tudo (635 ms): `05-celular-pendente.png`
7. ok: Celular: depois do erro 500 os dados anteriores ficam e a paginação segue desabilitada (2295 ms): `06-celular-apos-falha.png`
8. ok: Celular: só com a resposta válida a paginação volta; Próxima vai à 2 (202 ms): `07-celular-resposta-valida.png`
9. ok: Celular: busca que muda o total: controles seguem o total recebido (431 ms): `08-celular-total-novo.png`
10. ok: Falha definitiva (todas as tentativas 500): o que a tela mostra (9655 ms): `09-falha-definitiva.png`
11. ok: Amostra contatos: busca na página 2 retida desabilita e volta com a resposta (1298 ms): `10-amostra-contatos-pendente.png`
12. ok: Amostra orgaos-celular: busca na página 2 retida desabilita e volta com a resposta (1221 ms): `11-amostra-orgaos-celular-pendente.png`
13. ok: Amostra usuarios: busca na página 2 retida desabilita e volta com a resposta (1235 ms): `12-amostra-usuarios-pendente.png`
14. ok: Amostra novo-chamado: busca na página 2 retida desabilita e volta com a resposta (1255 ms): `13-amostra-novo-chamado-pendente.png`
15. ok: Estado final no banco (80 ms)

### Estado final observado

Falha definitiva: nav de paginação presentes / botões habilitados:

```json
{
  "navs": 0,
  "enabled": 0
}
```

Amostra contatos: rodapé antes da busca / durante a resposta retida:

```json
{
  "before": "Página 2 de 3 · 23 contatos",
  "shown": "Página 2 de 3 · 23 contatos"
}
```

Amostra orgaos-celular: rodapé antes da busca / durante a resposta retida:

```json
{
  "before": "Página 2 de 3 · 24 órgãos",
  "shown": "Página 2 de 3 · 24 órgãos"
}
```

Amostra usuarios: rodapé antes da busca / durante a resposta retida:

```json
{
  "before": "Página 2 de 3 · 26 usuários",
  "shown": "Página 2 de 3 · 26 usuários"
}
```

Amostra novo-chamado: rodapé antes da busca / durante a resposta retida:

```json
{
  "before": "Página 2 de 3 · 23 contatos",
  "shown": "Página 1 de 3 · 23 contatos"
}
```

Totais:

```json
[
  {
    "closed": 21,
    "contacts": 23
  }
]
```
