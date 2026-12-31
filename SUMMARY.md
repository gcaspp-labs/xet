# Verification run-20261231-153231

Commit: 6e6c522453361133924465918d65c97f9c60eb57. Worktree: clean. Level: journeys (QA independente, PR #997, ticket #986, spec #982).

## Flows

| Flow | Result | Screenshots |
|---|---|---|
| final-routes | proved | final-routes/ |
| conversas-menu | proved | conversas-menu/ |
| receive-and-assign | proved | receive-and-assign/ |
| reply | proved | reply/ |
| contatos | proved | contatos/ |
| instalar-como-app | proved | instalar-como-app/ |
| carregamento-rotas (provisória): login, perfis, link direto, menu/voltar | proved | carregamento-rotas/ |
| carregamento-falha (provisória): espera, falha de chunk, retry, offline, 404, rascunho (Chromium) | proved | carregamento-falha/ |
| carregamento-firefox (provisória): falha única e retry | proved | carregamento-firefox/ |
| carregamento-medicao (provisória): gzip e 1a abertura, HTTP/1.1 (vite preview) | proved (medição) | [resumo](carregamento-medicao/summary.md) |
| carregamento-medicao-http2 (provisória): idem, HTTP/2 (Caddy) | proved (medição) | [resumo](carregamento-medicao-http2/summary.md) |

## Medições

"Antes" = 4e9a9d76 (develop, merge-base do PR); "depois" = head. Builds de produção, cache frio, service worker bloqueado, 10 execuções alternadas por cenário.

- Login, entrada + modulepreload com gzip, sem repetir arquivo: **478.621 -> 186.909 bytes (-60,9%)**; 1 -> 4 arquivos JS; os pedidos reais em /login batem com o HTML.
- Primeira abertura de /chamados/:id: JS 1 -> 47 requisições; 478.621 -> 482.317 bytes gzip (+0,8%); requisições totais cerca de 32-35 -> 79-85.

| Rede | HTTP/1.1 antes -> depois (mediana) | HTTP/2 antes -> depois (mediana) |
|---|---|---|
| local, sem limite | 237 -> 192 ms | 298 -> 188 ms |
| 100 ms, 10 Mbit/s | 1425 -> 1936 ms (+36%) | 1425 -> 1441 ms (+1%) |
| 300 ms, 1,6 Mbit/s | 4150 -> 6164 ms (+49%) | 4176 -> 5173 ms (+24%) |

A produção passa por Cloudflare + Caddy (HTTP/2 no navegador), então a coluna HTTP/2 é a mais próxima. Caddy local com certificado próprio, sem o túnel: é aproximação, não a produção. A frase do PR "o tempo local não piorou" vale só sem limite de rede; em rede lenta a primeira abertura fica mais demorada. O ticket pede o registro do custo, sem limite máximo.

## Comparison with the design

O ticket não tem seção Design. Aviso com botão "Tentar novamente" e "Carregando…" vistos nas capturas.

## Not proved

- WhatsApp real, Cloudflare Access/túnel, app instalado em celular.
- Safari/WebKit (não abre nesta máquina).
- Jornadas fora das listadas (a suíte E2E completa passou no CI deste SHA).

## Observações (não bloqueiam)

- Ao voltar a uma rota já carregada, "Carregando…" ainda é inserido uma vez (um instante).
- Falha única em alguns módulos compartilhados de Contatos não mostra aviso: o navegador pede de novo e a tela abre.
- /atendimentos/:id de chamado em andamento mostra Não encontrado na base e no PR.

## Errors in the log

- Linhas de erro no log do backend: 3, sendo 3 de requisição cancelada pelo cliente.
- Log: `.verify-app/runs/run-20261231-153231/logs/backend.log`

