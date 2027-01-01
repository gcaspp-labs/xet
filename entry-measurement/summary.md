# Entradas sem sessão e primeira abertura (d510426d)

Contexto Chromium novo, cache frio, HTTP/2 Caddy local, 7 execuções alternadas `/` e `/login` por perfil; tempo até o formulário de login visível; JS = arquivos `.js` únicos.

| Rede | `/` sem sessão | `/login` | JS | Gzip JS | Req. totais |
|---|---|---|---|---|---|
| 100 ms, 10 Mbit/s | 609 ms | 462 ms | 3 | 185.109 | 13 |
| 300 ms, 1,6 Mbit/s | 2.456 ms | 1.700 ms | 3 | 185.109 | 13 |

As duas entradas baixam os mesmos 3 arquivos iniciais e o mesmo gzip; `/` sem sessão não baixa `lazy-app`. A diferença de tempo é a verificação `/api/auth/me` antes do formulário. Endereço sem rota registrada (`/contatos/abc`) também não antecipa `lazy-app`; rota protegida parametrizada (`/chamados/123`) antecipa em paralelo à sessão.

## Primeira abertura de `/chamados/:id` — pareada contra 4e9a9d76

20 execuções alternadas antes/depois por perfil, `page.goto` até `Conversa` visível, CDP throttle, Caddy HTTP/2, cache desabilitado.

| Perfil | Antes (mediana; faixa) | Depois (mediana; faixa) | JS | Gzip JS | Transferido JS | Req. totais |
|---|---|---|---|---|---|---|
| sem limite | 265 ms (242–329) | 295 ms (276–328) | 1 → 4 | 478.622 → 466.526 (−2,5%) | 479.134 → 467.497 | 26 → 29 |
| 100 ms, 10 Mbit/s | 992 ms (968–1006) | 1.212 ms (1203–1254) | 1 → 4 | 478.622 → 466.526 | 479.134 → 467.497 | 23 → 30 |
| 300 ms, 1,6 Mbit/s | 3.888 ms (3870–3900) | 3.996 ms (3962–4017) | 1 → 4 | 478.622 → 466.526 | 479.134 → 467.497 | 23 → 26 |

Login: 478.622 → 185.109 bytes gzip (−61,3%), 1 → 3 JS, 11 → 13 requisições, 479.134 → 185.770 bytes JS transferidos.
