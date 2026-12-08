## Spec

#159

## What to build

Reaproveitar a tela `/chamados/:id` e apresentar um resumo dos dados principais no topo.

## Acceptance criteria

- [ ] O topo mostra protocolo, situação, contato, órgão, setor, responsável, módulos, assunto e resolução, sem abrir abas.
- [ ] As abas Detalhes, Notas e Histórico continuam disponíveis.
- [ ] O resumo fica numa faixa de duas linhas no topo, na largura toda, conforme o protótipo aprovado (resolução em uma linha, com "Ver tudo" para o texto inteiro).
- [ ] Chamado transferido para outro setor aparece com a situação "Transferido" (não "Encerrado"), com o setor e o protocolo de destino.
- [ ] A aba Detalhes não repete o que está no resumo: saem protocolo, situação, setor, contato, órgão, "Transferido para", responsável, assunto, resolução e módulos. Ficam as datas, "Falou com", o histórico de alterações, o chamado anterior e o botão "Cadastrar contato".
- [ ] Testes ponta a ponta cobrem o resumo, a situação "Transferido", a aba Detalhes sem repetição e a preservação das abas, conforme #159.

## Read

- #159 › Detalhe do atendimento e Testing Decisions; `docs/features/queue.md`.
- `frontend/src/pages/ticket/TicketPage.tsx`.

## Blocked by

Nenhum.

## Design

Protótipo aprovado (faixa de resumo em duas linhas): [branch prototype/162](https://github.com/gcaspp-labs/xet/tree/prototype/162), [comentário de aprovação](https://github.com/gcaspp-labs/xet/issues/162#issuecomment-6852300392).

- [Em atendimento](https://github.com/gcaspp-labs/xet/blob/prototype/162/frontend/src/prototype/prototype-captures/162-1-em-atendimento.png)
- [Na fila](https://github.com/gcaspp-labs/xet/blob/prototype/162/frontend/src/prototype/prototype-captures/162-2-na-fila.png)
- [Encerrado](https://github.com/gcaspp-labs/xet/blob/prototype/162/frontend/src/prototype/prototype-captures/162-3-encerrado.png)
- [Encerrado com "Ver tudo" aberto](https://github.com/gcaspp-labs/xet/blob/prototype/162/frontend/src/prototype/prototype-captures/162-4-encerrado-resolucao-aberta.png)
- [Transferido](https://github.com/gcaspp-labs/xet/blob/prototype/162/frontend/src/prototype/prototype-captures/162-5-transferido.png)
- [Cancelado](https://github.com/gcaspp-labs/xet/blob/prototype/162/frontend/src/prototype/prototype-captures/162-6-cancelado.png)