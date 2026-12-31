# Jornada qa-login: PASSOU

Commit `f35c6c176190e0e8ed921146275143267ee4caa4`, início 2026-12-31T20:49:20.756Z, duração 195 s.

### Passos

1. ok: Preparar setor e chamado (310 ms)
2. ok: chromium: login pela tela (senha errada, certa; 3 perfis) (3601 ms): `01-chromium-senha-errada.png`
3. ok: chromium: chunk do app lento e com falha durante o login (7789 ms): `02-chromium-login-carregando.png`, `03-chromium-login-falha.png`
4. ok: chromium: três perfis por link direto em todas as rotas; menu, voltar, avançar (30162 ms)
5. ok: chromium: PWA (manifest, service worker, abrir pela start_url) (2002 ms)
6. ok: firefox: login pela tela (senha errada, certa; 3 perfis) (4764 ms): `04-firefox-senha-errada.png`
7. ok: firefox: chunk do app lento e com falha durante o login (8359 ms): `05-firefox-login-carregando.png`, `06-firefox-login-falha.png`
8. ok: firefox: três perfis por link direto em todas as rotas; menu, voltar, avançar (37832 ms)
9. ok: firefox: PWA (manifest, service worker, abrir pela start_url) (2302 ms)
10. ok: webkit: login pela tela (senha errada, certa; 3 perfis) (4049 ms): `07-webkit-senha-errada.png`
11. ok: webkit: chunk do app lento e com falha durante o login (8112 ms): `08-webkit-login-carregando.png`, `09-webkit-login-falha.png`
12. ok: webkit: três perfis por link direto em todas as rotas; menu, voltar, avançar (34603 ms)
13. ok: webkit: PWA (manifest, service worker, abrir pela start_url) (2291 ms)
14. ok: webkit-iphone13: login pela tela (senha errada, certa; 3 perfis) (4097 ms): `10-webkit-iphone13-senha-errada.png`
15. ok: webkit-iphone13: chunk do app lento e com falha durante o login (8170 ms): `11-webkit-iphone13-login-carregando.png`, `12-webkit-iphone13-login-falha.png`
16. ok: webkit-iphone13: três perfis por link direto em todas as rotas; menu, voltar, avançar (33479 ms)
17. ok: webkit-iphone13: PWA (manifest, service worker, abrir pela start_url) (2219 ms)

### Estado final observado

chromium login:

```json
{
  "jsNoLogin": 2,
  "senhaErrada": {
    "alerta": "E-mail ou senha incorretos.",
    "emailMantido": true,
    "senhaMantida": true,
    "foco": "BODY \"\n    Central de AtendimentoE-m\""
  },
  "administrador": {
    "url": "/dashboard",
    "titulo": "Dashboard",
    "chunks": [
      "lazy-app",
      "lazy-admin"
    ],
    "erros": 0
  },
  "supervisor": {
    "url": "/dashboard",
    "titulo": "Dashboard",
    "chunks": [
      "lazy-app",
      "lazy-admin"
    ],
    "erros": 0
  },
  "atendente": {
    "url": "/atendimentos",
    "titulo": "Atendimentos",
    "chunks": [
      "lazy-app"
    ],
    "erros": 0
  }
}
```

chromium login com chunk:

```json
{
  "lento": {
    "aviso": true,
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 1,
    "recargas": 0
  },
  "falha única": {
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 2,
    "recargas": 0
  },
  "falha persistente": {
    "avisoEstavel": true,
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 4,
    "recargas": 0
  }
}
```

chromium rotas:

```json
{
  "administrador": [
    "/ -> /dashboard: Dashboard [app,admin]",
    "/dashboard -> /dashboard: Dashboard [app,admin]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /modulos: Módulos [app,admin]",
    "/assuntos -> /assuntos: Assuntos [app,admin]",
    "/classificacoes -> /classificacoes: Classificações [app,admin]",
    "/conexao -> /conexao: Conexão do WhatsApp [app,admin]",
    "/admin/setores -> /admin/setores: Setores [app,admin]",
    "/admin/usuarios -> /admin/usuarios: Usuários [app,admin]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ],
  "supervisor": [
    "/ -> /dashboard: Dashboard [app,admin]",
    "/dashboard -> /dashboard: Dashboard [app,admin]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /modulos: Módulos [app,admin]",
    "/assuntos -> /assuntos: Assuntos [app,admin]",
    "/classificacoes -> /classificacoes: Classificações [app,admin]",
    "/conexao -> /conexao: Conexão do WhatsApp [app,admin]",
    "/admin/setores -> /admin/setores: Setores [app,admin]",
    "/admin/usuarios -> /dashboard: Dashboard [app,admin]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ],
  "atendente": [
    "/ -> /atendimentos: Atendimentos [app]",
    "/dashboard -> /atendimentos: Atendimentos [app]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /atendimentos: Atendimentos [app]",
    "/assuntos -> /atendimentos: Atendimentos [app]",
    "/classificacoes -> /atendimentos: Atendimentos [app]",
    "/conexao -> /atendimentos: Atendimentos [app]",
    "/admin/setores -> /atendimentos: Atendimentos [app]",
    "/admin/usuarios -> /atendimentos: Atendimentos [app]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ]
}
```

chromium pwa:

```json
{
  "display": "standalone",
  "start_url": "/",
  "sw": true,
  "controlando": true
}
```

firefox login:

```json
{
  "jsNoLogin": 2,
  "senhaErrada": {
    "alerta": "E-mail ou senha incorretos.",
    "emailMantido": true,
    "senhaMantida": true,
    "foco": "BODY \"\n    Central de AtendimentoE-m\""
  },
  "administrador": {
    "url": "/dashboard",
    "titulo": "Dashboard",
    "chunks": [
      "lazy-app",
      "lazy-admin"
    ],
    "erros": 0
  },
  "supervisor": {
    "url": "/dashboard",
    "titulo": "Dashboard",
    "chunks": [
      "lazy-app",
      "lazy-admin"
    ],
    "erros": 0
  },
  "atendente": {
    "url": "/atendimentos",
    "titulo": "Atendimentos",
    "chunks": [
      "lazy-app"
    ],
    "erros": 0
  }
}
```

firefox login com chunk:

```json
{
  "lento": {
    "aviso": true,
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 1,
    "recargas": 0
  },
  "falha única": {
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 2,
    "recargas": 0
  },
  "falha persistente": {
    "avisoEstavel": true,
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 4,
    "recargas": 0
  }
}
```

firefox rotas:

```json
{
  "administrador": [
    "/ -> /dashboard: Dashboard [app,admin]",
    "/dashboard -> /dashboard: Dashboard [app,admin]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /modulos: Módulos [app,admin]",
    "/assuntos -> /assuntos: Assuntos [app,admin]",
    "/classificacoes -> /classificacoes: Classificações [app,admin]",
    "/conexao -> /conexao: Conexão do WhatsApp [app,admin]",
    "/admin/setores -> /admin/setores: Setores [app,admin]",
    "/admin/usuarios -> /admin/usuarios: Usuários [app,admin]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ],
  "supervisor": [
    "/ -> /dashboard: Dashboard [app,admin]",
    "/dashboard -> /dashboard: Dashboard [app,admin]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /modulos: Módulos [app,admin]",
    "/assuntos -> /assuntos: Assuntos [app,admin]",
    "/classificacoes -> /classificacoes: Classificações [app,admin]",
    "/conexao -> /conexao: Conexão do WhatsApp [app,admin]",
    "/admin/setores -> /admin/setores: Setores [app,admin]",
    "/admin/usuarios -> /dashboard: Dashboard [app,admin]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ],
  "atendente": [
    "/ -> /atendimentos: Atendimentos [app]",
    "/dashboard -> /atendimentos: Atendimentos [app]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /atendimentos: Atendimentos [app]",
    "/assuntos -> /atendimentos: Atendimentos [app]",
    "/classificacoes -> /atendimentos: Atendimentos [app]",
    "/conexao -> /atendimentos: Atendimentos [app]",
    "/admin/setores -> /atendimentos: Atendimentos [app]",
    "/admin/usuarios -> /atendimentos: Atendimentos [app]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ]
}
```

firefox pwa:

```json
{
  "display": "standalone",
  "start_url": "/",
  "sw": true,
  "controlando": false
}
```

webkit login:

```json
{
  "jsNoLogin": 2,
  "senhaErrada": {
    "alerta": "E-mail ou senha incorretos.",
    "emailMantido": true,
    "senhaMantida": true,
    "foco": "BODY \"\n    Central de AtendimentoE-m\""
  },
  "administrador": {
    "url": "/dashboard",
    "titulo": "Dashboard",
    "chunks": [
      "lazy-app",
      "lazy-admin"
    ],
    "erros": 0
  },
  "supervisor": {
    "url": "/dashboard",
    "titulo": "Dashboard",
    "chunks": [
      "lazy-app",
      "lazy-admin"
    ],
    "erros": 0
  },
  "atendente": {
    "url": "/atendimentos",
    "titulo": "Atendimentos",
    "chunks": [
      "lazy-app"
    ],
    "erros": 0
  }
}
```

webkit login com chunk:

```json
{
  "lento": {
    "aviso": true,
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 1,
    "recargas": 0
  },
  "falha única": {
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 2,
    "recargas": 0
  },
  "falha persistente": {
    "avisoEstavel": true,
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 4,
    "recargas": 0
  }
}
```

webkit rotas:

```json
{
  "administrador": [
    "/ -> /dashboard: Dashboard [app,admin]",
    "/dashboard -> /dashboard: Dashboard [app,admin]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /modulos: Módulos [app,admin]",
    "/assuntos -> /assuntos: Assuntos [app,admin]",
    "/classificacoes -> /classificacoes: Classificações [app,admin]",
    "/conexao -> /conexao: Conexão do WhatsApp [app,admin]",
    "/admin/setores -> /admin/setores: Setores [app,admin]",
    "/admin/usuarios -> /admin/usuarios: Usuários [app,admin]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ],
  "supervisor": [
    "/ -> /dashboard: Dashboard [app,admin]",
    "/dashboard -> /dashboard: Dashboard [app,admin]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /modulos: Módulos [app,admin]",
    "/assuntos -> /assuntos: Assuntos [app,admin]",
    "/classificacoes -> /classificacoes: Classificações [app,admin]",
    "/conexao -> /conexao: Conexão do WhatsApp [app,admin]",
    "/admin/setores -> /admin/setores: Setores [app,admin]",
    "/admin/usuarios -> /dashboard: Dashboard [app,admin]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ],
  "atendente": [
    "/ -> /atendimentos: Atendimentos [app]",
    "/dashboard -> /atendimentos: Atendimentos [app]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /atendimentos: Atendimentos [app]",
    "/assuntos -> /atendimentos: Atendimentos [app]",
    "/classificacoes -> /atendimentos: Atendimentos [app]",
    "/conexao -> /atendimentos: Atendimentos [app]",
    "/admin/setores -> /atendimentos: Atendimentos [app]",
    "/admin/usuarios -> /atendimentos: Atendimentos [app]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ]
}
```

webkit pwa:

```json
{
  "display": "standalone",
  "start_url": "/",
  "sw": true,
  "controlando": true
}
```

webkit-iphone13 login:

```json
{
  "jsNoLogin": 2,
  "senhaErrada": {
    "alerta": "E-mail ou senha incorretos.",
    "emailMantido": true,
    "senhaMantida": true,
    "foco": "BODY \"\n    Central de AtendimentoE-m\""
  },
  "administrador": {
    "url": "/dashboard",
    "titulo": "Dashboard",
    "chunks": [
      "lazy-app",
      "lazy-admin"
    ],
    "erros": 0
  },
  "supervisor": {
    "url": "/dashboard",
    "titulo": "Dashboard",
    "chunks": [
      "lazy-app",
      "lazy-admin"
    ],
    "erros": 0
  },
  "atendente": {
    "url": "/atendimentos",
    "titulo": "Atendimentos",
    "chunks": [
      "lazy-app"
    ],
    "erros": 0
  }
}
```

webkit-iphone13 login com chunk:

```json
{
  "lento": {
    "aviso": true,
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 1,
    "recargas": 0
  },
  "falha única": {
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 2,
    "recargas": 0
  },
  "falha persistente": {
    "avisoEstavel": true,
    "chegou": true,
    "url": "/atendimentos",
    "pedidos": 4,
    "recargas": 0
  }
}
```

webkit-iphone13 rotas:

```json
{
  "administrador": [
    "/ -> /dashboard: Dashboard [app,admin]",
    "/dashboard -> /dashboard: Dashboard [app,admin]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /modulos: Módulos [app,admin]",
    "/assuntos -> /assuntos: Assuntos [app,admin]",
    "/classificacoes -> /classificacoes: Classificações [app,admin]",
    "/conexao -> /conexao: Conexão do WhatsApp [app,admin]",
    "/admin/setores -> /admin/setores: Setores [app,admin]",
    "/admin/usuarios -> /admin/usuarios: Usuários [app,admin]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ],
  "supervisor": [
    "/ -> /dashboard: Dashboard [app,admin]",
    "/dashboard -> /dashboard: Dashboard [app,admin]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /modulos: Módulos [app,admin]",
    "/assuntos -> /assuntos: Assuntos [app,admin]",
    "/classificacoes -> /classificacoes: Classificações [app,admin]",
    "/conexao -> /conexao: Conexão do WhatsApp [app,admin]",
    "/admin/setores -> /admin/setores: Setores [app,admin]",
    "/admin/usuarios -> /dashboard: Dashboard [app,admin]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ],
  "atendente": [
    "/ -> /atendimentos: Atendimentos [app]",
    "/dashboard -> /atendimentos: Atendimentos [app]",
    "/atendimentos -> /atendimentos: Atendimentos [app]",
    "/atendimentos/:id -> /atendimentos/:id: Não encontrado [app]",
    "/chamados -> /chamados: Chamados [app]",
    "/chamados/:id -> /chamados/:id: Carla Carregamento [app]",
    "/contatos -> /contatos: Contatos [app]",
    "/orgaos -> /orgaos: Órgãos [app]",
    "/modulos -> /atendimentos: Atendimentos [app]",
    "/assuntos -> /atendimentos: Atendimentos [app]",
    "/classificacoes -> /atendimentos: Atendimentos [app]",
    "/conexao -> /atendimentos: Atendimentos [app]",
    "/admin/setores -> /atendimentos: Atendimentos [app]",
    "/admin/usuarios -> /atendimentos: Atendimentos [app]",
    "/admin/legado -> /admin/legado: Sistema legado [app,admin]",
    "/nao-existe -> /nao-existe: Não encontrado [app]"
  ]
}
```

webkit-iphone13 pwa:

```json
{
  "display": "standalone",
  "start_url": "/",
  "sw": true,
  "controlando": true
}
```
