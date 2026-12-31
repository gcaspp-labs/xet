# Jornada final-routes: PASSOU

Commit `f35c6c176190e0e8ed921146275143267ee4caa4`, início 2026-12-31T20:39:00.019Z, duração 3 s.

### Passos

1. ok: Preparar setor, um chamado encerrado e um ainda na fila (513 ms)
2. ok: Os três endereços antigos mostram Não encontrado, com Voltar (696 ms): `01-conversas.png`
3. ok: Um endereço desconhecido qualquer mostra Não encontrado, com Voltar (254 ms): `02-endereco-desconhecido.png`
4. ok: Chamado inexistente em /chamados/:id mostra Não encontrado, com Voltar (506 ms): `03-chamado-inexistente.png`
5. ok: /chamados/:id de um chamado encerrado leva à ficha em /atendimentos/:id (232 ms): `04-encerrado-leva-a-ficha.png`
6. ok: Estado final: navegar pelos endereços não mudou nenhum chamado (74 ms)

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
