# Verification run-20261215-205409

Commit: c296526510b19a0c9d96b511d70b704bd6136d40. Worktree: clean. Level: journeys.

## Flows

| Flow | Result | Screenshots |
|---|---|---|
| baixar-foto-ampliada | proved | baixar-foto-ampliada |

## Comparison with the design

Pílula Baixar no centro inferior sobre o véu, 40 px no computador e 44 px no celular, foco visível na pílula, Baixar acompanhando a foto selecionada, ausência de Baixar no perfil e presença na ficha só de leitura — igual ao protótipo `prototype/889` (`c42860a2`).

## Not proved

- Toque em aparelho físico e Safari/iOS não foram exercitados; teclado e viewport de celular foram provados no Chromium.
- Nada além do adaptador falso do WhatsApp foi usado.

## Errors in the log

- `context canceled` em `/api/sectors/1/tickets`, `/api/tickets/1/assignments` e `/api/dashboard*`: requisições canceladas ao navegar entre telas durante as jornadas; sem efeito nos passos.
- `send message: sector not connected` na jornada `reply`: cenário proposital de número caído para provar a falha e o reenvio.
