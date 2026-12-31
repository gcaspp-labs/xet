# Entradas sem sessão e primeira abertura (0fda3ca0)

Contexto Chromium novo, cache frio, HTTP/2 Caddy local, 7 execuções alternadas `/` e `/login` por perfil; tempo até o formulário de login visível; JS = arquivos `.js` únicos.

| Rede | `/` sem sessão | `/login` | JS | Gzip JS | Req. totais |
|---|---|---|---|---|---|
| 100 ms, 10 Mbit/s | 605 ms | 461 ms | 3 | 185.251 | 13 |
| 300 ms, 1,6 Mbit/s | 2.447 ms | 1.699 ms | 3 | 185.251 | 13 |

As duas entradas baixam os mesmos 3 arquivos iniciais e o mesmo gzip; `/` sem sessão não baixa `lazy-app`. A diferença de tempo é a verificação `/api/auth/me` antes do formulário.

## Primeira abertura de `/chamados/:id` — pareada contra 4e9a9d76

20 execuções alternadas antes/depois por perfil, `page.goto` até `Conversa` visível, CDP throttle, Caddy HTTP/2, cache desabilitado.

| Perfil | Antes (mediana; faixa) | Depois (mediana; faixa) | JS | Gzip JS | Transferido JS | Req. totais |
|---|---|---|---|---|---|---|
| sem limite | 254 ms (236–277) | 290 ms (279–317) | 1 → 4 | 478.622 → 466.649 (−2,5%) | 479.175 → 467.620 | 27 → 29 |
| 100 ms, 10 Mbit/s | 987 ms (969–1006) | 1.210 ms (1200–1220) | 1 → 4 | 478.622 → 466.649 | 479.134 → 467.620 | 23 → 30 |
| 300 ms, 1,6 Mbit/s | 3.883 ms (3871–3909) | 4.001 ms (3965–4016) | 1 → 4 | 478.622 → 466.649 | 479.134 → 467.643 | 23 → 26 |

Login: 478.622 → 185.251 bytes gzip (−61,3%), 1 → 3 JS, 11 → 13 requisições, 479.175 → 185.912 bytes JS transferidos.

Em `e957c48e` a primeira abertura serial (auth → `lazy-app`) tinha ficado 3.883 → 4.462 ms (+579 ms) nesta metodologia; o QA tinha medido +367 ms. Com o link direto protegido iniciando o `lazy-app` em paralelo ao `/auth/me`, o perfil de 300 ms voltou a 4.001 ms (+118 ms, próximo dos ~3.997 ms de `fbc6911` na mesma metodologia), sem baixar `lazy-app` em `/` ou `/login` sem sessão.

Divergência com o QA em `fbc6911`: lá `/` sem sessão baixava 4 JS / 465.306 bytes gzip (contra `/login` 3 / 185.002); agora ambas baixam 3 / 185.251.
