# Jornada final-routes: PASSOU

Commit `ab6c99e4a400a6d4879700164ddff5fab969bf2b`, início 2026-12-16T01:35:20.953Z, duração 7 s.

### Passos

1. ok: Preparar setor, um chamado encerrado e um ainda na fila (1274 ms)
2. ok: Os três endereços antigos mostram Não encontrado, com Voltar (1675 ms): `01-conversas.png`
3. ok: Um endereço desconhecido qualquer mostra Não encontrado, com Voltar (629 ms): `02-endereco-desconhecido.png`
4. ok: Chamado inexistente em /chamados/:id mostra Não encontrado, com Voltar (1123 ms): `03-chamado-inexistente.png`
5. ok: /chamados/:id de um chamado encerrado leva à ficha em /atendimentos/:id (511 ms): `04-encerrado-leva-a-ficha.png`
6. ok: Estado final: navegar pelos endereços não mudou nenhum chamado (153 ms)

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
