# Jornada foco-por-mouse: PASSOU

Commit `b25937fa6b5f4ab5b6fc626fbeb25d8aa53158a0`, início 2026-12-15T12:26:59.075Z, duração 6 s.

### Passos

1. ok: Preparar setor conectado com um atendente (635 ms)
2. ok: Cadastrar órgão e contato com telefone no setor (270 ms)
3. ok: Mensagem do cliente chega à fila (35 ms)
4. ok: Atendente assume o chamado (132 ms)
5. ok: Atendente responde (261 ms)
6. ok: Abrir a edição pelo mouse deixa o campo focado, com o cursor no fim (666 ms): `01-edicao-por-mouse-cursor-no-fim.png`
7. ok: Cancelar a edição pelo mouse devolve o foco ao compositor (324 ms): `02-edicao-cancelada-foco-no-compositor.png`
8. ok: Abrir o envio de contato pelo mouse deixa a busca focada (652 ms): `03-envio-de-contato-busca-focada.png`
9. ok: Escolher o contato pelo mouse deixa a prévia focada (280 ms): `04-previa-por-mouse-com-foco.png`
10. ok: Voltar pelo mouse preserva a busca e foca a linha escolhida (351 ms): `05-volta-por-mouse-foco-na-linha.png`
11. ok: Cancelar o envio pelo mouse devolve o foco ao compositor (278 ms): `06-envio-cancelado-foco-no-compositor.png`
12. ok: Estado final no banco (189 ms)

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
    "body": "*Atendente1 619076658:*\nSegue a orientação",
    "edited_at": null,
    "origin": "agent"
  }
]
```
