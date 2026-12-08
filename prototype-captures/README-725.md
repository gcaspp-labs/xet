# Protótipo #725 — nome do atendente no balão do chat de Chamados

Branch `prototype/725`, a partir da `develop`. Dados fictícios, só desktop. O protótipo é
descartável: a implementação reescreve a mudança a partir das capturas e do diff no componente.

## A pergunta

O balão de uma mensagem enviada pelo atendente no chat de **Chamados** mostra hoje duas
identificações: o nome do atendente numa linha acima do conteúdo (ex.: `Ana Paula Souza`) e o
apelido que o cliente vê no início do texto (`*Ana:*`). A proposta remove a primeira, exceto no
áudio enviado, que não leva apelido e mantém a linha (aprovado por Laboratório em 08/12/2026).

## O que muda

- Mensagens enviadas pelo atendente: sai a linha com o nome. O conteúdo continua com o apelido
  (`*Ana:*`) e o texto/legenda, exatamente como o cliente recebe.
- **Áudio enviado: mantém a linha com o nome.** O áudio não leva apelido no conteúdo, então sem
  a linha ficaria o único balão enviado sem identificação. Decisão de Laboratório em 08/12/2026.
- Citação, reações, horário, status (Enviando, Entregue, Lida), "· Editada" e os demais itens do
  balão não mudam.
- Mensagens recebidas do contato não mudam.
- "Enviada fora do sistema" continua: não é identificação do atendente, é o aviso de que a
  mensagem saiu pelo celular, fora do XET.
- A ficha de Atendimento encerrado (a mesma bolha, em estilo clássico, só leitura) fica como
  está: o escopo é o chat de Chamados.

## Estados

- `estado=conversa` (padrão): a proposta na conversa — texto, citação, "Enviada fora do sistema",
  reação e status.
- `estado=hoje`: a mesma conversa como está hoje, para comparar; o aviso tracejado no topo é só
  do protótipo.
- `estado=midia`: a proposta com imagem enviada (sem a linha, com legenda e apelido) e áudio
  enviado (com a linha do nome, já que não leva apelido).
- `estado=hoje-midia`: a mesma conversa de mídia como está hoje.
- `tema=claro|escuro`; `captura=1` esconde a barra do protótipo.

## Capturas (1440x1000)

- `725-01-proposta-conversa.png`
- `725-02-hoje-conversa.png`
- `725-03-proposta-midia.png`
- `725-04-hoje-midia.png`
- `725-05-proposta-escuro.png`

## Como abrir

```bash
cd frontend
npm run dev -- --port 5473
```

`http://localhost:5473/?prototype=725`
