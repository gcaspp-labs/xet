# Jornada carregamento-rotas: PASSOU

Commit `bf8a9a5baaec7531ff2e6a160acc8da7d165b3bd`, início 2026-12-31T19:31:37.639Z, duração 34 s.

### Passos

1. ok: Preparar setor e chamado (319 ms)
2. ok: Login: só 3 arquivos JS; senha errada recusada; link protegido sem sessão vai ao login (978 ms): `01-login.png`
3. ok: Administrador: link direto em todas as rotas (10619 ms): `02-rotas-administrador.png`
4. ok: Supervisor: link direto em todas as rotas (10456 ms): `03-rotas-supervisor.png`
5. ok: Atendente: link direto em todas as rotas (10529 ms): `04-rotas-atendente.png`
6. ok: Menu, voltar e avançar sem recarregar (976 ms)

### Estado final observado

JS pedido em /login:

```json
[
  "/assets/index-CPOatT6X.js",
  "/assets/rolldown-runtime-WkwZ5CU-.js",
  "/assets/field-CbFPrBoj.js"
]
```

Sem sessão em rota protegida: chunks pedidos:

```json
[
  "lazy-app"
]
```

Administrador:

```json
[
  "/ -> /dashboard: Dashboard [lazy-admin, lazy-app]",
  "/dashboard -> /dashboard: Dashboard [lazy-admin, lazy-app]",
  "/atendimentos -> /atendimentos: Atendimentos [lazy-app]",
  "/atendimentos/3 -> /atendimentos/3: Não encontrado [lazy-app]",
  "/chamados -> /chamados: Chamados [lazy-app]",
  "/chamados/3 -> /chamados/3: Carla Carregamento [lazy-app]",
  "/contatos -> /contatos: Contatos [lazy-app]",
  "/orgaos -> /orgaos: Órgãos [lazy-app]",
  "/modulos -> /modulos: Módulos [lazy-admin, lazy-app]",
  "/assuntos -> /assuntos: Assuntos [lazy-admin, lazy-app]",
  "/classificacoes -> /classificacoes: Classificações [lazy-admin, lazy-app]",
  "/conexao -> /conexao: Conexão do WhatsApp [lazy-admin, lazy-app]",
  "/admin/setores -> /admin/setores: Setores [lazy-admin, lazy-app]",
  "/admin/usuarios -> /admin/usuarios: Usuários [lazy-admin, lazy-app]",
  "/admin/legado -> /admin/legado: Sistema legado [lazy-admin, lazy-app]",
  "/nao-existe -> /nao-existe: Não encontrado [lazy-app]"
]
```

Supervisor:

```json
[
  "/ -> /dashboard: Dashboard [lazy-admin, lazy-app]",
  "/dashboard -> /dashboard: Dashboard [lazy-admin, lazy-app]",
  "/atendimentos -> /atendimentos: Atendimentos [lazy-app]",
  "/atendimentos/3 -> /atendimentos/3: Não encontrado [lazy-app]",
  "/chamados -> /chamados: Chamados [lazy-app]",
  "/chamados/3 -> /chamados/3: Carla Carregamento [lazy-app]",
  "/contatos -> /contatos: Contatos [lazy-app]",
  "/orgaos -> /orgaos: Órgãos [lazy-app]",
  "/modulos -> /modulos: Módulos [lazy-admin, lazy-app]",
  "/assuntos -> /assuntos: Assuntos [lazy-admin, lazy-app]",
  "/classificacoes -> /classificacoes: Classificações [lazy-admin, lazy-app]",
  "/conexao -> /conexao: Conexão do WhatsApp [lazy-admin, lazy-app]",
  "/admin/setores -> /admin/setores: Setores [lazy-admin, lazy-app]",
  "/admin/usuarios -> /dashboard: Dashboard [lazy-admin, lazy-app]",
  "/admin/legado -> /admin/legado: Sistema legado [lazy-admin, lazy-app]",
  "/nao-existe -> /nao-existe: Não encontrado [lazy-app]"
]
```

Atendente:

```json
[
  "/ -> /atendimentos: Atendimentos [lazy-app]",
  "/dashboard -> /atendimentos: Atendimentos [lazy-app]",
  "/atendimentos -> /atendimentos: Atendimentos [lazy-app]",
  "/atendimentos/3 -> /atendimentos/3: Não encontrado [lazy-app]",
  "/chamados -> /chamados: Chamados [lazy-app]",
  "/chamados/3 -> /chamados/3: Carla Carregamento [lazy-app]",
  "/contatos -> /contatos: Contatos [lazy-app]",
  "/orgaos -> /orgaos: Órgãos [lazy-app]",
  "/modulos -> /atendimentos: Atendimentos [lazy-app]",
  "/assuntos -> /atendimentos: Atendimentos [lazy-app]",
  "/classificacoes -> /atendimentos: Atendimentos [lazy-app]",
  "/conexao -> /atendimentos: Atendimentos [lazy-app]",
  "/admin/setores -> /atendimentos: Atendimentos [lazy-app]",
  "/admin/usuarios -> /atendimentos: Atendimentos [lazy-app]",
  "/admin/legado -> /admin/legado: Sistema legado [lazy-admin, lazy-app]",
  "/nao-existe -> /nao-existe: Não encontrado [lazy-app]"
]
```
