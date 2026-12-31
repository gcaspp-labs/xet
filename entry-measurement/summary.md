# Entradas sem sessão no novo SHA (e957c48e)

Contexto Chromium novo, cache frio, HTTP/2 Caddy local, 7 execuções alternadas `/` e `/login` por perfil; tempo até o formulário de login visível; JS = arquivos `.js` únicos.

| Rede | `/` sem sessão | `/login` | JS | Gzip JS | Req. totais |
|---|---|---|---|---|---|
| 100 ms, 10 Mbit/s | 606 ms | 452 ms | 3 | 185.057 | 13 |
| 300 ms, 1,6 Mbit/s | 2.451 ms | 1.708 ms | 3 | 185.057 | 13 |

As duas entradas baixam os mesmos 3 arquivos iniciais e o mesmo gzip; `/` sem sessão não baixa `lazy-app`. A diferença de tempo é a verificação `/api/auth/me` que redireciona ao login.

Comparação com o QA em fbc6911: lá `/` sem sessão baixava 4 JS / 465.306 bytes gzip (contra `/login` 3 / 185.002); agora ambas baixam 3 / 185.057. O QA em fbc6911 mediu `/` 2.132 ms e `/login` 2.135 ms a 1,6 Mbit/s (praticamente iguais); nesta medição `/` ficou 2.451 ms e `/login` 1.708 ms, pela espera do `/api/auth/me` antes do formulário.
