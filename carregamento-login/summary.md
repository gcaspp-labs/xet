# Jornada carregamento-login: PASSOU

Commit `eaf0b180fa43dbb27dd7c48871e4259d61ae3f52`, início 2026-12-31T20:17:10.240Z, duração 2 s.

### Passos

1. ok: Preparar um setor com um atendente (250 ms)
2. ok: O login entra em Atendimentos para o atendente (69 ms): `01-login-atendimentos.png`
3. ok: Acesso direto a página administrativa volta para Atendimentos (243 ms): `02-restricao-perfil.png`
4. ok: Navegar, voltar e revisitar rota já carregada não mostra Carregando (257 ms): `03-retorno-sem-carregar.png`
5. ok: Falha mostra aviso; retry anuncia, recebe foco e recupera a tela (393 ms): `04-falha-ao-carregar.png`, `05-carregando-com-foco.png`, `06-recuperado.png`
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
