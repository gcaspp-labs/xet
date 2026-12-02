# Jornada versao-nova: PASSOU

Commit `06840318198f67a04cdcfd0afdef35ed9a00021f`, início 2026-12-02T13:01:10.725Z, duração 11 s.

### Passos

1. ok: Preparar um setor com um atendente (409 ms)
2. ok: Abrir a tela Chamados na versão em execução (338 ms): `01-versao-atual.png`
3. ok: Voltar à janela com a mesma versão não recarrega (1561 ms)
4. ok: Falha na conferência (404 no /version.json) não recarrega (1554 ms)
5. ok: Publicar uma versão nova e voltar à janela: recarrega sozinho (1637 ms): `02-versao-nova.png`
6. ok: O servidor insistindo no mesmo id não entra em laço de recargas (4046 ms)
7. ok: Estado final: versão publicada e versão em execução (237 ms)

### Estado final observado

Id publicado no /version.json:

```json
"mx64web4"
```

Bundles em execução:

```json
"http://127.0.0.1:25173/assets/index-DPyMpLrE.js"
```

Id publicado depois do deploy:

```json
"mx64wuro"
```

Bundles em execução depois do deploy:

```json
"http://127.0.0.1:25173/assets/index-Cvy__qAq.js, http://127.0.0.1:25173/assets/index-Cvy__qAq.js, http://127.0.0.1:25173/assets/index-Cvy__qAq.js"
```

Id para o qual o app já recarregou (sessionStorage):

```json
"mx64wuro"
```
