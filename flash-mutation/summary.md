# Prova de mutação do teste de flash (1c35067f)

Mutação temporária em `frontend/src/components/DeferredModule.tsx` (não commitada): trocado `const cached = load.cached()` por `const cached = undefined as ReturnType<PageLoader['cached']>`, simulando a ausência do cache que evita o indicador de carregamento em página de módulo já carregado.

Comando: `make test-e2e E2E_ARGS='e2e/carregamento-sob-demanda.spec.ts -g "páginas de módulo já carregado"'`.

Resultado antes de restaurar o arquivo: falha em `páginas de módulo já carregado não mostram o aviso de carregamento` com `Expected: 0, Received: 4`. O observador por inserção de nó `[role="status"]` (sem exigir texto "Carregando") detectou o indicador mesmo tendo duração inferior a um quadro. Arquivo restaurado em seguida; a suíte com o código normal passou 84/84.
