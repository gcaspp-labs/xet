# Jornada qa-994-r2: PASSOU

Commit `2345a8b000a0ceb208b177bc221c478f7f62a5cc`, início 2027-01-02T02:15:13.901Z, duração 47 s.

### Passos

1. ok: Preparar 75 órgãos e 21 chamados encerrados (1164 ms)
2. ok: Órgãos computador: Enter/Espaço repetidos em Próxima, Anterior e números, inclusive nos limites (10617 ms): `01-computador-foco-proxima-p4.png`, `02-computador-ultima-pagina.png`, `03-computador-foco-numero.png`, `04-computador-troca-retida.png`
3. ok: Atendimentos computador: filtro retido e 500 mantêm bloqueio; erro persistente e recuperação (11028 ms): `05-computador-filtro-pendente.png`, `06-computador-apos-500.png`, `07-computador-erro-persistente.png`, `08-computador-recuperado.png`
4. ok: Órgãos celular: Enter/Espaço repetidos em Próxima, Anterior e números, inclusive nos limites (10275 ms): `09-celular-foco-proxima-p4.png`, `10-celular-ultima-pagina.png`, `11-celular-foco-numero.png`, `12-celular-troca-retida.png`
5. ok: Atendimentos celular: filtro retido e 500 mantêm bloqueio; erro persistente e recuperação (10758 ms): `13-celular-filtro-pendente.png`, `14-celular-apos-500.png`, `15-celular-erro-persistente.png`, `16-celular-recuperado.png`
6. ok: Contatos: Enter em Próxima e Anterior mantém foco (1745 ms): `17-contatos-foco.png`
7. ok: Novo chamado: Enter em Próxima e Anterior mantém foco (1671 ms): `18-novo-chamado-foco.png`
8. ok: Conferência do foco e estado no banco (80 ms)

### Estado final observado

Foco observado:

```json
[
  {
    "label": "computador: Enter → página 2",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "computador: Enter → página 3",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "computador: Space → página 4",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "computador: Enter → página 5",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "computador: Enter → página 6",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "computador: Enter → página 7",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "computador: Enter → página 8",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "computador: Enter em Próxima na última página não avança e mantém foco",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "computador: Enter → página 7",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "computador: Enter → página 6",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "computador: Enter → página 5",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "computador: Enter → página 4",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "computador: Enter → página 3",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "computador: Enter → página 2",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "computador: Enter → página 1",
    "got": "BUTTON Anterior (desabilitado)",
    "ok": true
  },
  {
    "label": "computador: Enter em Anterior na primeira página mantém foco",
    "got": "BUTTON Anterior (desabilitado)",
    "ok": true
  },
  {
    "label": "computador número: Enter → página 2",
    "got": "BUTTON Página 2",
    "ok": true
  },
  {
    "label": "computador número: Enter → página 8",
    "got": "BUTTON Página 8",
    "ok": true
  },
  {
    "label": "computador número: Enter → página 1",
    "got": "BUTTON Página 1",
    "ok": true
  },
  {
    "label": "computador número: Enter → página 8",
    "got": "BUTTON Página 8",
    "ok": true
  },
  {
    "label": "computador: troca de página retida mantém foco",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "computador: teclas durante a retenção não avançam (endereço)",
    "got": "?pagina=2",
    "ok": true
  },
  {
    "label": "computador após liberar: Enter → página 3",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "computador: foco após trocar Por página pelo teclado (informativo)",
    "got": "BUTTON Por página",
    "ok": true
  },
  {
    "label": "computador pendente: Próxima focável bloqueada",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "computador após 500: Próxima focável bloqueada",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "computador recuperado: Enter → página 2",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "computador recuperado: Enter → página 3",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "celular: Enter → página 2",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "celular: Enter → página 3",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "celular: Space → página 4",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "celular: Enter → página 5",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "celular: Enter → página 6",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "celular: Enter → página 7",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "celular: Enter → página 8",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "celular: Enter em Próxima na última página não avança e mantém foco",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "celular: Enter → página 7",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "celular: Enter → página 6",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "celular: Enter → página 5",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "celular: Enter → página 4",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "celular: Enter → página 3",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "celular: Enter → página 2",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "celular: Enter → página 1",
    "got": "BUTTON Anterior (desabilitado)",
    "ok": true
  },
  {
    "label": "celular: Enter em Anterior na primeira página mantém foco",
    "got": "BUTTON Anterior (desabilitado)",
    "ok": true
  },
  {
    "label": "celular número: Enter → página 2",
    "got": "BUTTON Página 2",
    "ok": true
  },
  {
    "label": "celular número: Enter → página 8",
    "got": "BUTTON Página 8",
    "ok": true
  },
  {
    "label": "celular número: Enter → página 1",
    "got": "BUTTON Página 1",
    "ok": true
  },
  {
    "label": "celular número: Enter → página 8",
    "got": "BUTTON Página 8",
    "ok": true
  },
  {
    "label": "celular: troca de página retida mantém foco",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "celular: teclas durante a retenção não avançam (endereço)",
    "got": "?pagina=2",
    "ok": true
  },
  {
    "label": "celular após liberar: Enter → página 3",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "celular: foco após trocar Por página pelo teclado (informativo)",
    "got": "BUTTON Por página",
    "ok": true
  },
  {
    "label": "celular pendente: Próxima focável bloqueada",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "celular após 500: Próxima focável bloqueada",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "celular recuperado: Enter → página 2",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "celular recuperado: Enter → página 3",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "Contatos: Enter → página 2",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "Contatos: Enter → página 3",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "Contatos: Enter → página 2",
    "got": "BUTTON Anterior",
    "ok": true
  },
  {
    "label": "Novo chamado: Enter → página 2",
    "got": "BUTTON Próxima",
    "ok": true
  },
  {
    "label": "Novo chamado: Enter → página 3",
    "got": "BUTTON Próxima (desabilitado)",
    "ok": true
  },
  {
    "label": "Novo chamado: Enter → página 2",
    "got": "BUTTON Anterior",
    "ok": true
  }
]
```

Totais:

```json
[
  {
    "closed": 21,
    "orgs": 75
  }
]
```
