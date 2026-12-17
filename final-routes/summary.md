# Jornada final-routes: PASSOU

Commit `6d49cd0f399ce3471667d79f107c2953181f2b01`, início 2026-12-17T00:42:58.030Z, duração 5 s.

### Passos

1. ok: Preparar setor, um chamado encerrado e um ainda na fila (834 ms)
2. ok: Os três endereços antigos mostram Não encontrado, com Voltar (1190 ms): `01-conversas.png`
3. ok: Um endereço desconhecido qualquer mostra Não encontrado, com Voltar (438 ms): `02-endereco-desconhecido.png`
4. ok: Chamado inexistente em /chamados/:id mostra Não encontrado, com Voltar (765 ms): `03-chamado-inexistente.png`
5. ok: /chamados/:id de um chamado encerrado leva à ficha em /atendimentos/:id (419 ms): `04-encerrado-leva-a-ficha.png`
6. ok: Estado final: navegar pelos endereços não mudou nenhum chamado (134 ms)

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
