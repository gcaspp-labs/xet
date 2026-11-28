# Verification run-20261128-185423

Commit: 1862e9413b48a8edf600de4faadf2723c6f85cb7. Worktree: clean. Level: journeys.

## Flows

| Flow | Result | Screenshots |
|---|---|---|
| receive-and-assign | proved | receive-and-assign |
| foto-nas-listas (provisional, outside the map) | proved | foto-nas-listas |

## Comparison with the design

- Lists (Fila and Meus chamados): 32 px circle before the block of name, preview and protocol, as in the prototype; the line keeps the same height and the click still opens or assumes the ticket.
- Contatos: 32 px circle before name and phone, same column width and row height as before.
- No photo: initials in accent-strong over accent-soft; name that is only the phone: person icon in muted; both with the same 32 px circle and a line-soft border, as approved.
- The photo in this environment is the fake provider's generated image (a flat colour), so it shows as a plain disc; the URL, the 32 px size and the loading are the same a real picture would use.
- No zoom badge in the lists, as approved (the badge is only on the header and the contact sheet).
- Initials follow the chosen text size (font size with --text-scale), so the "todo texto das telas densas acompanha o tamanho escolhido" check also covers them.

## Not proved

- The photo coming from the real WhatsApp: the fake provider returns a generated image.
- Everything outside the two screens: the header photo of the ticket and the contact sheet are later tickets of the same spec (#490 and #491).

## Errors in the log

none. The backend only logs the expected warning that it uses the fake messaging provider; the database logs the usual locale warning of the container.
