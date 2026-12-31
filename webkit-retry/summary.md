# WebKit Playwright no contêiner Linux (iPhone 13 emulado) e sondas por motor

Imagem: `mcr.microsoft.com/playwright:v1.64.1-noble`, WebKit 27.2, Chromium e Firefox; falha 404 única no chunk, aviso, 3 cliques em Tentar novamente, mesma aba.

| Cenário | bf8a9a5b (anterior) | fbc69110 (novo) |
|---|---|---|
| Navegação /admin/usuarios | 1 pedido, NÃO recuperou | 2 pedidos, recuperou |
| Link direto /contatos (lazy-app) | 1 pedido, NÃO recuperou | 3 pedidos, recuperou |
| Link direto /admin/usuarios (lazy-admin) | 1 pedido, NÃO recuperou | 2 pedidos, recuperou |

Chromium e Firefox no host: recuperaram, 3 pedidos, 0 recargas.

Sondas em Chromium, Firefox e WebKit (`engines-probe.json`):
- Login com senha errada e resposta atrasada: formulário visível, senha focada, sem `status`; após 401, valores e foco preservados.
- Perfil atendente: `/admin/usuarios` redireciona sem baixar `lazy-admin`.
- Cache: revisitar Contatos/Órgãos não mostra "Carregando…" e não faz novo pedido de `lazy-app`.

O host Linux não tem Safari nem iPhone real; a validação WebKit é o motor do Playwright em contêiner.

Arquivos: `new-*.png`, `old-bf8a9a5b.json`, `new-fbc69110.json`, `chromium-firefox.json`, `engines-probe.json`.
