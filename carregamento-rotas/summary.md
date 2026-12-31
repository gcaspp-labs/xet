# Jornada carregamento-rotas: PASSOU

Commit `6e6c522453361133924465918d65c97f9c60eb57`, início 2026-12-31T18:33:56.516Z, duração 26 s.

### Passos

1. ok: Preparar setor e chamado (340 ms)
2. ok: Login: busca só os módulos iniciais; senha errada é recusada; não há tela autenticada (929 ms): `01-login.png`
3. ok: Administrador: link direto e recarga em todas as rotas (10143 ms): `02-admin-ultima-rota.png`
4. ok: Atendente: rotas restritas redirecionam sem buscar o módulo; permitidas abrem (7585 ms): `03-perfil-atendente.png`
5. ok: Supervisor: rotas restritas redirecionam sem buscar o módulo; permitidas abrem (5601 ms): `04-perfil-supervisor.png`
6. ok: Navegação pelo menu, voltar e avançar, sem recarregar (1058 ms)

### Estado final observado

JS pedido em /login:

```json
[
  "/assets/index-CZk2sRoP.js",
  "/assets/rolldown-runtime-WkwZ5CU-.js",
  "/assets/button-DPCXFONi.js",
  "/assets/field-Due0Znud.js"
]
```

Administrador, rotas por link direto:

```json
[
  "/dashboard -> /dashboard: Dashboard",
  "/atendimentos -> /atendimentos: Atendimentos",
  "/atendimentos/10 -> /atendimentos/10: Não encontrado",
  "/chamados -> /chamados: Chamados",
  "/chamados/10 -> /chamados/10: Carla Carregamento",
  "/contatos -> /contatos: Contatos",
  "/orgaos -> /orgaos: Órgãos",
  "/modulos -> /modulos: Módulos",
  "/assuntos -> /assuntos: Assuntos",
  "/classificacoes -> /classificacoes: Classificações",
  "/conexao -> /conexao: Conexão do WhatsApp",
  "/admin/setores -> /admin/setores: Setores",
  "/admin/usuarios -> /admin/usuarios: Usuários",
  "/admin/legado -> /admin/legado: Sistema legado",
  "/nao-existe -> /nao-existe: Não encontrado"
]
```

Atendente: rotas:

```json
[
  "/dashboard -> /atendimentos",
  "/modulos -> /atendimentos",
  "/assuntos -> /atendimentos",
  "/classificacoes -> /atendimentos",
  "/conexao -> /atendimentos",
  "/admin/setores -> /atendimentos",
  "/admin/usuarios -> /atendimentos",
  "/atendimentos -> /atendimentos",
  "/chamados/10 -> /chamados/10",
  "/contatos -> /contatos",
  "/orgaos -> /orgaos"
]
```

Supervisor: rotas:

```json
[
  "/admin/usuarios -> /dashboard",
  "/dashboard -> /dashboard",
  "/modulos -> /modulos",
  "/assuntos -> /assuntos",
  "/classificacoes -> /classificacoes",
  "/conexao -> /conexao",
  "/admin/setores -> /admin/setores",
  "/chamados/10 -> /chamados/10"
]
```

Inserções de "Carregando…" ao voltar a uma rota já carregada:

```json
1
```

Estado final do chamado:

```json
[
  {
    "status": "in_progress"
  }
]
```
