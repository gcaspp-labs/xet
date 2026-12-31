# Jornada carregamento-webkit-retry: FALHOU no WebKit (retry e recarga não recuperam); Chromium e Firefox passaram

Commit `bf8a9a5baaec7531ff2e6a160acc8da7d165b3bd`, início 2026-12-31T19:46:22.631Z, duração 67 s.

### Passos

1. ok: Preparar setor e chamado (325 ms)
2. ok: webkit: arquivo ausente no servidor (404 real, sem interceptação); volta ao normal; Tentar novamente 3 vezes; depois recarregar (14104 ms): `01-webkit-404-preso.png`, `02-webkit-404-apos-recarregar.png`
3. ok: webkit: sem conexão; volta ao normal; Tentar novamente 3 vezes; depois recarregar (14149 ms): `03-webkit-offline-preso.png`, `04-webkit-offline-apos-recarregar.png`
4. ok: webkit-iphone13: arquivo ausente no servidor (404 real, sem interceptação); volta ao normal; Tentar novamente 3 vezes; depois recarregar (14069 ms): `05-webkit-iphone13-404-preso.png`, `06-webkit-iphone13-404-apos-recarregar.png`
5. ok: webkit-iphone13: sem conexão; volta ao normal; Tentar novamente 3 vezes; depois recarregar (14060 ms): `07-webkit-iphone13-offline-preso.png`, `08-webkit-iphone13-offline-apos-recarregar.png`
6. ok: chromium: arquivo ausente no servidor (404 real, sem interceptação); volta ao normal; Tentar novamente 3 vezes; depois recarregar (2448 ms)
7. ok: chromium: sem conexão; volta ao normal; Tentar novamente 3 vezes; depois recarregar (2329 ms)
8. ok: firefox: arquivo ausente no servidor (404 real, sem interceptação); volta ao normal; Tentar novamente 3 vezes; depois recarregar (2767 ms)
9. ok: firefox: sem conexão; volta ao normal; Tentar novamente 3 vezes; depois recarregar (2485 ms)

### Estado final observado

webkit, arquivo ausente no servidor (404 real, sem interceptação):

```json
{
  "retryRecuperou": false,
  "tentativas": 3,
  "pedidosComRespostaNosRetries": [],
  "recarregarAPaginaRecupera": false,
  "depoisDeRecarregar": {
    "url": "http://127.0.0.1:29795/admin/usuarios",
    "texto": "GCASPP Central de Atendimento Recolher menu Dashboard HELPDESK Atendimentos Chamados Contatos Conexão CADASTRO Órgãos Módulos Assuntos Setores Administrador da verificação Administrador Configurações Não foi possível carregar esta tela. Verifique a conexão e tente novamente. Tentar novamente",
    "status": []
  },
  "abaNovaRecupera": true
}
```

webkit, sem conexão:

```json
{
  "retryRecuperou": false,
  "tentativas": 3,
  "pedidosComRespostaNosRetries": [],
  "recarregarAPaginaRecupera": false,
  "depoisDeRecarregar": {
    "url": "http://127.0.0.1:29795/admin/usuarios",
    "texto": "GCASPP Central de Atendimento Recolher menu Dashboard HELPDESK Atendimentos Chamados Contatos Conexão CADASTRO Órgãos Módulos Assuntos Setores Administrador da verificação Administrador Configurações Não foi possível carregar esta tela. Verifique a conexão e tente novamente. Tentar novamente",
    "status": []
  },
  "abaNovaRecupera": true
}
```

webkit-iphone13, arquivo ausente no servidor (404 real, sem interceptação):

```json
{
  "retryRecuperou": false,
  "tentativas": 3,
  "pedidosComRespostaNosRetries": [],
  "recarregarAPaginaRecupera": false,
  "depoisDeRecarregar": {
    "url": "http://127.0.0.1:29795/admin/usuarios",
    "texto": "Abrir menu GCASPP Central de Atendimento Não foi possível carregar esta tela. Verifique a conexão e tente novamente. Tentar novamente",
    "status": []
  },
  "abaNovaRecupera": true
}
```

webkit-iphone13, sem conexão:

```json
{
  "retryRecuperou": false,
  "tentativas": 3,
  "pedidosComRespostaNosRetries": [],
  "recarregarAPaginaRecupera": false,
  "depoisDeRecarregar": {
    "url": "http://127.0.0.1:29795/admin/usuarios",
    "texto": "Abrir menu GCASPP Central de Atendimento Não foi possível carregar esta tela. Verifique a conexão e tente novamente. Tentar novamente",
    "status": []
  },
  "abaNovaRecupera": true
}
```

chromium, arquivo ausente no servidor (404 real, sem interceptação):

```json
{
  "retryRecuperou": true,
  "tentativas": 1,
  "pedidosComRespostaNosRetries": [
    200
  ]
}
```

chromium, sem conexão:

```json
{
  "retryRecuperou": true,
  "tentativas": 1,
  "pedidosComRespostaNosRetries": [
    200
  ]
}
```

firefox, arquivo ausente no servidor (404 real, sem interceptação):

```json
{
  "retryRecuperou": true,
  "tentativas": 1,
  "pedidosComRespostaNosRetries": [
    200
  ]
}
```

firefox, sem conexão:

```json
{
  "retryRecuperou": true,
  "tentativas": 1,
  "pedidosComRespostaNosRetries": [
    200
  ]
}
```
