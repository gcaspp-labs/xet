# Jornada foco-por-mouse: PASSOU

Commit `dedec73c9f90ace60d6b1443ba1f25ff3ec56182`, início 2026-12-14T16:09:01.310Z, duração 5 s.

### Passos

1. ok: Preparar setor conectado com um atendente (661 ms)
2. ok: Cadastrar órgão e contato com telefone no setor (282 ms)
3. ok: Mensagem do cliente chega à fila (38 ms)
4. ok: Atendente assume o chamado (178 ms)
5. ok: Atendente responde (283 ms)
6. ok: Abrir a edição pelo mouse deixa o campo focado, com o cursor no fim (658 ms): `01-edicao-por-mouse-cursor-no-fim.png`
7. ok: Cancelar a edição pelo mouse devolve o foco ao compositor (300 ms): `02-edicao-cancelada-foco-no-compositor.png`
8. ok: Abrir o envio de contato pelo mouse deixa a busca focada (568 ms): `03-envio-de-contato-busca-focada.png`
9. ok: Escolher o contato pelo mouse deixa a prévia focada (261 ms): `04-previa-por-mouse-com-foco.png`
10. ok: Voltar pelo mouse preserva a busca e foca a linha escolhida (284 ms): `05-volta-por-mouse-foco-na-linha.png`
11. ok: Cancelar o envio pelo mouse devolve o foco ao compositor (268 ms): `06-envio-cancelado-foco-no-compositor.png`
12. ok: Estado final no banco (135 ms)

### Estado final observado

Mensagens do chamado:

```json
[
  {
    "body": "Bom dia, preciso de ajuda",
    "edited_at": null,
    "origin": "customer"
  },
  {
    "body": "*Atendente1 541310206:*\nSegue a orientação",
    "edited_at": null,
    "origin": "agent"
  }
]
```
