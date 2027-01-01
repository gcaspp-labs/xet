# Jornada qa-matriz-firefox: PASSOU

Commit `0fda3ca08fd0e37e50c49755fe9b203facbdd839`, início 2026-12-31T23:28:10.603Z, duração 466 s.

### Passos

1. ok: Preparar setor e chamado (320 ms)
2. ok: firefox: anônimo, head x base em todas as rotas (93485 ms)
3. ok: firefox: expirado, head x base em todas as rotas (98532 ms)
4. ok: firefox: atendente, head x base em todas as rotas (91721 ms)
5. ok: firefox: supervisor, head x base em todas as rotas (90724 ms)
6. ok: firefox: admin, head x base em todas as rotas (90457 ms)

### Estado final observado

firefox anônimo:

```json
[
  "/ -> /login | antes do /me: field index rolldown-runtime | total: field index rolldown-runtime | h1: Central de Atendimento",
  "/login -> /login | antes do /me: field index rolldown-runtime | total: field index rolldown-runtime | h1: Central de Atendimento",
  "/chamados/:id -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/chamados -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/atendimentos -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/atendimentos/:id -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/contatos -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/orgaos -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/dashboard -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/modulos -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/assuntos -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/classificacoes -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/conexao -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/admin/setores -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/admin/usuarios -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/admin/legado -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/nao-existe -> /login | antes do /me: field index rolldown-runtime | total: field index rolldown-runtime | h1: Central de Atendimento",
  "/contatos/abc -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/Contatos -> /login | antes do /me: field index rolldown-runtime | total: field index rolldown-runtime | h1: Central de Atendimento",
  "/contatos/ -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento"
]
```

firefox expirado:

```json
[
  "/ -> /login | antes do /me: field index rolldown-runtime | total: field index rolldown-runtime | h1: Central de Atendimento",
  "/login -> /login | antes do /me: field index rolldown-runtime | total: field index rolldown-runtime | h1: Central de Atendimento",
  "/chamados/:id -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/chamados -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/atendimentos -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/atendimentos/:id -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/contatos -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/orgaos -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/dashboard -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/modulos -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/assuntos -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/classificacoes -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/conexao -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/admin/setores -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/admin/usuarios -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/admin/legado -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/nao-existe -> /login | antes do /me: field index rolldown-runtime | total: field index rolldown-runtime | h1: Central de Atendimento",
  "/contatos/abc -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento",
  "/Contatos -> /login | antes do /me: field index rolldown-runtime | total: field index rolldown-runtime | h1: Central de Atendimento",
  "/contatos/ -> /login | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento"
]
```

firefox atendente:

```json
[
  "/ -> /atendimentos | antes do /me: field index rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Atendimentos",
  "/login -> /atendimentos | antes do /me: field index rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Central de Atendimento > Atendimentos",
  "/chamados/:id -> /chamados/:id | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Chamados > Carla Carregamento",
  "/chamados -> /chamados | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Chamados",
  "/atendimentos -> /atendimentos | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Atendimentos",
  "/atendimentos/:id -> /atendimentos/:id | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Não encontrado",
  "/contatos -> /contatos | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Contatos",
  "/orgaos -> /orgaos | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Órgãos",
  "/dashboard -> /atendimentos | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Atendimentos",
  "/modulos -> /atendimentos | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Atendimentos",
  "/assuntos -> /atendimentos | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Atendimentos",
  "/classificacoes -> /atendimentos | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Atendimentos",
  "/conexao -> /atendimentos | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Atendimentos",
  "/admin/setores -> /atendimentos | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Atendimentos",
  "/admin/usuarios -> /atendimentos | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Atendimentos",
  "/admin/legado -> /admin/legado | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-admin lazy-app rolldown-runtime | h1: Sistema legado",
  "/nao-existe -> /nao-existe | antes do /me: field index rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Não encontrado",
  "/contatos/abc -> /contatos/abc | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Não encontrado",
  "/Contatos -> /Contatos | antes do /me: field index rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Contatos",
  "/contatos/ -> /contatos/ | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Contatos"
]
```

firefox supervisor:

```json
[
  "/ -> /dashboard | antes do /me: field index rolldown-runtime | total: field index lazy-admin lazy-app rolldown-runtime | h1: Dashboard",
  "/login -> /dashboard | antes do /me: field index rolldown-runtime | total: field index lazy-admin lazy-app rolldown-runtime | h1: Central de Atendimento > Dashboard",
  "/chamados/:id -> /chamados/:id | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Chamados > Carla Carregamento",
  "/chamados -> /chamados | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Chamados",
  "/atendimentos -> /atendimentos | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Atendimentos",
  "/atendimentos/:id -> /atendimentos/:id | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Não encontrado",
  "/contatos -> /contatos | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Contatos",
  "/orgaos -> /orgaos | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Órgãos",
  "/dashboard -> /dashboard | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-admin lazy-app rolldown-runtime | h1: Dashboard",
  "/modulos -> /modulos | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-admin lazy-app rolldown-runtime | h1: Módulos",
  "/assuntos -> /assuntos | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-admin lazy-app rolldown-runtime | h1: Assuntos",
  "/classificacoes -> /classificacoes | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-admin lazy-app rolldown-runtime | h1: Classificações",
  "/conexao -> /conexao | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-admin lazy-app rolldown-runtime | h1: Conexão do WhatsApp",
  "/admin/setores -> /admin/setores | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-admin lazy-app rolldown-runtime | h1: Setores",
  "/admin/usuarios -> /dashboard | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-admin lazy-app rolldown-runtime | h1: Dashboard",
  "/admin/legado -> /admin/legado | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-admin lazy-app rolldown-runtime | h1: Sistema legado",
  "/nao-existe -> /nao-existe | antes do /me: field index rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Não encontrado",
  "/contatos/abc -> /contatos/abc | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Não encontrado",
  "/Contatos -> /Contatos | antes do /me: field index rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Contatos",
  "/contatos/ -> /contatos/ | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Contatos"
]
```

firefox admin:

```json
[
  "/ -> /dashboard | antes do /me: field index rolldown-runtime | total: field index lazy-admin lazy-app rolldown-runtime | h1: Dashboard",
  "/login -> /dashboard | antes do /me: field index rolldown-runtime | total: field index lazy-admin lazy-app rolldown-runtime | h1: Central de Atendimento > Dashboard",
  "/chamados/:id -> /chamados/:id | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Chamados > Carla Carregamento",
  "/chamados -> /chamados | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Chamados",
  "/atendimentos -> /atendimentos | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Atendimentos",
  "/atendimentos/:id -> /atendimentos/:id | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Não encontrado",
  "/contatos -> /contatos | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Contatos",
  "/orgaos -> /orgaos | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Órgãos",
  "/dashboard -> /dashboard | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-admin lazy-app rolldown-runtime | h1: Dashboard",
  "/modulos -> /modulos | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-admin lazy-app rolldown-runtime | h1: Módulos",
  "/assuntos -> /assuntos | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-admin lazy-app rolldown-runtime | h1: Assuntos",
  "/classificacoes -> /classificacoes | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-admin lazy-app rolldown-runtime | h1: Classificações",
  "/conexao -> /conexao | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-admin lazy-app rolldown-runtime | h1: Conexão do WhatsApp",
  "/admin/setores -> /admin/setores | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-admin lazy-app rolldown-runtime | h1: Setores",
  "/admin/usuarios -> /admin/usuarios | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-admin lazy-app rolldown-runtime | h1: Usuários",
  "/admin/legado -> /admin/legado | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-admin lazy-app rolldown-runtime | h1: Sistema legado",
  "/nao-existe -> /nao-existe | antes do /me: field index rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Não encontrado",
  "/contatos/abc -> /contatos/abc | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Não encontrado",
  "/Contatos -> /Contatos | antes do /me: field index rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Contatos",
  "/contatos/ -> /contatos/ | antes do /me: field index lazy-app rolldown-runtime | total: field index lazy-app rolldown-runtime | h1: Contatos"
]
```

Divergências:

```json
[]
```
