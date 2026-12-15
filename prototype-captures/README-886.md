# Protótipo #886 — Status no legado na lista de Atendimentos

Coluna **Status no legado** da lista de Atendimentos: versão **A (etiqueta + menu ⋯)** aprovada
pelo Laboratório em 15/12/2026, sem mudanças. A célula fica numa linha só, sem empilhar etiqueta
e botões. Também tira o nº no legado e a data de baixo da etiqueta: eles viram um detalhe que abre
ao passar o mouse, focar ou clicar na etiqueta (no celular, ao tocar nela), com o mesmo cartão do
motivo do Erro. Descartável, fora da main.

## O que vale

- **Lançado**: a célula mostra só a etiqueta; o detalhe traz "nº <número>" e a data ("Hoje HH:MM"
  no mesmo dia).
- **Lançado manualmente**: só a etiqueta (e o menu ⋯, se houver ação Desfazer); o detalhe traz o
  nº (só quando houver), "Marcado por <nome>" e a data. Sem nº, a linha do nº não aparece.
- **Erro**: continua como hoje — a etiqueta abre o cartão "Motivo do erro" (no celular, o bloco
  embaixo). O detalhe de Lançado/Manual usa o mesmo cartão, com o título "Lançamento no legado" e
  visual neutro (no celular, bloco `success-soft`, em vez do `danger-soft` do Erro).
- **Não enviado, Na fila, Enviando, Não se aplica**: continua só a etiqueta.
- **Ações no menu ⋯** (32px, com o nome por escrito): Colocar na fila, Tentar de novo, Lançado
  manualmente, Desfazer.
- **Teclado/acessibilidade**: a etiqueta vira botão ("Lançado no legado, ver detalhes" /
  "Lançado manualmente no legado, ver detalhes"), com `aria-expanded` e `aria-describedby`
  apontando para o texto do detalhe, como no Erro. Esc, clique fora e tirar o mouse fecham.
- **Cabeçalho fixo**: a célula deixa de ter `z-10` (o cabeçalho sticky também é `z-10`); fica só
  `relative`, acima do link da linha e abaixo do cabeçalho. O cartão flutuante continua em
  `z-[70]`, por cima de tudo.
- **Celular**: os mesmos links abrem os cartões da lista (abaixo de 760px) e tocar na etiqueta
  mostra o detalhe embaixo dela. Para ver o celular no computador, use `&modo=celular`.

## Links

- Ao vivo (computador e celular): `http://gc-11.tail9dcef6.ts.net:5473/?prototype=886`
- Local: `http://localhost:5473/?prototype=886`
- `&modo=celular` força os cartões; `&tema=escuro` muda o tema.

## Como rodar

```bash
make dev-restart
```

Capturas (só computador, 1800×1000):

```bash
cd frontend && node shot886.mjs ../prototype-captures
```

## Capturas

- `886-A-desktop.png` — a tabela inteira (18 linhas), linha de uma altura só
- `886-A-detalhe-lancado.png` — detalhe do Lançado ao passar o mouse ("nº 88231 · Hoje 14:23")
- `886-A-detalhe-manual.png` — detalhe do Lançado manualmente ("nº", "Marcado por", data)
- `886-A-menu.png` — menu ⋯ aberto em Não enviado (Colocar na fila, Lançado manualmente)
- `886-A-rolagem.png` — tabela rolada; o cabeçalho fixo fica por cima da coluna
- `886-A-escuro.png` — tema escuro
