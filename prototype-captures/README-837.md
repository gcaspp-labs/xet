# Protótipo #837 — Atendimentos com filtro e ordenação no cabeçalho

Descartável, não vai para a `develop`. Vale para a spec **#835** e é o padrão que as outras
tabelas de cadastro (#838 a #845) vão seguir.

- Branch: `prototype/837`, a partir da `develop`.
- Arquivo: `frontend/src/pages/Prototype837.tsx`, montado por `?prototype=837` no `App.tsx`.
- Tela: `http://localhost:5473/?prototype=837&variant=A` (nesta pasta o frontend é o 5473).
- Dados fictícios, 34 atendimentos, 10 por página.

## O que a tela mostra

Em todas as versões:

- Um menu no cabeçalho de cada coluna de filtro; cada menu abre pelo botão da coluna.
- Funil no cabeçalho, **destacado** (pílula `accent-soft` com o funil em `accent-strong`) quando
  há filtro naquela coluna.
- Acima da tabela: a busca geral, **uma etiqueta por filtro ativo** com `✕` e **Limpar filtros**.
  A barra de filtros de hoje (período, Canal, Setor, Responsável, Módulo, Assunto) sai; o período
  passa para o menu da coluna Data e o filtro **Canal deixa de existir**.
- Rodapé com **Por página 10 / 20 / 50 / 100**, começando em 10, sempre visível.
- No celular, botão **Filtros** com a contagem de ativos ao lado da busca, abrindo um painel com
  a ordenação e as mesmas colunas em acordeão, com Limpar filtros e Aplicar no rodapé.
- A seta de ordenação aparece **só na coluna ordenada** (antes ela aparecia em todas); isso
  devolve à tabela a largura que o funil ocupou, e as dez colunas voltam a caber em 1620px.

## As três versões

### A — um menu, filtro e ordenação juntos (recomendada)

O menu empilhado: título da coluna, busca de valor, lista de checkboxes, divisor, "Ordenar" com
Crescente e Decrescente e o rodapé Limpar / Aplicar. É a leitura literal da spec — ordenar e
filtrar no mesmo lugar, uma decisão só.

- [print](prototype-captures/837-01-A-lista.png) da lista · [print do menu](prototype-captures/837-02-A-menu-setor.png)
- [print das etiquetas](prototype-captures/837-03-A-etiquetas.png) · [print do menu de Data](prototype-captures/837-04-A-data.png)
- [print do tamanho de página](prototype-captures/837-05-A-rodape.png) · [print no tema escuro](prototype-captures/837-11-escuro.png)

### B — menu com abas Filtrar e Ordenar

O mesmo menu em duas abas; abre em Filtrar e Ordenar é uma aba ao lado, com o Aplicar no rodapé
das duas. Fica mais curto para quem só quer filtrar e separa as duas decisões; em troca, ordenar
custa um clique a mais e a seta do cabeçalho não abre a ordenação.

- [print do menu](prototype-captures/837-06-B-menu.png) · [print da aba Ordenar](prototype-captures/837-07-B-ordenar.png)
- [print das etiquetas](prototype-captures/837-08-B-etiquetas.png)

### C — o nome ordena, o funil filtra

Dois alvos no cabeçalho: clicar no **nome** ordena direto, como hoje; o **funil** abre um menu só
de filtro, mais curto, sem a seção de ordenação. Mantém o costume de clicar no nome para ordenar;
em troca, a ordenação fica fora do menu (a spec fala em menu com ordenação e filtro).

- [print do cabeçalho](prototype-captures/837-09-C-cabecalho.png) · [print do menu](prototype-captures/837-10-C-menu.png)

## Celular

- [print da lista com o botão Filtros e as etiquetas](prototype-captures/837-12-celular-filtros.png)
- [print do painel com uma coluna aberta](prototype-captures/837-13-celular-painel.png)

## Decisões tomadas aqui

- **Novo atendimento** sai da barra de filtros e vai para a ação da Topbar (a barra fica só com
  busca, etiquetas e Limpar filtros, como a spec pede).
- A seta de ordenação fica só na coluna ordenada; a ação de ordenar mora no menu.
- Listas de valor sempre com busca, mesmo com poucos valores (a spec pede "checkbox e busca").
- O rodapé mostra o tamanho de página mesmo quando há uma página só.
- Limpar, dentro do menu, aplica na hora e fecha; Aplicar aplica filtro e ordenação.
- `✕` da etiqueta e Limpar filtros voltam à página 1, como mudar filtro, busca, ordem e tamanho.
