# Protótipo #923 — Atendimentos: cabeçalho, barra e setor do Ao vivo

Branch `prototype/923`, a partir da `develop`, em 16/12/2026. Dados fictícios.
Cobre a #923 (filha da spec #920): cabeçalho só com o título "Atendimentos", barra com busca,
etiquetas e o botão "Registrar atendimento" entre o Ao vivo e a tabela de atendimentos
realizados, filtro de Setor próprio do Ao vivo para o administrador e altura fixa de 5 linhas
nas três abas (Fila vazia, Em atendimento cheio, Pendentes paginada de 5 em 5).

Versão **A'** (A com o posicionamento de B), a única da branch: o `Topbar` deixa de ser uma
faixa com divisória e passa a ser o título no topo do conteúdo, padronizado em todas as telas
que usam o componente compartilhado:

- o título começa sempre a 30px do topo (16px no celular) e não há mais breadcrumb em nenhuma
  tela ("Helpdesk", "Cadastro", "Configurações" etc. saem);
- a ação ou filtro do cabeçalho (Setor de Chamados, Importar/Novo contato etc.) fica centrada
  na linha do título, sem aumentar a altura do cabeçalho (o botão é um pouco mais alto que a
  linha e transborda igual para cima e para baixo);
- o primeiro bloco de conteúdo começa sempre 16px depois do bloco do título (e do subtítulo,
  quando existe); no Chamado, o setor e o protocolo que ficavam no breadcrumb passam para a
  linha do telefone, abaixo do nome.

Em Atendimentos, a barra fica em duas linhas: busca à esquerda e "Registrar atendimento" à
direita; etiquetas e Limpar filtros embaixo. O Ao vivo tem altura fixa de 5 linhas nas três abas
e, para o administrador, o filtro "Setor do ao vivo" (salvo no `localStorage`, não mexe na tabela).

## Como abrir

```bash
make dev-restart
```

- Local: `http://localhost:5473/?prototype=923`
- Ao vivo: `http://gc-11.tail9dcef6.ts.net:5473/?prototype=923`
- Telas: `tela=atendimentos|chamados|chamado|contatos`
- Parâmetros: `aba=fila|atendimento|pendentes`, `setor=Tributos`, `filtros=1`,
  `perfil=atendente`, `tema=claro|escuro`.

## Capturas (computador, 1620×1000)

- Atendimentos: `923-A-atendimento-cheio.png`, `923-A-fila-vazia.png`, `923-A-pendentes.png`,
  `923-A-setor-tributos.png`, `923-A-pendentes-pagina-2.png`,
  `923-A-registrar-atendimento.png`, `923-A-escuro.png`, `923-A-atendente.png`.
- Outras telas com o Topbar compartilhado: `923-A-chamados.png`, `923-A-chamado.png`,
  `923-A-contatos.png`.

Para gerar de novo: `cd frontend && node shot923.mjs ../prototype-captures`.
