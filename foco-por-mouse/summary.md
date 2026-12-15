# Jornada foco-por-mouse: PASSOU

Commit `11ec2213de21ba61de94b7821ed8a85f3f894893`, início 2026-12-15T01:15:53.735Z, duração 4 s.

### Passos

1. ok: Preparar setor conectado com um atendente (440 ms)
2. ok: Cadastrar órgão e contato com telefone no setor (205 ms)
3. ok: Mensagem do cliente chega à fila (19 ms)
4. ok: Atendente assume o chamado (214 ms)
5. ok: Atendente responde (142 ms)
6. ok: Abrir a edição pelo mouse deixa o campo focado, com o cursor no fim (577 ms): `01-edicao-por-mouse-cursor-no-fim.png`
7. ok: Cancelar a edição pelo mouse devolve o foco ao compositor (219 ms): `02-edicao-cancelada-foco-no-compositor.png`
8. ok: Abrir o envio de contato pelo mouse deixa a busca focada (511 ms): `03-envio-de-contato-busca-focada.png`
9. ok: Escolher o contato pelo mouse deixa a prévia focada (266 ms): `04-previa-por-mouse-com-foco.png`
10. ok: Voltar pelo mouse preserva a busca e foca a linha escolhida (205 ms): `05-volta-por-mouse-foco-na-linha.png`
11. ok: Cancelar o envio pelo mouse devolve o foco ao compositor (178 ms): `06-envio-cancelado-foco-no-compositor.png`
12. ok: Estado final no banco (137 ms)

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
    "body": "*Atendente1 353736092:*\nSegue a orientação",
    "edited_at": null,
    "origin": "agent"
  }
]
```
