# Verification run-20261217-200625

Commit: 2c9ca52e605e2421c663458b3d4046d3b692738a. Worktree: clean. Level: journeys.

## Flows

| Flow | Result | Screenshots |
|---|---|---|
| consult-closed-tickets | proved | `consult-closed-tickets` |
| status-e-envio-individual-em-atendimentos | proved | `status-e-envio-individual-em-atendimentos` |
| classificacao-atendimentos (provisional, outside the map) | proved | `classificacao-atendimentos` |

## Comparison with the design

No Design section on the ticket.

## Not proved

- Real WhatsApp: the run uses the fake adapter.
- The administrator's filter options across sectors are covered by API tests, not by the journey.

## Errors in the log

- 4 lines of `context canceled` in the backend log (`list closed tickets`, `dashboard volume arrivals`, `dashboard current`, `list last messages`), requests canceled by the client during navigation; no 5xx.
