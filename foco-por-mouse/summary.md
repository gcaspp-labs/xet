# Jornada foco-por-mouse: PASSOU

Commit `324f60158979ae25dd6f2a74a52c08a15e7082ce`, início 2026-12-14T16:47:58.671Z, duração 4 s.

### Passos

1. ok: Preparar setor conectado com um atendente (470 ms)
2. ok: Cadastrar órgão e contato com telefone no setor (223 ms)
3. ok: Mensagem do cliente chega à fila (42 ms)
4. ok: Atendente assume o chamado (148 ms)
5. ok: Atendente responde (204 ms)
6. ok: Abrir a edição pelo mouse deixa o campo focado, com o cursor no fim (572 ms): `01-edicao-por-mouse-cursor-no-fim.png`
7. ok: Cancelar a edição pelo mouse devolve o foco ao compositor (242 ms): `02-edicao-cancelada-foco-no-compositor.png`
8. ok: Abrir o envio de contato pelo mouse deixa a busca focada (518 ms): `03-envio-de-contato-busca-focada.png`
9. ok: Escolher o contato pelo mouse deixa a prévia focada (196 ms): `04-previa-por-mouse-com-foco.png`
10. ok: Voltar pelo mouse preserva a busca e foca a linha escolhida (216 ms): `05-volta-por-mouse-foco-na-linha.png`
11. ok: Cancelar o envio pelo mouse devolve o foco ao compositor (250 ms): `06-envio-cancelado-foco-no-compositor.png`
12. ok: Estado final no banco (141 ms)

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
    "body": "*Atendente1 878672393:*\nSegue a orientação",
    "edited_at": null,
    "origin": "agent"
  }
]
```
