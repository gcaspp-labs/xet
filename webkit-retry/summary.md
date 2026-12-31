# WebKit Playwright no contêiner Linux (iPhone 13 emulado)

Imagem: `mcr.microsoft.com/playwright:v1.64.1-noble`, WebKit 27.2, `devices['iPhone 13']` nos links diretos e viewport desktop na navegação; falha 404 única no chunk, aviso, 3 cliques em Tentar novamente, mesma aba.

| Cenário | bf8a9a5b (anterior) | eaf0b180 (novo) |
|---|---|---|
| Navegação /admin/usuarios | 1 pedido, NÃO recuperou | 2 pedidos, recuperou |
| Link direto /contatos (lazy-app) | 1 pedido, NÃO recuperou | 3 pedidos, recuperou |
| Link direto /admin/usuarios (lazy-admin) | 1 pedido, NÃO recuperou | 2 pedidos, recuperou |

Chromium e Firefox no host: recuperaram com 3 pedidos e 0 recargas. O host não tem as bibliotecas do WebKit; a prova WebKit foi feita no contêiner.

Arquivos: `new-*.png`, `old-bf8a9a5b.json`, `new-eaf0b180.json`, `chromium-firefox.json`.
