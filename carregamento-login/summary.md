# Jornada carregamento-login: PASSOU

Commit `0fda3ca08fd0e37e50c49755fe9b203facbdd839`, início 2026-12-31T23:00:34.963Z, duração 2 s.

### Passos

1. ok: Preparar um setor com um atendente (246 ms)
2. ok: O login entra em Atendimentos para o atendente (61 ms): `01-login-atendimentos.png`
3. ok: Acesso direto a página administrativa volta para Atendimentos (184 ms): `02-restricao-perfil.png`
4. ok: Navegar, voltar e revisitar rota já carregada não mostra Carregando (196 ms): `03-retorno-sem-carregar.png`
5. ok: Falha mostra aviso; retry anuncia, recebe foco e recupera a tela (370 ms): `04-falha-ao-carregar.png`, `05-carregando-com-foco.png`, `06-recuperado.png`
6. ok: Estado final: a navegação não criou chamados (75 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "total": 0
  }
]
```
