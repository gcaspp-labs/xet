# QA independente: cenários próprios

Commit `1c35067f`, base `4e9a9d76`, build de produção, adaptador falso.

| Cenário | Esperado | Observado |
|---|---|---|
| 29 endereços × anônimo, sessão inválida, atendente, supervisor, admin (head × base; Chromium, Firefox, WebKit) | `lazy-app` antes do `/auth/me` só em rota registrada; `lazy-admin` nunca antes da sessão; mesmo destino e título da base | 145 por motor, 0 divergências |
| Retry na mesma aba (`abort` e 404, com segunda falha): navegação, link direto comum e admin, inválido com prefixo, login | foco no botão e depois no conteúdo, sem recarga | 10/10 em cada motor |
| Senha errada com resposta atrasada | formulário e valores mantidos, sem indicador nem módulo adiado; senha certa entra depois | conforme nos 3 motores |
| 32 remontagens com módulos já carregados, com voltar | nenhum indicador inserido | 0 nos 3 motores |
| Mutação em cópia: preload sem a guarda de rota protegida | testes de ausência falham | falham (anônimo, expirada, `/` válida, rota inexistente e outros) |
| Mutação em cópia: sem o preload do link direto | testes de presença falham | 2 falham (link direto e parametrizado), 19 passam |
| Mutação em cópia: sem o cache síncrono | teste do aviso falha | falha (`Expected: 0, Received: 4`), 20 passam |
| `make test-e2e` (carregamento, versão, auth, rotas, sidebar, dashboard) | passa | 84 passed |

## Custo (método próprio: `vite preview`, HTTP/1.1, CDP, mediana de 7)

Não comparar com os tempos HTTP/2 do corpo do PR. Gzip pelo `zlib` do Node sobre os arquivos pedidos.

```
sem limite | /login | ms 184 -> 108 | JS 1 -> 3 | gzip 478621 -> 185106
sem limite | / anônimo | ms 179 -> 108 | JS 1 -> 3 | gzip 478621 -> 185106
sem limite | /chamados/2 | ms 242 -> 279 | JS 1 -> 4 | gzip 478621 -> 466522
100ms 10Mbit | /login | ms 735 -> 461 | JS 1 -> 3 | gzip 478621 -> 185106
100ms 10Mbit | / anônimo | ms 885 -> 613 | JS 1 -> 3 | gzip 478621 -> 185106
100ms 10Mbit | /chamados/2 | ms 1490 -> 1216 | JS 1 -> 4 | gzip 478621 -> 466522
300ms 1,6Mbit | /login | ms 3236 -> 1744 | JS 1 -> 3 | gzip 478621 -> 185106
300ms 1,6Mbit | / anônimo | ms 3993 -> 2500 | JS 1 -> 3 | gzip 478621 -> 185106
300ms 1,6Mbit | /chamados/2 | ms 4500 -> 4513 | JS 1 -> 4 | gzip 478621 -> 466522
```

## Log do backend

2 `ERROR` `list closed tickets: context canceled` (requisição cancelada pelo cliente) e 1 `WARN` `sector not connected` (falha provocada pela jornada `reply`); o outro `WARN` é o aviso do adaptador falso.
