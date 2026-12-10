# Verification run-20261209-224440

Commit: ef0e6629609ca9920a94f8ce196f59cdb9375721. Worktree: clean. Level: journeys.

## Flows

| Flow | Result | Screenshots |
|---|---|---|
| chave-automatico | proved | chave-automatico |
| lancamento-em-lote | proved | lancamento-em-lote |
| sistema-legado-tres-perfis (provisional, not in the map) | proved | sistema-legado-tres-perfis |

## Comparison with the design

Compared with the approved version C (prototype/770):

- One panel **Lançamento no 4R**, filter **Quem encerrou** in the header, **Lançar em lote** and **Andamento** side by side with a divider, errors in a card below, full width.
- Attendant: **Meus chamados** badge instead of the filter, no automatic key, no pause, no Retomar; errors only with **Lançado manualmente**.
- Supervisor: sector filter, **Tentar de novo** and **Lançado manualmente** side by side in the error row.
- Administrator: any user, automatic key, pause alert and Retomar.
- Manual dialog with the optional 4R number, as in the prototype.
- Difference: the error row does not show "Encerrado por <name>"; the status API does not return who closed the ticket (listed as out of scope on the PR).

## Not proved

- The real 4R and the number typed in the manual launch; the fake adapter and the database only.
- Mobile: the screen stacks below 1024px (checked by the e2e layout assertion), but the approved captures are desktop only.

## Errors in the log

none (0 error lines in the backend log).
