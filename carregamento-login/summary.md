# Jornada carregamento-login: PASSOU

Commit `bf8a9a5baaec7531ff2e6a160acc8da7d165b3bd`, início 2026-12-31T19:16:14.610Z, duração 2 s.

### Passos

1. ok: Preparar um setor com um atendente (267 ms)
2. ok: O login entra em Atendimentos para o atendente (114 ms): `01-login-atendimentos.png`
3. ok: Acesso direto a página administrativa volta para Atendimentos (186 ms): `02-restricao-perfil.png`
4. ok: Navegar, voltar e revisitar rota já carregada não mostra Carregando (215 ms): `03-retorno-sem-carregar.png`
5. ok: Falha mostra aviso; retry anuncia, recebe foco e recupera a tela (364 ms): `04-falha-ao-carregar.png`, `05-carregando-com-foco.png`, `06-recuperado.png`
6. ok: Estado final: a navegação não criou chamados (72 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "total": 0
  }
]
```
