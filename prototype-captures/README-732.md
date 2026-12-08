# Protótipo #732 — Mesclar em encerrado no menu ⋯ do chamado

Branch `prototype/732`, a partir da `develop` (`8a3da84`), em 08/12/2026. Dados fictícios.
Ajuste de tela existente, então uma proposta só: a ação **Mesclar em encerrado** sai do cabeçalho
(ao lado de Encerrar) e vira item do menu **Mais ações** (⋯), logo depois de **Retomar chamado** e
antes de **Devolver à fila**. A janela de mesclagem não muda.

## Como abrir

```bash
cd frontend
npm run dev -- --port 5473
```

`http://localhost:5473/?prototype=732` e use a barra do rodapé. Parâmetros diretos:

`?prototype=732&situacao=com-retomar|sem-retomar|so-mesclar|sem-permissao&tema=claro|escuro&captura=1`

`captura=1` esconde a barra de controle. Capturas em **1440x1000** (só desktop).

## O menu nesta proposta

| Item | Situação em que aparece |
| --- | --- |
| Retomar chamado | Responsável com pendentes do contato (spec #332) |
| *(divisor)* | Só quando Retomar chamado aparece |
| **Mesclar em encerrado** | Responsável com ao menos um encerrado elegível |
| Devolver à fila | Responsável ou supervisão |
| Colocar como pendente | Responsável |
| Transferir | Responsável ou supervisão |
| Outro setor | Responsável |
| *(divisor)* | Quando há qualquer item antes de Cancelar |
| Cancelar chamado | Permissão de cancelamento |

O botão do cabeçalho deixa de existir; ficam só **Encerrar** (responsável) e **⋯**. O ⋯ agora
considera **Mesclar em encerrado** para aparecer, mesmo que não haja outra ação no menu.

## As capturas

- `732-01-cabecalho-sem-botao` — cabeçalho no chamado em atendimento: Encerrar + ⋯, sem o botão
  Mesclar em encerrado ao lado.
- `732-02-menu-com-retomar` — menu com Retomar chamado: divisor, depois Mesclar em encerrado,
  Devolver à fila, Colocar como pendente, Transferir, Outro setor, divisor e Cancelar chamado.
- `732-03-menu-sem-retomar` — sem Retomar chamado: Mesclar em encerrado é o primeiro item, sem
  divisor antes dele.
- `732-04-menu-so-mesclar` — Mesclar em encerrado como única ação do menu: o ⋯ aparece com ela e
  abre a mesma janela. Hoje o responsável sempre vê também Devolver à fila, Colocar como pendente,
  Transferir e Outro setor; esta captura garante a regra de o ⋯ não depender de outra ação.
- `732-05-menu-sem-permissao` — quem não é o responsável continua sem ver Mesclar em encerrado
  (menu só com Devolver à fila, Transferir e Cancelar chamado).
- `732-06-janela-pelo-menu` — a mesma janela de hoje aberta pelo item do menu: escolha do destino
  com o último marcado, aviso dos avulsos e sem limite de tempo.
- `732-07-janela-editar-resolucao` — o passo seguinte da mesma janela (Editar a resolução?).
- `732-08-menu-com-retomar-escuro` — tema escuro do menu com Retomar chamado.

## O que não muda

Rótulo, permissões (só o responsável), condição de destino elegível, a janela de mesclagem (escolha
do destino, último marcado, aviso de avulsos, pergunta "Editar a resolução?") e a ordem dos demais
itens. Nada de dados ou API muda; é reposicionamento de ação.
