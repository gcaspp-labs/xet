# Jornada qa-auth-form: PASSOU

Commit `f35c6c176190e0e8ed921146275143267ee4caa4`, início 2026-12-31T20:44:54.882Z, duração 71 s.

### Passos

1. ok: Preparar setor e chamado (322 ms)
2. ok: chromium: formulário e foco durante autenticação e erro (base x head) (14336 ms): `01-chromium-durante-1.png`, `02-chromium-depois-1.png`, `03-chromium-durante-2.png`, `04-chromium-depois-2.png`, `05-chromium-durante-3.png`, `06-chromium-depois-3.png`, `07-chromium-durante-4.png`, `08-chromium-depois-4.png`, `09-chromium-durante-5.png`, `10-chromium-depois-5.png`
3. ok: chromium: erro, nova tentativa certa; carregamento só depois do login aceito (1555 ms): `11-chromium-aceito-carregando.png`
4. ok: firefox: formulário e foco durante autenticação e erro (base x head) (17097 ms): `12-firefox-durante-1.png`, `13-firefox-depois-1.png`, `14-firefox-durante-2.png`, `15-firefox-depois-2.png`, `16-firefox-durante-3.png`, `17-firefox-depois-3.png`, `18-firefox-durante-4.png`, `19-firefox-depois-4.png`, `20-firefox-durante-5.png`, `21-firefox-depois-5.png`
5. ok: firefox: erro, nova tentativa certa; carregamento só depois do login aceito (1843 ms): `22-firefox-aceito-carregando.png`
6. ok: webkit: formulário e foco durante autenticação e erro (base x head) (15450 ms): `23-webkit-durante-1.png`, `24-webkit-depois-1.png`, `25-webkit-durante-2.png`, `26-webkit-depois-2.png`, `27-webkit-durante-3.png`, `28-webkit-depois-3.png`, `29-webkit-durante-4.png`, `30-webkit-depois-4.png`, `31-webkit-durante-5.png`, `32-webkit-depois-5.png`
7. ok: webkit: erro, nova tentativa certa; carregamento só depois do login aceito (1728 ms): `33-webkit-aceito-carregando.png`
8. ok: webkit-iphone13: formulário e foco durante autenticação e erro (base x head) (15753 ms): `34-webkit-iphone13-durante-1.png`, `35-webkit-iphone13-depois-1.png`, `36-webkit-iphone13-durante-2.png`, `37-webkit-iphone13-depois-2.png`, `38-webkit-iphone13-durante-3.png`, `39-webkit-iphone13-depois-3.png`, `40-webkit-iphone13-durante-4.png`, `41-webkit-iphone13-depois-4.png`, `42-webkit-iphone13-durante-5.png`, `43-webkit-iphone13-depois-5.png`
9. ok: webkit-iphone13: erro, nova tentativa certa; carregamento só depois do login aceito (1755 ms): `44-webkit-iphone13-aceito-carregando.png`

### Estado final observado

chromium autenticação:

```json
[
  {
    "caso": "Enter na senha, 401",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-1@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-1@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-1@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-1@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "clique em Entrar, 401",
    "base": {
      "durante": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-2@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-2@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-2@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-2@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "senha mostrada durante o pedido, 401",
    "base": {
      "durante": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-3@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-3@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-3@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-3@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "falha de rede no login",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-4@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-4@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-4@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-4@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "500 no login",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-5@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-5@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-5@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-5@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  }
]
```

chromium sucesso:

```json
{
  "pendente": {
    "foco": "password",
    "mesmoFormulario": true,
    "formularioSumiu": false,
    "carregandoVisto": false,
    "email": "atendente1.894882849@verify.test",
    "senha": 28,
    "tipo": "password",
    "pressionado": "false",
    "botaoEntrarDesabilitado": true
  },
  "aceito": {
    "foco": "DIV[status] \"Carregando…\"",
    "url": "/login",
    "formularios": 0
  },
  "fim": {
    "url": "/atendimentos",
    "erros": 0
  }
}
```

firefox autenticação:

```json
[
  {
    "caso": "Enter na senha, 401",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-7@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-7@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-7@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-7@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "clique em Entrar, 401",
    "base": {
      "durante": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-8@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-8@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-8@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-8@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "senha mostrada durante o pedido, 401",
    "base": {
      "durante": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-9@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-9@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-9@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-9@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "falha de rede no login",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-10@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-10@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-10@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-10@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "500 no login",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-11@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-11@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-11@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-11@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  }
]
```

firefox sucesso:

```json
{
  "pendente": {
    "foco": "password",
    "mesmoFormulario": true,
    "formularioSumiu": false,
    "carregandoVisto": false,
    "email": "atendente1.894882849@verify.test",
    "senha": 28,
    "tipo": "password",
    "pressionado": "false",
    "botaoEntrarDesabilitado": true
  },
  "aceito": {
    "foco": "DIV[status] \"Carregando…\"",
    "url": "/login",
    "formularios": 0
  },
  "fim": {
    "url": "/atendimentos",
    "erros": 0
  }
}
```

webkit autenticação:

```json
[
  {
    "caso": "Enter na senha, 401",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-13@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-13@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-13@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-13@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "clique em Entrar, 401",
    "base": {
      "durante": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-14@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-14@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-14@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-14@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "senha mostrada durante o pedido, 401",
    "base": {
      "durante": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-15@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-15@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-15@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-15@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "falha de rede no login",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-16@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-16@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-16@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-16@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "500 no login",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-17@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-17@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-17@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-17@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  }
]
```

webkit sucesso:

```json
{
  "pendente": {
    "foco": "password",
    "mesmoFormulario": true,
    "formularioSumiu": false,
    "carregandoVisto": false,
    "email": "atendente1.894882849@verify.test",
    "senha": 28,
    "tipo": "password",
    "pressionado": "false",
    "botaoEntrarDesabilitado": true
  },
  "aceito": {
    "foco": "DIV[status] \"Carregando…\"",
    "url": "/login",
    "formularios": 0
  },
  "fim": {
    "url": "/atendimentos",
    "erros": 0
  }
}
```

webkit-iphone13 autenticação:

```json
[
  {
    "caso": "Enter na senha, 401",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-19@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-19@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-19@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-19@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "clique em Entrar, 401",
    "base": {
      "durante": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-20@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-20@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-20@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "body",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-20@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "senha mostrada durante o pedido, 401",
    "base": {
      "durante": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-21@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-21@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-21@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "Ocultar senha",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-21@verify.test",
        "senha": 10,
        "tipo": "text",
        "pressionado": "true",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "falha de rede no login",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-22@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-22@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-22@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-22@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  },
  {
    "caso": "500 no login",
    "base": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-23@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-23@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    },
    "head": {
      "durante": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-23@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": true
      },
      "depois": {
        "foco": "password",
        "mesmoFormulario": true,
        "formularioSumiu": false,
        "carregandoVisto": false,
        "email": "errada-23@verify.test",
        "senha": 10,
        "tipo": "password",
        "pressionado": "false",
        "botaoEntrarDesabilitado": false
      },
      "posts": 1,
      "errosDePagina": 0
    }
  }
]
```

webkit-iphone13 sucesso:

```json
{
  "pendente": {
    "foco": "password",
    "mesmoFormulario": true,
    "formularioSumiu": false,
    "carregandoVisto": false,
    "email": "atendente1.894882849@verify.test",
    "senha": 28,
    "tipo": "password",
    "pressionado": "false",
    "botaoEntrarDesabilitado": true
  },
  "aceito": {
    "foco": "DIV[status] \"Carregando…\"",
    "url": "/login",
    "formularios": 0
  },
  "fim": {
    "url": "/atendimentos",
    "erros": 0
  }
}
```

Divergências:

```json
[]
```
