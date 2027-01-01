# Jornada final-routes: PASSOU

Commit `3760223df12a2b06846106a439b2b36cc6e2b5db`, início 2027-01-01T02:28:40.485Z, duração 3 s.

### Passos

1. ok: Preparar setor, um chamado encerrado e um ainda na fila (548 ms)
2. ok: Os três endereços antigos mostram Não encontrado, com Voltar (709 ms): `01-conversas.png`
3. ok: Um endereço desconhecido qualquer mostra Não encontrado, com Voltar (246 ms): `02-endereco-desconhecido.png`
4. ok: Chamado inexistente em /chamados/:id mostra Não encontrado, com Voltar (526 ms): `03-chamado-inexistente.png`
5. ok: /chamados/:id de um chamado encerrado leva à ficha em /atendimentos/:id (233 ms): `04-encerrado-leva-a-ficha.png`
6. ok: Estado final: navegar pelos endereços não mudou nenhum chamado (73 ms)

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
