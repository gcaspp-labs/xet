# Protótipo #886 — Status no legado na lista de Atendimentos

Coluna **Status no legado** da lista de Atendimentos: três versões para não empilhar etiqueta e
botões um embaixo do outro. Também tira o nº no legado e a data de baixo da etiqueta: eles viram
um detalhe que abre ao passar o mouse, focar ou clicar na etiqueta (no celular, ao tocar nela),
com o mesmo cartão do motivo do Erro. Descartável, fora da main.

## O que vale para as três versões

- **Lançado**: a célula mostra só a etiqueta; o detalhe traz "nº <número>" e a data ("Hoje HH:MM"
  no mesmo dia).
- **Lançado manualmente**: só a etiqueta (e a ação, se houver); o detalhe traz o nº (só quando
  houver), "Marcado por <nome>" e a data. Sem nº, a linha do nº não aparece.
- **Erro**: continua como hoje — a etiqueta abre o cartão "Motivo do erro" (no celular, o bloco
  embaixo). O detalhe de Lançado/Manual usa o mesmo cartão, com o título "Lançamento no legado" e
  visual neutro (no celular, bloco `success-soft`, em vez do `danger-soft` do Erro).
- **Não enviado, Na fila, Enviando, Não se aplica**: continua só a etiqueta.
- **Teclado/acessibilidade**: a etiqueta vira botão ("Lançado no legado, ver detalhes" /
  "Lançado manualmente no legado, ver detalhes"), com `aria-expanded` e `aria-describedby`
  apontando para o texto do detalhe, como no Erro. Esc, clique fora e tirar o mouse fecham.
- **Cabeçalho fixo**: a célula deixa de ter `z-10` (o cabeçalho sticky também é `z-10`); fica só
  `relative`, acima do link da linha e abaixo do cabeçalho. O cartão flutuante continua em
  `z-[70]`, por cima de tudo.
- **Celular**: os mesmos links abrem os cartões da lista (abaixo de 760px) e tocar na etiqueta
  mostra o detalhe embaixo dela. Para ver o celular no computador, use `&modo=celular`.

## As versões (`?variant=A|B|C`)

- **A · Etiqueta + menu ⋯** (proposta): a célula fica numa linha só — a etiqueta e um botão ⋯
  (32px). As ações (Colocar na fila, Tentar de novo, Lançado manualmente, Desfazer) ficam no menu
  ⋯, com o nome por escrito. É a linha mais baixa e serve para qualquer quantidade de ações, no
  computador e no celular. Custa um clique a mais para agir.
- **B · Etiqueta + ícones de ação**: numa linha só, a etiqueta e as ações como botões de ícone
  32px (com tooltip no computador e `aria-label`). É a mais compacta, de um clique. O ícone
  sozinho é menos óbvio, e no celular não tem tooltip para dizer o que cada ícone faz.
- **C · Etiqueta + botões lado a lado**: mantém os botões com texto de hoje, mas lado a lado numa
  linha só (Desfazer ao lado da etiqueta quando há uma ação só). Mantém as palavras visíveis e o
  clique direto; a célula fica um pouco mais larga e a linha alterna entre 1 e 2 alturas (a
  tabela precisa de ~1800px de janela para caber inteira).

## Parâmetros e links

`http://localhost:5473/?prototype=886&variant=A` (troque `A` por `B` ou `C`).
`&modo=celular` força os cartões; `&tema=escuro` e `&captura=1` (esconde a barra).

Links ao vivo (computador e celular):

- A: `http://gc-11.tail9dcef6.ts.net:5473/?prototype=886&variant=A`
- B: `http://gc-11.tail9dcef6.ts.net:5473/?prototype=886&variant=B`
- C: `http://gc-11.tail9dcef6.ts.net:5473/?prototype=886&variant=C`

## Como rodar

```bash
make dev-restart
```

Capturas (só computador, 1800×1000):

```bash
cd frontend && node shot886.mjs ../prototype-captures
```

## Capturas

- `886-A-desktop.png` — versão A: a tabela inteira (14 linhas), linha de uma altura só
- `886-A-detalhe-lancado.png` — A: detalhe do Lançado ao passar o mouse ("nº 88231 · Hoje 14:23")
- `886-A-detalhe-manual.png` — A: detalhe do Lançado manualmente ("nº", "Marcado por", data)
- `886-A-menu.png` — A: menu ⋯ aberto em Não enviado (Colocar na fila, Lançado manualmente)
- `886-A-rolagem.png` — A: tabela rolada; o cabeçalho fixo fica por cima da coluna
- `886-A-escuro.png` — A no tema escuro
- `886-B-desktop.png` — versão B: ações como ícones ao lado da etiqueta
- `886-B-detalhe.png` — B: detalhe do Lançado manualmente
- `886-B-tooltip.png` — B: tooltip do ícone "Tentar de novo"
- `886-C-desktop.png` — versão C: botões de texto lado a lado
- `886-C-detalhe.png` — C: detalhe do Lançado
