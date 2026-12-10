# Verification run-20261210-070319

Commit: bf4781e7430757b2a82346515c337b151cc1e43d. Worktree: clean. Level: journeys.

Ticket #782 — subtítulo do alcance (três perfis e filtro) e "Encerrado por" nas linhas de erro da tela Configurações › Sistema legado.

## Flows

| Flow | Result | Screenshots |
|---|---|---|
| lancamento-em-lote | proved (7 steps) | evidence/lancamento-em-lote/ |
| subtitulo-e-encerrado-por (provisional, not in the map) | proved (5 steps) | evidence/subtitulo-e-encerrado-por/ |

The provisional journey lives outside the repo, in the run folder, and is not committed. It runs the user's path — menu Configurações › Sistema legado — as administrator, supervisor and attendant, and checks the final state in the database (`legacy_launches.status = failed`, `tickets.closed_by_id` = the attendant who closed).

## Comparison with the design

The ticket has a Design section (approved prototype of #770, version C, branch `prototype/770`, commit `c194ffa`). Compared with `770-01-C-atendente.png`, `770-02-C-supervisor.png` and `770-03-C-admin.png`:

- Subtitle below the title, small and gray: the same in all three profiles (the supervisor text uses the real sector name of the run, as the prototype does with "Suporte Sistemas").
- "Encerrado por <nome>" below the contact and the organization, in the same faint color as the organization: the same as the prototype.
- No other layout difference; the rest of the screen is what #770 already shipped.

## Not proved

- The other flows in the map were not walked: the diff only touches the Configurações › Sistema legado screen, covered by `lancamento-em-lote` and the provisional journey.
- The mobile card was not captured in this run; the "Encerrado por" line is the same in the card, but that stayed in the code and in the end-to-end test, without a capture.
- Nothing here depends on the real 4R: the robot is simulated by the internal routes, as in the existing journeys.

## Errors in the log

None: 0 error lines in the backend log (`logs/backend.log`).
