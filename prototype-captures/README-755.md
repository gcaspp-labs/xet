# Protótipo #755 — balão da mensagem em envio no chat de Chamados

Branch `prototype/755`, a partir da `develop`. Dados fictícios, só desktop. O protótipo é
descartável: a implementação reescreve a mudança a partir das capturas e do componente.

**Aprovado em 09/12/2026: A · Tinta suave, com o Reenviar B (ícone no canto).** O protótipo ficou
só com essa versão.

## A pergunta

Hoje o balão local (`outbox-…`) sai com a mesma cor do enviado, mas **sem** o apelido que o servidor
acrescenta (`*Ana:*`). Na confirmação o balão é remontado: aparece a linha em negrito, a mídia
recarrega e o balão cresce e pisca. O pedido é o balão sair já no formato final, com o texto e o
apelido em negrito, e mudar só a coloração entre enviando, enviada e falha. Vale para todos os
tipos (texto, imagem, documento e áudio) e o texto `· Enviando` / `· Falhou` continua no rodapé.

## O que o protótipo mostra

Um quadro único: as três colunas (Enviando, Enviada, Falhou) e as quatro linhas (texto, imagem com
legenda, documento e áudio). A mensagem é a **mesma** nas três colunas, com o apelido em negrito no
conteúdo; só muda a coloração.

- **Enviando:** fundo `accent-soft` com borda `primary`; rodapé `· Enviando`.
- **Enviada / Entregue / Lida:** `primary` com texto `primary-foreground`, a coloração normal de
  hoje; rodapé `· Entregue`.
- **Falhou:** fundo `danger-soft` com borda `danger`; rodapé `· Falhou` e o ícone de Reenviar no
  canto direito do rodapé. O balão **não cresce**: o motivo (“Sem conexão com o servidor.”) aparece
  ao passar o mouse ou tocar (e com foco de teclado).

Nenhum estado muda o formato: mesmo padding, mesma borda de 1px, mesmo raio e a mesma largura. O
áudio enviado mantém a linha com o nome do atendente, decisão da #725 (o áudio não leva apelido no
conteúdo). O documento e o player se adaptam ao fundo do estado: quando o balão não é o `primary`,
o cartão do documento e o player usam `card`/`muted` com borda `line-soft`, em vez do branco
translúcido de hoje.

## Capturas (1440x1300, só desktop)

- `755-01-aprovado-claro.png` — versão aprovada, tema claro.
- `755-02-aprovado-escuro.png` — versão aprovada, tema escuro.
- `755-03-aprovado-dica-claro.png` — tema claro com o motivo do Reenviar aberto (texto).
- `755-04-aprovado-dica-escuro.png` — tema escuro com o motivo do Reenviar aberto (texto).

## Como abrir

```bash
cd frontend
npm run dev -- --port 5473
```

`http://localhost:5473/?prototype=755`

Parâmetros: `tema=claro|escuro`, `captura=1` (esconde a barra) e `dica=1` (abre o motivo do ícone
na captura). A barra do rodapé troca o tema.
