# Protótipo #792 — Gráficos Volume e Atendimentos por atendente no Dashboard

Branch `prototype/792`, a partir da `develop` (`6b68d72`), em 10/12/2026. Dados fictícios.
Cobre a #792 (filha da spec #789, rodadas 5 e 6): os gráficos Volume e o anel Atendimentos por
atendente acima da tabela por atendente, dentro da seção "No período", para supervisor e
administrador, com os estados vazio e "Não se aplica ao filtro". Não cobre a tela do atendente
(é a #793). O gráfico Espera por hora saiu na rodada 5 e não está mais aqui.

**Versão escolhida por Laboratório em 10/12/2026:** A, dois cartões lado a lado, com o anel
Atendimentos por atendente à esquerda e o Volume à direita. A escolha anterior pela B (painel
único, gráficos empilhados) foi um engano e não vale. O protótipo ficou só com a A; a B e a C
(painel com abas) foram descartadas.

## Como abrir

```bash
cd frontend
npm run dev -- --port 5473
```

`http://localhost:5473/?prototype=792` — a barra do rodapé troca o período, o estado, o perfil,
o tema e o tamanho do texto. Parâmetros diretos:

`?prototype=792&periodo=hoje|7d|30d&estado=normal|filtro|vazio&perfil=admin|supervisor&tema=claro|escuro&texto=normal|maior&captura=1`

`captura=1` esconde a barra de controle. As capturas de computador usam 1440 de largura; as de
celular, 390, porque o aceite da #792 pede a tela legível no celular, inclusive com o texto
"Maior" (esta é a exceção à regra de captura só no computador).

## Desenho proposto

Dois cartões lado a lado dentro da seção "No período": o anel Atendimentos por atendente à
esquerda, com a legenda em uma coluna ao lado do anel, e o Volume à direita. No celular os
cartões empilham nessa mesma ordem, o anel primeiro.

- **Volume**: barras agrupadas, Entraram em `--accent` (o `primary`) e Saíram em `--ink-faint`,
  com legenda de quadradinho e palavra. Por dia em 7 dias, 30 dias e Datas; por hora em "Hoje".
  Eixo com quatro intervalos arredondados, linha de base e grade em `--line-soft`. Em 30 dias os
  rótulos aparecem a cada 5 dias e no último; no celular, dia e hora alternam o rótulo para não
  encavalar, inclusive no texto "Maior".
- **Atendimentos por atendente (anel)**: um anel com o total no meio e uma fatia por pessoa com
  os Encerrados dela no período (mesmo número da coluna Encerrados da tabela), mais a fatia
  **Não finalizados** (chamados que chegaram no período e seguem na fila, em atendimento ou
  pendentes), em `--warning`. A legenda ao lado é o rótulo de cada fatia: quadradinho da cor,
  nome, quantidade e porcentagem — sem depender de passar o mouse. As porcentagens são
  arredondadas para inteiro e sempre somam 100%.
- **Cores das fatias**: uma rampa de um tom só, tirada do `--accent` com `color-mix` sobre o
  `--surface` (100%, 87%, 75%, 63%, 53%, 43%, 35%, 29%), do maior para o menor. "Outros" usa
  `--ink-faint` e "Não finalizados", `--warning`. Tudo token, nada de cor fixa; a rampa acompanha
  o tema claro e o escuro.
- **Mais de 8 atendentes**: ficam os 8 que mais encerraram e o resto vira a fatia **Outros**, com
  os nomes na nota abaixo do anel; a lista completa continua na tabela. Na visão de todos os
  setores, cada pessoa é uma pessoa em um setor, como na tabela: se dois atendentes têm o mesmo
  nome, a legenda mostra **Nome · Setor** nas duas fatias (estado `?duplo=1`, captura `792-10`).
- **Sem biblioteca de gráficos**: o anel é um SVG com `stroke-dasharray` e o Volume são barras em
  CSS, tudo sobre os tokens. Atende a preferência da spec ("se o protótipo resolver com SVG
  próprio, melhor"); a decisão final de biblioteca fica com quem implementar.

## Estados

- **Com dados**: 7 dias, 30 dias e "Hoje" (Volume por hora e o anel com o total do dia);
  administrador (todos os setores, com a fatia Outros) e supervisor (Suporte Sistemas, sem o
  filtro de setor).
- **Nomes iguais**: `?duplo=1` acrescenta uma segunda "Ana Paula Souza", de Ouvidoria, para
  mostrar a legenda com o setor nas duas fatias.
- **Com filtro**: atendente Ana Paula Souza ativo; cada gráfico mostra "—", "Não se aplica ao
  filtro" e a explicação "Os gráficos são uma visão do setor. Atendente, módulo e canal não
  entram neles." O desenho some, o cabeçalho continua.
- **Vazio**: período de datas 01/11 a 02/11/2026; Volume mostra "Nenhum chamado no período. O
  gráfico aparece quando houver movimento." e o anel, "Nenhum atendimento encerrado ou não
  finalizado no período. O anel aparece quando houver movimento."
- A seção **Agora** aparece recolhida no protótipo, porque o assunto aqui é "No período". As
  listas e os pendentes dela são da #793 e seguem como estão hoje.

## Celular

- Em 390px os cartões empilham com o anel primeiro e o Volume depois, e a página não rola de
  lado (conferido também com o texto em "Maior"). O anel fica centralizado e a legenda ocupa a
  largura do cartão, em uma coluna.
- A tabela por atendente continua rolando dentro do próprio cartão, como hoje; o que não rola é a
  página.

## Capturas

Computador, 1440 de largura:

- `792-01-7d` — 7 dias, administrador.
- `792-02-hoje` — período Hoje, Volume por hora e o anel com o total do dia.
- `792-03-30d` — 30 dias (30 pares de barras, rótulos a cada 5 dias).
- `792-04-filtro` — filtro de atendente ativo, "Não se aplica ao filtro" nos dois gráficos.
- `792-05-vazio` — período sem chamado, avisos de vazio.
- `792-06-supervisor` — supervisor: sem filtro de setor, tabela e anel só do setor.
- `792-07-escuro` — tema escuro.
- `792-10-duplo` — dois atendentes com o mesmo nome: a legenda mostra o setor (`?duplo=1`).

Celular, 390 de largura:

- `792-08-celular` — a seção "No período" inteira.
- `792-09-celular-maior` — com o texto em "Maior" (130%).
