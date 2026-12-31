# Jornada carregamento-login: PASSOU

Commit `6e6c522453361133924465918d65c97f9c60eb57`, início 2026-12-31T18:29:55.117Z, duração 1 s.

### Passos

1. ok: Preparar um setor com um atendente (238 ms)
2. ok: O login entra em Atendimentos para o atendente (138 ms): `01-login-atendimentos.png`
3. ok: Acesso direto a página administrativa volta para Atendimentos (217 ms): `02-restricao-perfil.png`
4. ok: Navegação para Contatos carrega a página sob demanda (115 ms): `03-contatos.png`
5. ok: Falha ao carregar módulo mostra aviso e recupera ao tentar novamente (190 ms): `04-falha-ao-carregar.png`, `05-recuperado.png`
6. ok: Estado final: a navegação não criou chamados (56 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "total": 0
  }
]
```
