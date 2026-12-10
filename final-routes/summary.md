# Jornada final-routes: PASSOU

Commit `e553a4a53e3fcf72d8b393beeb35ce132e7a3295`, início 2026-12-10T15:28:10.323Z, duração 5 s.

### Passos

1. ok: Preparar setor, um chamado encerrado e um ainda na fila (1373 ms)
2. ok: Os três endereços antigos mostram Não encontrado, com Voltar (1265 ms): `01-conversas.png`
3. ok: Um endereço desconhecido qualquer mostra Não encontrado, com Voltar (444 ms): `02-endereco-desconhecido.png`
4. ok: Chamado inexistente em /chamados/:id mostra Não encontrado, com Voltar (723 ms): `03-chamado-inexistente.png`
5. ok: /chamados/:id de um chamado encerrado leva à ficha em /atendimentos/:id (359 ms): `04-encerrado-leva-a-ficha.png`
6. ok: Estado final: navegar pelos endereços não mudou nenhum chamado (207 ms)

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
