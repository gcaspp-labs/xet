# Jornada paginacao-lancamentos-erro: PASSOU

Commit `8647c3b3ce0b99441e98c72c9f29561295702432`, início 2026-12-05T17:03:52.649Z, duração 2 s.

### Passos

1. ok: Preparar um setor com 11 chamados encerrados sem de-para (831 ms)
2. ok: O lote entra e o robô registra o erro de de-para em todos (35 ms)
3. ok: A página 1 mostra 10 dos 11 erros, com o rodapé do Painel (401 ms): `01-pagina-1-desktop.png`
4. ok: A página 2 mostra o último erro e fica no endereço (147 ms): `02-pagina-2-desktop.png`
5. ok: No celular os cartões paginam com o mesmo rodapé (87 ms): `03-pagina-2-celular.png`
6. ok: Tentar de novo esvazia a última página e a tela volta para a primeira (203 ms): `04-volta-para-pagina-1-celular.png`
7. ok: Estado final no banco (65 ms)

### Estado final observado

Lançamentos por estado:

```json
{
  "pending": 1,
  "failed": 10
}
```

Setor:

```json
"Setor 232649262"
```

Órgão:

```json
"Prefeitura 232650881"
```

Chamados:

```json
11
```
