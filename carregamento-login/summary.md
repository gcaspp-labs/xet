# Jornada carregamento-login: PASSOU

Commit `fbc69110962d46c9e48bdf952d48234aa867f8ab`, início 2026-12-31T21:09:48.596Z, duração 2 s.

### Passos

1. ok: Preparar um setor com um atendente (271 ms)
2. ok: O login entra em Atendimentos para o atendente (56 ms): `01-login-atendimentos.png`
3. ok: Acesso direto a página administrativa volta para Atendimentos (202 ms): `02-restricao-perfil.png`
4. ok: Navegar, voltar e revisitar rota já carregada não mostra Carregando (214 ms): `03-retorno-sem-carregar.png`
5. ok: Falha mostra aviso; retry anuncia, recebe foco e recupera a tela (383 ms): `04-falha-ao-carregar.png`, `05-carregando-com-foco.png`, `06-recuperado.png`
6. ok: Estado final: a navegação não criou chamados (60 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "total": 0
  }
]
```
