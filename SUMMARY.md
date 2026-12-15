# Verification run-20261215-165811

Commit: 2b1b797ed0b2bc4c93f5d2d8d5049b1f4f0654c9. Worktree: clean. Level: journeys.

## Flows

| Flow | Result | Screenshots |
|---|---|---|
| status-e-envio-individual-em-atendimentos | proved (12 steps) | status-e-envio-individual-em-atendimentos/ |

## Comparison with the design

Followed approved version A of prototype/886 (commit 2399489a): one-line cell with badge + ⋯ menu, neutral "Lançamento no legado" card on hover/focus/click, mobile inline success detail, error reason unchanged. No visual differences found in the walked flows (screenshots 02, 03, 09, 13, 17 and 19).

## Not proved

- API permission refusal for agent/other-sector supervisor is covered by backend integration tests, not this journey.
- Line refresh after the robot's work: the journey reloads the page; no new polling in this ticket.

## Errors in the log

- backend.log: 5 ERROR lines, all "context canceled" on dashboard endpoints while the journey navigated away/reloaded the page; expected client-cancelled requests, no 5xx impact on the walked flow.
- Full generated summary with final database state: RESUMO-COMPLETO.md.
