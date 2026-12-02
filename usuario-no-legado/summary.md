# Jornada usuario-no-legado: PASSOU

Commit `139beeeed10d2e00ec604dfb00aa417b3a176f61`, início 2026-12-02T23:20:37.550Z, duração 6 s.

### Passos

1. ok: Abrir Usuários e o novo usuário, com o campo no fim (582 ms): `01-novo-usuario-campo.png`
2. ok: Criar o usuário com espaços nas pontas (1256 ms)
3. ok: A lista mostra "No legado" sob o e-mail (139 ms): `02-lista-com-no-legado.png`
4. ok: Só espaço é recusado na edição (565 ms): `03-branco-recusado.png`
5. ok: Trocar o valor atualiza a lista (428 ms): `04-lista-com-novo-valor.png`
6. ok: Limpar tira a linha "No legado" (796 ms): `05-lista-sem-no-legado.png`
7. ok: No celular, a linha aparece e o Editar cabe na tela (651 ms): `06-celular-com-no-legado.png`

### Estado final observado

Usuário no legado gravado (aparado):

```json
[
  {
    "legacy_user": "fulana.legado"
  }
]
```

Valor depois do branco recusado:

```json
[
  {
    "legacy_user": "fulana.legado"
  }
]
```

Valor final no banco (nulo):

```json
[
  {
    "legacy_user": null
  }
]
```
