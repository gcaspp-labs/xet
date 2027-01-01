# Jornada final-routes: PASSOU

Commit `d510426d6f5262fe8eb9eba99a7a35ef22944146`, início 2027-01-01T12:26:44.103Z, duração 3 s.

### Passos

1. ok: Preparar setor, um chamado encerrado e um ainda na fila (573 ms)
2. ok: Os três endereços antigos mostram Não encontrado, com Voltar (726 ms): `01-conversas.png`
3. ok: Um endereço desconhecido qualquer mostra Não encontrado, com Voltar (273 ms): `02-endereco-desconhecido.png`
4. ok: Chamado inexistente em /chamados/:id mostra Não encontrado, com Voltar (505 ms): `03-chamado-inexistente.png`
5. ok: /chamados/:id de um chamado encerrado leva à ficha em /atendimentos/:id (220 ms): `04-encerrado-leva-a-ficha.png`
6. ok: Estado final: navegar pelos endereços não mudou nenhum chamado (72 ms)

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
