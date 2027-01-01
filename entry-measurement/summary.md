# Entradas sem sessão e primeira abertura (3760223d)

Contexto Chromium novo, cache frio, HTTP/2 Caddy local, 7 execuções alternadas `/` e `/login` por perfil; tempo até o formulário de login visível; JS = arquivos `.js` únicos.

| Rede | `/` sem sessão | `/login` | JS | Gzip JS | Req. totais |
|---|---|---|---|---|---|
| 100 ms, 10 Mbit/s | 611 ms | 461 ms | 3 | 185.241 | 13 |
| 300 ms, 1,6 Mbit/s | 2.456 ms | 1.699 ms | 3 | 185.241 | 13 |

As duas entradas baixam os mesmos 3 arquivos iniciais e o mesmo gzip; `/` sem sessão não baixa `lazy-app`. A diferença de tempo é a verificação `/api/auth/me` antes do formulário. Endereço sem rota registrada (`/contatos/abc`) também não antecipa `lazy-app` (E2E `rota inexistente não antecipa o lazy-app antes da sessão`); rota protegida parametrizada (`/chamados/123`) antecipa em paralelo à sessão (E2E `link direto a rota parametrizada inicia o lazy-app em paralelo à sessão`).

## Primeira abertura de `/chamados/:id` — pareada contra 4e9a9d76

20 execuções alternadas antes/depois por perfil, `page.goto` até `Conversa` visível, CDP throttle, Caddy HTTP/2, cache desabilitado.

| Perfil | Antes (mediana; faixa) | Depois (mediana; faixa) | JS | Gzip JS | Transferido JS | Req. totais |
|---|---|---|---|---|---|---|
| sem limite | 264 ms (235–294) | 289 ms (277–304) | 1 → 4 | 478.622 → 466.656 (−2,5%) | 479.134 → 467.625 | 26 → 29 |
| 100 ms, 10 Mbit/s | 990 ms (974–1014) | 1.212 ms (1207–1234) | 1 → 4 | 478.622 → 466.656 | 479.134 → 467.625 | 23 → 30 |
| 300 ms, 1,6 Mbit/s | 3.888 ms (3867–3922) | 4.010 ms (3953–4034) | 1 → 4 | 478.622 → 466.656 | 479.134 → 467.625 | 23 → 26 |

Login: 478.622 → 185.241 bytes gzip (−61,3%), 1 → 3 JS, 11 → 13 requisições, 479.134 → 185.900 bytes JS transferidos.

A antecipação só ocorre quando o endereço corresponde a uma rota protegida registrada, incluindo parametrizadas; entradas `/`, `/login` e endereços sem rota registrada como `/contatos/abc` não antecipam `lazy-app`.
