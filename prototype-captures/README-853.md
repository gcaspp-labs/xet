# Protótipo #853 — Seletor de contato em tabela paginada

Descartável, não vai para a `develop`. Ajuste das telas existentes: as janelas **Novo chamado**,
**Enviar contato** e **cadastro de telefone** (Registrar atendimento avulso) passam a usar o mesmo
seletor de contato em tabela com filtro no cabeçalho e foto do perfil, no padrão aprovado da #837
(versão A) e com os filtros da #838 (Contatos).

- Branch: `prototype/853`, a partir da `develop`.
- Arquivo: `frontend/src/pages/Prototype853.tsx`, montado por `?prototype=853` no `App.tsx`.
- Tela: `http://localhost:5473/?prototype=853&janela=novo|enviar|telefone&perfil=atendente|admin&tema=claro|escuro`.
- Dados fictícios (30 contatos, 14 no setor Suporte Sistemas), 10 por página.
- Capturas de desktop em 1440x1000. No celular (largura menor que 760px) a janela mostra cartões
  com foto e o botão Filtros com a contagem; conferido no tamanho 390x844, sem captura no branch
  (as capturas do branch são só de desktop).

## O que a tela mostra

- **Versão única**, porque é ajuste de telas existentes. A janela alarga de 460px para
  **880px (até 92vw)** para caber a tabela; os campos do formulário e o rodapé continuam iguais.
- Colunas as mesmas de Contatos: **Contato** (foto do perfil + nome + telefone), **Órgão**
  (órgão + município · CNPJ) e **Setores e módulos**. Sem a coluna Ações: clicar na linha escolhe
  o contato (teclado: Tab e Enter/Espaço).
- **Foto do perfil** no lugar das iniciais quando há foto; contato com nome de telefone usa o ícone.
  O resumo do contato escolhido também mostra a foto e mantém o Trocar.
- A **busca geral** continua acima da tabela ("Nome, município, telefone ou CNPJ") e a barra
  antiga de filtros sai.
- **Filtro no cabeçalho** (padrão da versão A da #837): Contato só ordena; **Órgão** traz
  Município e Órgão no menu; **Setores e módulos** traz Setor e Módulo (sem ordenação). Funil
  destacado e cabeçalho em pílula quando a coluna tem filtro. OU dentro da lista, E entre listas,
  somando com a busca. Etiquetas com ✕ e **Limpar filtros** acima da tabela.
- **Abrir já no setor de quem usa**, com a etiqueta "Setor: …"; no administrador abre em todos.
  "Limpar filtros" mostra todos os setores.
- **Paginação** 10 / 20 / 50 / 100 no rodapé, começando em 10; mudar filtro, busca, ordem ou
  tamanho volta à página 1. Como é janela, o estado não vai para o endereço e recomeça ao abrir de
  novo. A tabela rola dentro do cartão com o cabeçalho fixo, então a paginação fica sempre visível.
- Regras de cada janela mantidas: contato sem telefone fica desabilitado em Novo chamado e
  Registrar atendimento avulso; Enviar contato só lista os contatos com telefone e não tem
  "Novo contato"; "Novo contato" continua em Novo chamado e Registrar atendimento avulso; Enviar
  contato mantém a prévia com Voltar antes de enviar.
- **Celular**: cartões com foto, botão **Filtros** com a contagem ao lado da busca, abrindo o
  painel com Ordenar por no topo, as mesmas listas em acordeão e Limpar filtros / Aplicar no rodapé.

## O menu da coluna

Empilhado: título, conteúdo do filtro (busca de valor + checkboxes), divisor, Ordenar (quando a
coluna ordena) e rodapé Limpar / Aplicar. Aplicar e Limpar aplicam só o filtro e fecham; Crescente
/ Decrescente mudam a ordem no clique, sem fechar o menu; a coluna que não é a ordenada abre sem
rádio marcado. Filtrar não reordena.

## Capturas

- [Novo chamado](853-01-novo-chamado.png) — abre no setor do atendente, com a etiqueta; foto,
  iniciais e o contato sem telefone desabilitado; paginação no rodapé.
- [Menu de Órgão](853-02-novo-menu-orgao.png) — Município e Órgão no mesmo menu, com Ordenar.
- [Menu de Setores e módulos](853-03-novo-menu-setores.png) — Setor e Módulo, sem ordenação.
- [Filtros aplicados](853-04-filtros-aplicados.png) — etiquetas de Setor e Município e Limpar filtros.
- [Novo chamado com o contato escolhido](853-05-novo-escolhido.png) — resumo com foto, Trocar e a
  mensagem.
- [Enviar contato](853-06-enviar-contato.png) — só contatos com telefone, sem Novo contato.
- [Enviar contato · prévia](853-07-enviar-preview.png) — a prévia de hoje, com Voltar.
- [Registrar atendimento avulso](853-08-telefone.png) — o mesmo seletor no campo Contato.
- [Administrador](853-09-admin.png) — abre em todos os setores, com o campo Setor no topo.
- [Tema escuro](853-10-escuro.png) — Setor e Módulo aplicados.
