# Protótipo #721 — Contatos responsivo e Novo chamado pela linha (spec #718)

Branch `prototype/721`, a partir da `main` (`237cc51`), em 08/12/2026. Dados fictícios.
Responde às decisões da origem #717 e da spec #718: a lista de Contatos deixa de exigir rolagem
horizontal para chegar às ações; o órgão ganha "município · CNPJ" abaixo do nome; cada linha
ganha **Novo chamado**, que abre a janela existente com o contato já escolhido.

## Como abrir

```bash
cd frontend
npm run dev -- --port 5721
```

`http://localhost:5721/contatos?prototype=721` e use a barra do rodapé. Parâmetros diretos:

`?prototype=721&variante=A|B|C&tela=lista|novo|chamado&estado=normal|ja-aberto|atendente|admin|admin-escolhido|sem-telefone|surgiu|sucesso|aberto&tema=claro|escuro&captura=1&contato=<id>`

`captura=1` esconde a barra de controle. As capturas foram feitas com `frontend/shot721.mjs`
(Playwright), em desktop 1440x1000, limite da tabela 1080x900 e celular 390x844.

## As três variantes da lista

- **A — tabela com as ações à direita** (`721-01`, `721-02`, `721-03`): a proposta do Laboratório
  levada ao pé da letra. Quatro colunas com largura fixa, o órgão com o nome em cima e
  "município · CNPJ" embaixo, textos quebrando linha. As três ações ficam na última coluna; em
  janela abaixo de 1280px elas se dividem em duas linhas (Novo chamado / Histórico e Editar),
  sempre à vista. Sem rolagem horizontal em nenhuma largura.
- **B — tabela com as ações junto ao nome** (`721-04`, `721-05`, `721-06`): o nome do contato e
  as três ações na mesma célula, lado a lado (ou uma linha abaixo quando aperta). Depois, órgão e
  setores/módulos. É a que mantém a distância entre o nome e os botões pequena em qualquer
  largura, sem esconder nada em menu.
- **C — cartões em qualquer largura** (`721-07`, `721-08`): a mesma ficha do celular no
  computador, em uma coluna, sem cabeçalho de coluna; a ordem sai de uma barra "Ordenar por".
  Nome e ações juntos, dados do contato abaixo.

**Ponto de troca entre tabela e cartões: 1080px de janela** (A e B). É a menor largura em que as
colunas cabem sem rolagem horizontal com a barra lateral (258px) e o recuo da página (60px); em
1079px a tela já mostra os cartões (`721-10`). A C é cartão em qualquer largura.

**Recomendação: B.** Mantém a tabela que as pessoas já conhecem, com o cabeçalho que ordena, e
resolve o pedido original — buscar o contato e clicar na ação sem arrastar — com o nome e os
botões na mesma célula. A A resolve a rolagem, mas deixa o nome e as ações a até 700px de
distância em tela larga. A C é a mais simples de ler, mas perde o cabeçalho de coluna e fica
mais alta por página.

## A janela Novo chamado

- `721-11` e `721-12` — atendente/supervisor: o contato já vem escolhido, o resumo com telefone e
  órgão, o campo da mensagem e **Enviar**. Sai pelo setor de quem iniciou, sem campo de setor.
- `721-13` — administrador: o campo **Setor** aparece primeiro, com "Escolha um setor" (só ativos)
  e obrigatório; **Enviar** fica desligado até a escolha. Não herda o filtro de setor de Contatos.
- `721-14` — administrador com o setor escolhido: o contato continua o mesmo; trocar o setor
  mantém o contato (decisão da spec #718).
- `721-15` — contato sem telefone: a ação abre a janela só com o aviso "Este contato não tem
  telefone. Cadastre o telefone no contato para iniciar o chamado." e **Fechar**; nenhum chamado
  é criado.
- `721-16` — chamado surgiu enquanto a mensagem era escrita: aviso no topo, a mensagem não é
  enviada e o rodapé vira **Abrir chamado**.
- `721-18` — **Trocar** volta à busca de contato dentro da própria janela.

Depois de enviar, a tela abre o chamado em Chamados com a primeira mensagem na conversa
(`721-19`, `721-20`). Se já havia chamado aberto no setor — inclusive o surgido durante a escrita
—, o aviso aparece e a tela vai para o chamado existente sem enviar mensagem (`721-21`, `721-22`).

## O que fica como hoje

Busca, filtros, paginação de 20 em 20, ordenação e endereço da tela. Histórico e Editar. A janela
bloqueada (sem X; Esc e clique fora não fecham). A entrada Novo chamado de Chamados. No celular,
o cabeçalho continua como hoje: as duas ações comprimem o título de Contatos na Topbar — fora do
escopo deste ticket.
