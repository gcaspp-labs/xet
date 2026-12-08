## Spec

#159

## What to build

Substituir o painel Atendimento por uma lista pesquisável de chamados de todos os setores acessíveis, com consulta, filtros, ordenação e paginação no servidor. A fila e os atendimentos passam ao Dashboard; Nova conversa permanece em Conversas (#157).

## Acceptance criteria

- [ ] Atendente e supervisor veem todos os chamados do próprio setor; administrador vê todos os setores. O backend impede acesso fora do escopo.
- [ ] Abre com todas as situações e períodos, sem filtro de período, mais recentes primeiro, 20 por página. Busca protocolo, nome ou telefone do contato e nome do órgão.
- [ ] Filtra por situação, período (hoje, 7 dias, 30 dias ou datas escolhidas em Brasília), responsável, setor para administrador, módulo e assunto por texto contido com sugestões, sem diferenciar acentos e maiúsculas. Um módulo dentre vários basta para corresponder.
- [ ] Para administrador, responsável e módulo ficam desabilitados até escolher setor e são limpos ao trocar setor.
- [ ] A data da linha, filtro e ordenação usa chegada para abertos e encerramento real para encerrados, transferidos de setor e cancelados; um chamado encerrado hoje aparece em Hoje mesmo que tenha chegado ontem.
- [ ] Mostra protocolo, data, contato, órgão, responsável, assunto, módulos e situação; administrador vê setor. Todas as colunas são ordenáveis, exceto módulos. Transferidos e cancelados são identificados.
- [ ] Busca, filtros, página e ordem persistem no endereço; clicar na linha abre o chamado. Não há botão Nova conversa nem os cartões e listas antigos do painel.
- [ ] Substituir a consulta de realizados hoje. Testes HTTP cobrem permissões, filtros, busca, datas, ordenação e paginação; testes ponta a ponta cobrem a jornada conforme #159.
- [ ] Acrescentar a nova jornada ao mapa e kit de verificação em `scripts/verify/`, usando dados fictícios.

## Read

- #159 › Tela Atendimento, Backend e Testing Decisions; `docs/features/queue.md`, `docs/features/interface.md`, `docs/features/access.md`.
- `frontend/src/pages/PanelPage.tsx`, `frontend/e2e/panel.spec.ts`, `scripts/verify/README.md`.
- New journey: consultar chamados em Atendimento.

## Design

Protótipo aprovado (versão A, barra de filtros): [branch prototype/164](https://github.com/gcaspp-labs/xet/tree/prototype/164), [comentário de aprovação](https://github.com/gcaspp-labs/xet/issues/164#issuecomment-6852301081).

- [Supervisor](https://github.com/gcaspp-labs/xet/blob/prototype/164/frontend/src/prototype/prototype-captures/164-A-supervisor.png)
- [Administrador](https://github.com/gcaspp-labs/xet/blob/prototype/164/frontend/src/prototype/prototype-captures/164-A-admin.png)