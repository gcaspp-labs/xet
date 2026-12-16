# Protótipo #923 — Atendimentos: cabeçalho, barra e setor do Ao vivo

Branch `prototype/923`, a partir da `develop`, em 16/12/2026. Dados fictícios.
Cobre a #923 (filha da spec #920): cabeçalho só com o título "Atendimentos", barra com busca,
etiquetas e o botão "Registrar atendimento" entre o Ao vivo e a tabela de atendimentos
realizados, filtro de Setor próprio do Ao vivo para o administrador e altura fixa de 5 linhas
nas três abas (Fila vazia, Em atendimento cheio, Pendentes paginada de 5 em 5).

São **três versões** (`?variant=A|B|C`), que mudam o tratamento do cabeçalho e a disposição da
barra:

- **A · Faixa enxuta (recomendada)** — Topbar como nas outras telas, só com o título, sem
  breadcrumb e sem ação na faixa; divisória fina e alinhada ao conteúdo. Barra em duas linhas:
  busca à esquerda e "Registrar atendimento" à direita; etiquetas e Limpar filtros embaixo.
- **B · Título no conteúdo** — sem faixa nem divisória: "Atendimentos" grande no topo do
  conteúdo, integrado a ele. Barra numa linha só: busca, etiquetas e o botão à direita.
- **C · Faixa compacta** — faixa mais baixa, título menor com filete accent à esquerda e
  divisória fina; a barra vira um painel contornado entre o Ao vivo e a tabela.

Em todas:

- **Ao vivo com altura fixa de 5 linhas**: o cartão tem a mesma altura nas três abas, com a
  Fila vazia, Em atendimento cheio, Pendentes (5 por página, contagem total na aba) ou aviso de
  erro. A paginação fica sempre visível e o link "Ver todos os pendentes em Chamados" aparece só
  em Pendentes, reservando a mesma altura nas outras abas.
- **Filtro de Setor do Ao vivo** (só administrador): seletor "Setor do ao vivo" começando em
  "Todos os setores"; escolhido um setor, as três abas recortam e o setor some das linhas;
  a escolha fica no `localStorage` e mudá-la volta as abas à página 1. Não mexe na tabela de
  realizados.
- **Barra acima da tabela**: busca "Buscar chamados", etiquetas de filtro com "Limpar filtros"
  e o botão "Registrar atendimento" (abre a janela de registrar atendimento avulso, simulada aqui).

## Como abrir

```bash
make dev-restart
```

- Local: `http://localhost:5473/?prototype=923&variant=A` (troque `variant=A|B|C`)
- Ao vivo: `http://gc-11.tail9dcef6.ts.net:5473/?prototype=923&variant=A` (troque `variant=A|B|C`)
- Parâmetros: `aba=fila|atendimento|pendentes`, `setor=Tributos`, `filtros=1`,
  `perfil=atendente`, `tema=claro|escuro`, `captura=1`.

## Capturas (computador, 1620×1000)

- Cada versão: `923-A-atendimento-cheio.png`, `923-A-fila-vazia.png`, `923-A-pendentes.png`,
  `923-A-setor-tributos.png` (e o mesmo para B e C).
- Extras da A: `923-A-pendentes-pagina-2.png`, `923-A-registrar-atendimento.png`,
  `923-A-escuro.png`, `923-A-atendente.png` (sem o filtro de Setor do Ao vivo).

Para gerar de novo: `cd frontend && node shot923.mjs ../prototype-captures`.
