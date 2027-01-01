# QA independente #986 (d510426d, base 4e9a9d76)

Build de produção com vite preview, adaptador falso. Chromium e Firefox do Playwright no host Linux; WebKit do Playwright 1.64.1 em contêiner (podman). Não é Safari nem iPhone real.

## Rotas e sessão (head x base)
29 endereços x anônimo, sessão inválida, atendente, supervisor, administrador. /api/auth/me retido 350 ms para registrar o que já tinha sido pedido.

- Chromium: 145 combinações, 0 divergências.
- WebKit: 145 combinações, 0 divergências.
- Firefox: 145 combinações, 0 divergências na segunda rodada. A primeira acusou 1 (sessão inválida em /contatos?x=1#y, head ainda em /contatos na amostra); a repetição isolada foi 20/20 para /login no head e na base. Atribuído à minha amostragem por networkidle.

## Indicador com módulo carregado (32 remontagens e primeiras visitas, incluindo voltar)
- d510426d: 0 inserções nos três motores.
- Controle em cópia temporária sem o cache (fora do worktree): 31 inserções no Chromium. O detector enxerga o defeito.

## Retry na mesma aba (abort e 404, segunda falha antes de recuperar, teclado)
Navegação admin, link direto comum e admin, inválido com prefixo protegido, login.
- Chromium 10/10, Firefox 10/10, WebKit 10/10: foco no botão após a segunda falha, foco no conteúdo ao recuperar, 0 recargas, 0 erros de página.

## Senha errada com resposta atrasada (3 motores)
Sem status de carregamento, valores e foco mantidos, nenhum módulo adiado; a senha certa em seguida entra.

## Comparativo (Chromium, 7 alternadas, cache desabilitado, CDP, HTTP/1.1)
gzip = soma dos .js únicos pedidos, comprimidos com node:zlib.

```
sem limite | /login | ms 175 -> 104 | JS 1 -> 3 | gzip 478620 -> 185111
sem limite | / anônimo | ms 177 -> 112 | JS 1 -> 3 | gzip 478620 -> 185111
sem limite | /chamados/2 | ms 246 -> 278 | JS 1 -> 4 | gzip 478620 -> 466524
100ms 10Mbit | /login | ms 732 -> 459 | JS 1 -> 3 | gzip 478620 -> 185111
100ms 10Mbit | / anônimo | ms 887 -> 612 | JS 1 -> 3 | gzip 478620 -> 185111
100ms 10Mbit | /chamados/2 | ms 1493 -> 1214 | JS 1 -> 4 | gzip 478620 -> 466524
300ms 1,6Mbit | /login | ms 3236 -> 1744 | JS 1 -> 3 | gzip 478620 -> 185111
300ms 1,6Mbit | / anônimo | ms 3993 -> 2502 | JS 1 -> 3 | gzip 478620 -> 185111
300ms 1,6Mbit | /chamados/2 | ms 4494 -> 4515 | JS 1 -> 4 | gzip 478620 -> 466524
```

Não comparar os tempos com os números HTTP/2 do corpo do PR. A spec não fixa limite.

## Suíte e jornadas
- make test-e2e (carregamento, versão, auth, rotas, sidebar, dashboard): 84 passed.
- Jornadas final-routes, conversas-menu, receive-and-assign, reply, contatos, instalar-como-app: 6/6.
- CI do SHA: verde.

## Achados de Padrões e evidência 8281063549
- 8271256176 / 8267689265, item 1 (observador exigia texto): resolvido; o teste conta a inserção de qualquer [role=status].
- Item 2 (blocos pageLoader repetidos, exports sem uso): resolvido por leitura; tipos e lint no CI verdes.
- gateAuthMe substitui os quatro preparos repetidos. Item 3 (prefixo) continua resolvido: /contatos/abc não antecipa.
- Evidência 8281063549: commit e árvore e5dd911f conferem; imagens abrem e batem com os passos. Os "recuperado" do WebKit foram capturados antes dos dados da lista chegarem (título e ações visíveis). entry-measurement, flash-mutation e webkit-retry aparecem sem resultado na tabela por serem pastas de resumo.

## Log
1 ERROR: list closed tickets: context canceled (requisição cancelada pelo cliente). 1 WARN: envio com setor desconectado, falha provocada pela jornada reply.
