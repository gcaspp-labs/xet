# WebKit Playwright no contêiner Linux (iPhone 13 emulado) e sondas por motor

Commit `d510426d` (`run-20270101-092630`). Imagem `mcr.microsoft.com/playwright:v1.64.1-noble`, WebKit 27.2, Chromium e Firefox; falha 404 única no chunk, aviso, 3 cliques em Tentar novamente, mesma aba.

| Cenário | d510426d |
|---|---|
| Navegação /admin/usuarios | 2 pedidos, recuperou |
| Link direto /contatos (lazy-app) | 3 pedidos, recuperou |
| Link direto /admin/usuarios (lazy-admin) | 2 pedidos, recuperou |

Chromium e Firefox no host: ambos recuperaram, 3 pedidos, 0 recargas.

Sondas em Chromium, Firefox e WebKit:
- Login com senha errada e resposta atrasada: formulário visível, senha focada, sem `status` durante e depois do 401; valores e foco preservados.
- Perfil atendente: `/admin/usuarios` redireciona sem baixar `lazy-admin`.
- Cache: revisitar Contatos/Órgãos não faz novo pedido de `lazy-app` (3 → 3) e não insere `[role="status"]` (0 observações; observador por inserção de nó, sem exigir texto).

Real Safari/iPhone: máquina Linux sem macOS/Safari; Tailscale lista `iphone-15` iOS, mas não há caminho autorizado de automação/controle para dirigir o aparelho. Bloqueio fica registrado; a validação WebKit é o motor do Playwright em contêiner.
