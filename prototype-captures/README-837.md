# Protótipo #837 — Atendimentos com filtro e ordenação no cabeçalho

Descartável, não vai para a `develop`. Vale para a spec **#835** e é o padrão que as outras
tabelas de cadastro (#838 a #845) vão seguir.

**Versão aprovada:** A — um menu por coluna, com filtro e ordenação juntos (Laboratório,
14/12/2026). O protótipo guarda só ela.

- Branch: `prototype/837`, a partir da `develop`.
- Arquivo: `frontend/src/pages/Prototype837.tsx`, montado por `?prototype=837` no `App.tsx`.
- Tela: `http://localhost:5473/?prototype=837` (nesta pasta o frontend é o 5473).
- Dados fictícios, 34 atendimentos, 10 por página.
- Capturas de desktop em 1620x1100 (as dez colunas cabem inteiras) e do celular em 390x844.

## O que a tela mostra

- Um menu no cabeçalho de cada coluna de filtro; cada menu abre pelo nome da coluna.
- Funil no cabeçalho, **destacado** (pílula `accent-soft` com o funil em `accent-strong`) quando
  há filtro naquela coluna, e a coluna filtrada fica com o fundo da pílula.
- Acima da tabela: a busca geral, **uma etiqueta por filtro ativo** com `✕` e **Limpar filtros**.
  A barra de filtros de hoje (período, Canal, Setor, Responsável, Módulo, Assunto) sai; o período
  passa para o menu da coluna Data e o filtro **Canal deixa de existir**. O **Novo atendimento**
  vai para a ação da Topbar.
- Rodapé com **Por página 10 / 20 / 50 / 100**, começando em 10, sempre visível.
- No celular, botão **Filtros** com a contagem de ativos ao lado da busca, abrindo um painel com
  a ordenação no topo e as mesmas colunas em acordeão, com Limpar filtros e Aplicar no rodapé. A
  linha "Ordenar por" do painel é a escolha explícita de ordem e vale no Aplicar; só os filtros
  sozinhos não mexem na ordem.
- A seta de ordenação aparece **só na coluna ordenada**; isso devolve à tabela a largura que o
  funil ocupou, e as dez colunas cabem em 1620px.
- **Filtrar não reordena** (decisão de Laboratório, 14/12/2026): aplicar ou limpar um filtro deixa
  a lista na ordem em que estava. A ordem só muda quando a pessoa escolhe **Crescente** ou
  **Decrescente** no menu, e vale na hora; na coluna que não é a ordenada nenhum dos dois vem
  marcado.

## O menu da coluna (versão A)

Empilhado: título da coluna, o conteúdo do filtro (busca de valor com checkboxes, texto livre ou
período com datas), divisor, "Ordenar" com Crescente e Decrescente, e o rodapé Limpar / Aplicar.
Limpar aplica na hora e fecha; **Aplicar aplica só o filtro**, sem tocar na ordem. Crescente e
Decrescente mudam a ordem assim que são clicados, sem fechar o menu, e a coluna que não é a
ordenada abre com os dois botões desmarcados.

- [print da lista](837-01-A-lista.png) · [print do menu de Setor](837-02-A-menu-setor.png)
- [print das etiquetas](837-03-A-etiquetas.png) · [print do menu de Data](837-04-A-data.png)
- [print de Por página](837-05-A-rodape.png) · [print no tema escuro](837-06-A-escuro.png)

## Celular

- [print da lista com o botão Filtros e as etiquetas](837-07-celular-filtros.png)
- [print do painel com a coluna Setor aberta](837-08-celular-painel.png)
