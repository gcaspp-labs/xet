# Verification run-20261215-045651

Commit: 8c887fab1cde7db9664d43710240060b61fd2776. Worktree: clean. Level: journeys.

## Flows

| Flow | Result | Screenshots |
|---|---|---|
| close | proved | close/ |
| mesclar-encerrado-em-pendente | proved | mesclar-encerrado-em-pendente/ |
| janelas-857 (provisional, outside the map) | proved | janelas-857/ |

## Comparison with the design

- Encerrar chamado: `close/03-formulario-completo.png` against prototype 857-01. Window 720px, Contato with the name on one line and the phone below in smaller secondary text, Contato/Setor/Atendente in 3 columns (stacked on narrow screens), Módulos combo with the chosen modules as tags (removable by ×), Assunto, Resolução full width and tall (about 5 lines), Órgão/Início/Fim in the same row, no hint phrases. No visible differences; "Soluções sugeridas" is absent because the journey's sector has no solutions.
- Corrigir atendimento: `janelas-857/01-corrigir-atendimento.png` against prototype 857-04. Window 720px, Módulos combo with tags, Assunto, tall Resolução, Órgão/Início/Fim in a row, Motivo da correção at the end, no hint phrases. No visible differences.
- Registrar atendimento avulso: `janelas-857/03-registrar-atendimento-avulso.png` against prototype 857-05. Window 720px, Setor and Contato side by side at the top, Órgão first, Módulos combo with tags, Assunto, tall Resolução, Início/Fim at the end, no hint phrases. With the merge of #853, the Contato summary includes the avatar from the Contacts table. `janelas-857/02-avulso-tabela-contatos.png` shows the contact selection table from #853 fitting inside the 720px window while choosing, and the search field now at its 260px maximum so the full placeholder "Nome, município, telefone ou CNPJ" is visible (it was cut before).

The a11y change in the Módulos field does not change the visuals: the tags stay inside the field, now as siblings of a real trigger button instead of inside a `div role="button"`. The list height comes from the Tailwind spacing token (`max-h-72`, same as the filter lists) instead of a fixed 268px.

## Not proved

- The dark theme variant was not walked; the e2e suite covers theme rendering of the form.
- The "Soluções sugeridas" field beside Assunto was not exercised by the journeys (no solution seeded in this run); e2e `phone-registration.spec.ts` covers it.
- Correction and phone registration have no durable journey on the map; they were covered here by a provisional journey only for this PR, and their behavior by the e2e specs (56 tests passed across closing, correction, phone-registration, send-contact and directory).
- WhatsApp real is simulated by the fake adapter; nothing here proves the real service.

## Errors in the log

None. Backend log has 0 error lines.
