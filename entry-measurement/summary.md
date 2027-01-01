# Entradas sem sessão e primeira abertura (1c35067f)

Contexto Chromium novo, cache frio, HTTP/2 Caddy local, 7 execuções alternadas `/` e `/login` por perfil; tempo até o formulário de login visível; JS = arquivos `.js` únicos.

| Rede | `/` sem sessão | `/login` | JS | Gzip JS | Req. totais |
|---|---|---|---|---|---|
| 100 ms, 10 Mbit/s | 607 ms | 457 ms | 3 | 185.107 | 13 |
| 300 ms, 1,6 Mbit/s | 2.447 ms | 1.696 ms | 3 | 185.107 | 13 |

As duas entradas baixam os mesmos 3 arquivos iniciais e o mesmo gzip; `/` sem sessão não baixa `lazy-app`. A diferença de tempo é a verificação `/api/auth/me` antes do formulário. Endereço sem rota registrada (`/contatos/abc`) também não antecipa `lazy-app`; rota protegida parametrizada (`/chamados/123`) antecipa em paralelo à sessão.

## Primeira abertura de `/chamados/:id` — pareada contra 4e9a9d76

20 execuções alternadas antes/depois por perfil, `page.goto` até `Conversa` visível, CDP throttle, Caddy HTTP/2, cache desabilitado.

| Perfil | Antes (mediana; faixa) | Depois (mediana; faixa) | JS | Gzip JS | Transferido JS | Req. totais |
|---|---|---|---|---|---|---|
| sem limite | 259 ms (231–280) | 291 ms (283–322) | 1 → 4 | 478.622 → 466.523 (−2,5%) | 479.134 → 467.494 | 26 → 29 |
| 100 ms, 10 Mbit/s | 993 ms (978–1011) | 1.213 ms (1204–1230) | 1 → 4 | 478.622 → 466.523 | 479.134 → 467.494 | 23 → 30 |
| 300 ms, 1,6 Mbit/s | 3.891 ms (3873–3914) | 4.004 ms (3961–4034) | 1 → 4 | 478.622 → 466.523 | 479.166 → 467.517 | 23 → 26 |

Login: 478.622 → 185.107 bytes gzip (−61,3%), 1 → 3 JS, 11 → 13 requisições, 479.134 → 185.768 bytes JS transferidos.

Custo residual no perfil de 300 ms/1,6 Mbit/s: +113 ms (3.891 → 4.004 ms) medido no mesmo harness. Não é espera de sessão no link direto — o `lazy-app` antecipa em paralelo ao `/auth/me`; é o custo de dividir o carregamento em 3 módulos iniciais seguidos do `lazy-app` (4 JS, 26 req. contra 1 JS, 23 req.). Nenhum limite de tempo foi imposto; o orçamento de gzip inicial é <= 200.000 bytes (medido 185.107).
