# Jornada foco-por-mouse: PASSOU

Commit `5e78e3f0579b08fcc00ef86833118cdefe91420c`, início 2026-12-12T15:49:24.802Z, duração 2 s.

### Passos

1. ok: Preparar setor conectado com um atendente (273 ms)
2. ok: Cadastrar órgão e contato com telefone no setor (107 ms)
3. ok: Mensagem do cliente chega à fila (9 ms)
4. ok: Atendente assume o chamado (105 ms)
5. ok: Atendente responde (112 ms)
6. ok: Abrir a edição pelo mouse deixa o campo focado, com o cursor no fim (395 ms): `01-edicao-por-mouse-cursor-no-fim.png`
7. ok: Cancelar a edição pelo mouse devolve o foco ao compositor (69 ms)
8. ok: Abrir o envio de contato pelo mouse (270 ms)
9. ok: Escolher o contato pelo mouse deixa a prévia focada (127 ms): `02-previa-por-mouse-com-foco.png`
10. ok: Voltar pelo mouse devolve a busca com o foco na linha escolhida (118 ms): `03-volta-por-mouse-foco-na-linha.png`
11. ok: Cancelar o envio pelo mouse devolve o foco ao compositor (59 ms)
12. ok: Estado final no banco (72 ms)

### Estado final observado

Mensagem enviada intacta após cancelar a edição:

```json
1
```
