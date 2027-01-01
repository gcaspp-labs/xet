# Jornada qa-matriz: FALHOU

Commit `0fda3ca08fd0e37e50c49755fe9b203facbdd839`, início 2026-12-31T23:10:36.406Z, duração 369 s.

### Passos

1. ok: Preparar setor e chamado (353 ms)
2. ok: chromium: anônimo, head x base em todas as rotas (61500 ms)
3. ok: chromium: expirado, head x base em todas as rotas (66321 ms)
4. ok: chromium: atendente, head x base em todas as rotas (66176 ms)
5. ok: chromium: supervisor, head x base em todas as rotas (65649 ms)
6. ok: chromium: admin, head x base em todas as rotas (65484 ms)
7. FALHOU: firefox: anônimo, head x base em todas as rotas (40290 ms)

### Falha

```text
page.waitForLoadState: Timeout 15000ms exceeded.
    at visit (/home/thz/.t3/worktrees/xet/t3-062448b4-7e07a60cf40c6442/.verify-app/runs/run-20261231-201000/scripts/qa-matriz.mjs:40:18)
    at async file:///home/thz/.t3/worktrees/xet/t3-062448b4-7e07a60cf40c6442/.verify-app/runs/run-20261231-201000/scripts/qa-matriz.mjs:61:26
    at async Journey.step (/home/thz/.t3/worktrees/xet/t3-062448b4-7e07a60cf40c6442/scripts/verify/scripts/journey-lib.mjs:163:21)
    at async file:///home/thz/.t3/worktrees/xet/t3-062448b4-7e07a60cf40c6442/.verify-app/runs/run-20261231-201000/scripts/qa-matriz.mjs:58:9
    at async journey (/home/thz/.t3/worktrees/xet/t3-062448b4-7e07a60cf40c6442/scripts/verify/scripts/journey-lib.mjs:561:5)
    at async file:///home/thz/.t3/worktrees/xet/t3-062448b4-7e07a60cf40c6442/.verify-app/runs/run-20261231-201000/scripts/qa-matriz.mjs:10:1
```

Máquina no momento da falha. Num tempo esgotado, confira isto antes de atribuir ao código:

```text
               total       usada       livre    compart.  buff/cache  disponível
Mem.:          15412        9000         905        2282        8787        6411
Swap:           7705        5411        2294

procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 1  0 5540972 926920   668 8997304   3   66   347  1923 3742    4  1  1 98  0  0  0
 3  0 5540972 821192   668 8998176   0    0    24   864 26793 47442 15 6 80 0  0  0
 2  0 5540972 942396   668 8998300   0    0     0    68 13289 11077 20 6 75 0  0  0
```

### Estado final observado

chromium anônimo:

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

chromium expirado:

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

chromium atendente:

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

chromium supervisor:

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

chromium admin:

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
