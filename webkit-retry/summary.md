# WebKit Playwright no contêiner Linux (iPhone 13 emulado)

Imagem: `mcr.microsoft.com/playwright:v1.64.1-noble`, WebKit 27.2; falha 404 única no chunk, aviso, 3 cliques em Tentar novamente, mesma aba.

| Cenário | bf8a9a5b (anterior) | f35c6c17 (novo) |
|---|---|---|
| Navegação /admin/usuarios | 1 pedido, NÃO recuperou | 2 pedidos, recuperou |
| Link direto /contatos (lazy-app) | 1 pedido, NÃO recuperou | 3 pedidos, recuperou |
| Link direto /admin/usuarios (lazy-admin) | 1 pedido, NÃO recuperou | 2 pedidos, recuperou |

Chromium e Firefox no host: recuperaram, 3 pedidos, 0 recargas.

Arquivos: `new-*.png`, `old-bf8a9a5b.json`, `new-f35c6c17.json`, `chromium-firefox.json`.
