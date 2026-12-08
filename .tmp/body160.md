## Spec

#159

## What to build

Acrescentar ao Dashboard listas ao vivo da fila e dos chamados em atendimento, preservando indicadores, seções e tabela por atendente existentes.

## Acceptance criteria

- [ ] Supervisor vê os chamados acessíveis; administrador vê todos os setores, com setor por linha e filtro por setor.
- [ ] Fila obedece aos filtros de setor e órgão; em atendimento, aos de setor, responsável atual e órgão. Período e módulo não filtram as listas.
- [ ] Clicar em qualquer linha abre o chamado. Na fila, Assumir respeita a permissão existente e abre a conversa em Conversas; a lista em atendimento mostra o responsável.
- [ ] As listas são atualizadas pelos avisos em tempo real, buscando novamente os dados; números e tabela por atendente permanecem iguais.
- [ ] Testes HTTP e ponta a ponta cobrem filtros, acesso, ações e atualização ao vivo, conforme #159.

## Read

- #159 › Implementation Decisions e Testing Decisions; `docs/features/dashboard.md`, `docs/features/queue.md`, `docs/adr/0003-realtime-notices-not-data.md`.
- `frontend/src/pages/DashboardPage.tsx`, `frontend/src/pages/PanelPage.tsx`, `frontend/e2e/dashboard.spec.ts`, `backend/internal/helpdesk/dashboard.go`, `backend/internal/helpdesk/dashboard_test.go`.

## Blocked by

Nenhum.

## Design

Protótipo aprovado (versão C, quadro lado a lado): [branch prototype/160](https://github.com/gcaspp-labs/xet/tree/prototype/160), [comentário de aprovação](https://github.com/gcaspp-labs/xet/issues/160#issuecomment-6852299564).

- [Administrador](https://github.com/gcaspp-labs/xet/blob/prototype/160/frontend/src/prototype/prototype-captures/160-C-admin.png)
- [Supervisora](https://github.com/gcaspp-labs/xet/blob/prototype/160/frontend/src/prototype/prototype-captures/160-C-supervisor.png)