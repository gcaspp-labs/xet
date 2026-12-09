# Protótipo #755 — balão da mensagem em envio no chat de Chamados

Branch `prototype/755`, a partir da `develop`. Dados fictícios, só desktop. O protótipo é
descartável: a implementação reescreve a mudança a partir das capturas e do componente.

## A pergunta

Hoje o balão local (`outbox-…`) sai com a mesma cor do enviado, mas **sem** o apelido que o servidor
acrescenta (`*Ana:*`). Na confirmação o balão é remontado: aparece a linha em negrito, a mídia
recarrega e o balão cresce e pisca. O pedido é o balão sair já no formato final, com o texto e o
apelido em negrito, e mudar só a coloração entre enviando, enviada e falha. Vale para todos os
tipos (texto, imagem, documento e áudio) e o texto `· Enviando` / `· Falhou` continua no rodapé. Na
falha, o Reenviar tem duas posições para escolher.

## O que o protótipo mostra

Um quadro único por versão: as três colunas (Enviando, Enviada, Falhou) e as quatro linhas (texto,
imagem com legenda, documento e áudio). A mensagem é a **mesma** nas três colunas, com o apelido em
negrito no conteúdo; só muda a coloração. Na coluna Enviada aparece a coloração normal de hoje;
Enviada, Entregue e Lida usam o mesmo visual, e o rodapé do exemplo diz `· Entregue`.

O áudio enviado mantém a linha com o nome do atendente, decisão da #725 (o áudio não leva apelido no
conteúdo). O documento e o player se adaptam ao fundo de cada estado: quando o balão não é o
`primary`, o cartão do documento e o player usam `card`/`muted` com borda `line-soft`, em vez do
branco translúcido de hoje.

Nenhum estado muda o formato: mesmo padding, mesma borda de 1px, mesmo raio e a mesma largura. A
única diferença de tamanho é a linha do motivo na falha com o Reenviar A, que é o permitido.

Na versão B, o horário, o `· Enviando`/`· Falhou` e o motivo usam o `ink` em vez do `ink-soft`/`danger`:
sobre a tinta translúcida de 20% e 15%, o cinza-soft e o vermelho ficam abaixo de 4,5:1 no tema claro.
A falha continua indicada pela cor da borda e do fundo e pela palavra `Falhou`.

## Versões

- **A · Tinta suave** (recomendada): enviando fica `accent-soft` com borda `primary`; falha fica
  `danger-soft` com borda `danger`. É a mais legível e a que mais parece "um balão enviado que
  ainda não confirmou", sem apagar o texto.
- **B · Translúcido**: enviando é o próprio `primary` com 20% de tinta; falha é o `danger` com 15%.
  Fica entre o fosco cheio e o balão normal; o texto continua no `ink` cheio.
- **C · Contorno**: sem preenchimento, fundo do cartão com a borda `primary`; falha com a borda
  `danger`. É o mais discreto, mas o balão perde a identidade de "enviado" até confirmar e fica
  próximo de uma mensagem recebida.

## Reenviar na falha

- **A · linha com motivo**: o balão cresce uma linha só na falha, com o motivo em `danger` e o
  botão Reenviar (`outline`), como hoje.
- **B · ícone no canto** (recomendada): um ícone de reenviar no canto direito do rodapé, na mesma
  linha de `· Falhou`. O balão não cresce; o motivo aparece ao passar o mouse ou tocar. Nas
  capturas com `reenviar=B`, a legenda embaixo do quadro mostra a frase do tooltip.

A recomendação é **A + Reenviar B**: o fosco com tinta suave e a falha sem crescer, que é a intenção
descrita pelo Laboratório ("o balão não mudar de tamanho, um ícone só no canto e mudar a cor/borda").

## Capturas (1440x1300, só desktop)

As capturas usam 1300 de altura para caber o quadro com os quatro tipos de mensagem; a largura é
1440.

- `755-01-A-claro.png` — A, claro, Reenviar A.
- `755-02-A-escuro.png` — A, escuro, Reenviar A.
- `755-03-B-claro.png` — B, claro, Reenviar A.
- `755-04-B-escuro.png` — B, escuro, Reenviar A.
- `755-05-C-claro.png` — C, claro, Reenviar A.
- `755-06-C-escuro.png` — C, escuro, Reenviar A.
- `755-07-A-reenviar-icone-claro.png` — A, claro, Reenviar B.
- `755-08-A-reenviar-icone-escuro.png` — A, escuro, Reenviar B.
- `755-09-B-reenviar-icone-claro.png` — B, claro, Reenviar B.
- `755-10-B-reenviar-icone-escuro.png` — B, escuro, Reenviar B.
- `755-11-C-reenviar-icone-claro.png` — C, claro, Reenviar B.
- `755-12-C-reenviar-icone-escuro.png` — C, escuro, Reenviar B.

## Como abrir

```bash
cd frontend
npm run dev -- --port 5473
```

`http://localhost:5473/?prototype=755`

Parâmetros: `variant=A|B|C`, `reenviar=A|B`, `tema=claro|escuro`, `captura=1` (esconde a barra) e
`dica=1` (abre o motivo do ícone na captura). A barra do rodapé troca a versão, a posição do
Reenviar e o tema; as setas do teclado trocam a versão.
