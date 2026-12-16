# Jornada final-routes: PASSOU

Commit `e7add7b1b3de20fa2fe4ddba310e2f4b4f20bb4d`, início 2026-12-16T00:39:51.920Z, duração 7 s.

### Passos

1. ok: Preparar setor, um chamado encerrado e um ainda na fila (1265 ms)
2. ok: Os três endereços antigos mostram Não encontrado, com Voltar (1510 ms): `01-conversas.png`
3. ok: Um endereço desconhecido qualquer mostra Não encontrado, com Voltar (597 ms): `02-endereco-desconhecido.png`
4. ok: Chamado inexistente em /chamados/:id mostra Não encontrado, com Voltar (1197 ms): `03-chamado-inexistente.png`
5. ok: /chamados/:id de um chamado encerrado leva à ficha em /atendimentos/:id (626 ms): `04-encerrado-leva-a-ficha.png`
6. ok: Estado final: navegar pelos endereços não mudou nenhum chamado (171 ms)

### Estado final observado

Chamados do setor (banco):

```json
[
  {
    "status": "closed",
    "closure_type": "resolved"
  },
  {
    "status": "queued",
    "closure_type": null
  }
]
```
