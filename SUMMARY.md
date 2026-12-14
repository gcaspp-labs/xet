# Verification run-20261214-145548

Commit: e8ed677a5d652d7fded52651cc9c9564a8dd613b. Worktree: clean. Level: journeys.

## Flows

| Flow | Result | Screenshots |
|---|---|---|
| consult-closed-tickets | proved (8 steps) | consult-closed-tickets |
| status-e-envio-individual-em-atendimentos | proved (11 steps) | status-e-envio-individual-em-atendimentos |
| mesclado-no-atendimento | proved (6 steps) | mesclado-no-atendimento |

## Comparison with the design

Compared `consult-closed-tickets/01-lista-atendente.png`, `02-filtro-modulo-e-etiqueta.png` and `07-celular-painel-filtros.png` with the approved prototype captures (`prototype-captures/837-*`, commit `516a0256`):

- Header: pill with the column name and funnel; funnel highlighted (`accent-soft` / `accent-strong`) only on the filtered column (Módulos), sort arrow only on the sorted column (Data). Same as the prototype.
- Above the table: general search, tag with column and values and ✕, and "Limpar filtros"; "Novo atendimento" moved to the Topbar action. Same as the prototype.
- Footer: "Por página" with 10, page info and Anterior/Página/Próxima; always visible. Same as the prototype.
- Mobile: search + "Filtros" button with active count badge, tag and cards; panel with "Ordenar por" and the columns in accordion. Same as the prototype.
- Difference noted: at 1440px the legacy-status cell's "Lançado manualmente" button is clipped at the right edge of the table (the prototype was captured at 1620px and fits there); unrelated to the filter component.

## Not proved

- Real WhatsApp: journeys use the fake provider.
- Real screen reader software: controls were checked through the Playwright accessibility tree (roles and names) in the e2e tests; no NVDA/VoiceOver run.

## Errors in the log

- `backend.log`: one `ERROR internal error "list closed tickets: context canceled"` (and the matching PostgreSQL `canceling statement due to user request`) during the journey when the browser navigated/closed with a list request in flight. Expected cancellation of an in-flight request, not a product failure.
