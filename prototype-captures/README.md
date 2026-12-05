# Protótipo #652 — vários lançamentos no 4R

Branch `prototype/652`, a partir da `main` (a3b4c38), commit `735b4cc`. Dados fictícios.

## Como abrir

```bash
cd frontend
npm run dev -- --port 5652
```

`http://localhost:5652/atendimentos?prototype=652` e escolha a tela e o cenário na barra do
rodapé. Os parâmetros também funcionam direto:

`?prototype=652&tela=ficha|lista|encerrar|telefone|corrigir|lote&cenario=misto|todos|enviando&perfil=supervisor|administrador|atendente&lancamentos=1|2|3&validar=0|1&pausa=0|1&mesclar=0|1&dialogo=0|1&tema=claro|escuro&captura=1`

`captura=1` esconde a barra de controle. As capturas foram feitas com `frontend/shot652.mjs`
(Playwright), em desktop 1440x1000 e celular 390x844.

## O que cada captura mostra

### Encerramento

- `652-01-encerrar-1.png` — formulário abre com um lançamento (módulo do contato já marcado),
  sem Remover, com Adicionar lançamento.
- `652-02-encerrar-3.png` — três lançamentos preenchidos, cada um com Remover.
- `652-03-encerrar-3-fim.png` — fim do formulário: Adicionar, resumo dos 3 completos, órgão e
  horários comuns, ação "Encerrar 3 lançamentos".
- `652-04-encerrar-validacao.png` — tentativa de concluir com um lançamento incompleto: aviso
  no topo.
- `652-05-encerrar-validacao-fim.png` — o campo que falta, com "Informe a resolução".
- `652-06-telefone-2.png` e `652-07-telefone-2-fim.png` — registro por telefone com dois
  lançamentos; contato, setor e atendente no topo; dados comuns no fim.
- `652-20-encerrar-1-celular.png`, `652-21-encerrar-3-celular.png` e
  `652-22-encerrar-3-celular-fim.png` — o mesmo no celular.

### Ficha

- `652-08-ficha-misto.png` — resumo com 3 lançamentos e o exemplo misto (1 lançado, 1 a lançar,
  1 com erro).
- `652-09-ficha-misto-fim.png` — o erro com o motivo, as tentativas e o Tentar de novo
  individual.
- `652-10-ficha-depois-de-tentar.png` — depois do Tentar de novo, o lançamento volta a A lançar
  sem recarregar a ficha.
- `652-11-ficha-pausado.png` — com a fila pausada, o Tentar de novo mostra o caminho para
  retomar em Configurações › Sistema legado.
- `652-12-ficha-enviando.png` — um lançamento enviando bloqueia Corrigir e Mesclar, com o aviso.
- `652-13-ficha-atendente.png` — o atendente vê os assuntos e as resoluções, sem situação nem
  Tentar de novo.
- `652-16-mesclar.png` — a janela Mesclar em pendente preserva os 3 lançamentos, com os estados
  e as referências.
- `652-24-ficha-celular.png` e `652-25-ficha-celular-fim.png` — a ficha no celular, com mais
  altura para os detalhes no atendimento encerrado.
- `652-26-ficha-escuro.png` — tema escuro.

### Correção

- `652-14-corrigir-3.png` — correção com a quantidade fixa de lançamentos e o estado de cada um.
- `652-15-corrigir-3-fim.png` — motivo da correção e dados comuns; o já lançado avisa que não é
  reenviado.
- `652-27-encerrar-escuro.png` — o formulário no tema escuro.

### Lote

- `652-17-lote-contagem.png` — confirmação do lote com 12 chamados e 27 lançamentos.
- `652-18-lote-pagina.png` — a tela do lote, com o andamento contando lançamentos e chamados.
- `652-19-lote-erros.png` — erros por lançamento, inclusive dois do mesmo chamado, com módulo e
  assunto para diferenciar.

### Lista e busca

- `652-28-lista.png` — uma linha por chamado; a coluna Assunto mostra o primeiro e "mais 2
  assuntos".
- `652-29-lista-busca.png` — busca por "IPTU" acha o lançamento 3 e mantém o chamado numa linha
  só, com o trecho destacado.
