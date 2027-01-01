# Jornada carregamento-login: PASSOU

Commit `1c35067f84ff7692899983232354638bf51b99bf`, início 2027-01-01T13:06:34.561Z, duração 2 s.

### Passos

1. ok: Preparar um setor com um atendente (273 ms)
2. ok: O login entra em Atendimentos para o atendente (87 ms): `01-login-atendimentos.png`
3. ok: Acesso direto a página administrativa volta para Atendimentos (203 ms): `02-restricao-perfil.png`
4. ok: Navegar, voltar e revisitar rota já carregada não mostra Carregando (211 ms): `03-retorno-sem-carregar.png`
5. ok: Falha mostra aviso; retry anuncia, recebe foco e recupera a tela (413 ms): `04-falha-ao-carregar.png`, `05-carregando-com-foco.png`, `06-recuperado.png`
6. ok: Estado final: a navegação não criou chamados (78 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "total": 0
  }
]
```
