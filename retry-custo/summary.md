# Jornada retry-custo: FALHOU

Commit `3760223df12a2b06846106a439b2b36cc6e2b5db`, início 2027-01-01T02:50:14.006Z, duração 600 s.

### Passos

1. ok: Preparar setor, pessoas e um chamado assumido (345 ms)
2. ok: chromium: falha, segunda falha e recuperação na mesma aba (5908 ms): `01-falha-navegacao-admin.png`, `02-falha-link-app.png`, `03-falha-link-admin.png`, `04-falha-invalido-com-prefixo.png`
3. ok: chromium: link direto sem sessão com módulo falhando ou preso, depois login (31750 ms)
4. ok: firefox: falha, segunda falha e recuperação na mesma aba (7488 ms)
5. ok: firefox: link direto sem sessão com módulo falhando ou preso, depois login (33018 ms)
6. ok: webkit: falha, segunda falha e recuperação na mesma aba (7333 ms): `05-recuperado-webkit-navegacao-admin.png`, `06-recuperado-webkit-link-app.png`, `07-recuperado-webkit-link-admin.png`, `08-recuperado-webkit-invalido-com-prefixo.png`
7. ok: webkit: link direto sem sessão com módulo falhando ou preso, depois login (32256 ms)
8. ok: Custo: bytes por entrada e primeira abertura head x base (479143 ms)
9. FALHOU: Nenhum cenário falhou (3 ms)

### Falha

```text
Error: expect(received).toEqual(expected) // deep equality

- Expected  -  1
+ Received  + 86

- Array []
+ Array [
+   Object {
+     "engine": "chromium",
+     "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\"",
+     "mode": "abort",
+     "name": "anonimo parametrizada",
+     "ok": false,
+   },
+   Object {
+     "engine": "chromium",
+     "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\"",
+     "mode": "abort",
+     "name": "anonimo estatica",
+     "ok": false,
+   },
+   Object {
+     "engine": "chromium",
+     "error": "route.continue: Route is already handled!",
+     "mode": "preso",
+     "name": "anonimo parametrizada",
+     "ok": false,
+   },
+   Object {
+     "engine": "chromium",
+     "error": "route.continue: Route is already handled!",
+     "mode": "preso",
+     "name": "anonimo estatica",
+     "ok": false,
+   },
+   Object {
+     "engine": "firefox",
+     "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\"",
+     "mode": "abort",
+     "name": "anonimo parametrizada",
+     "ok": false,
+   },
+   Object {
+     "engine": "firefox",
+     "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\"",
+     "mode": "abort",
+     "name": "anonimo estatica",
+     "ok": false,
+   },
+   Object {
+     "engine": "firefox",
+     "error": "route.continue: Route is already handled!",
+     "mode": "preso",
+     "name": "anonimo parametrizada",
+     "ok": false,
+   },
+   Object {
+     "engine": "firefox",
+     "error": "route.continue: Route is already handled!",
+     "mode": "preso",
+     "name": "anonimo estatica",
+     "ok": false,
+   },
+   Object {
+     "engine": "webkit",
+     "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\"",
+     "mode": "abort",
+     "name": "anonimo parametrizada",
+     "ok": false,
+   },
+   Object {
+     "engine": "webkit",
+     "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\"",
+     "mode": "abort",
+     "name": "anonimo estatica",
+     "ok": false,
+   },
+   Object {
+     "engine": "webkit",
+     "error": "route.continue: Route is already handled!",
+     "mode": "preso",
+     "name": "anonimo parametrizada",
+     "ok": false,
+   },
+   Object {
+     "engine": "webkit",
+     "error": "route.continue: Route is already handled!",
+     "mode": "preso",
+     "name": "anonimo estatica",
+     "ok": false,
+   },
+ ]
    at captureRawStack (/home/thz/.t3/worktrees/xet/t3-12b280df-0580c6b778ba17e5/frontend/node_modules/playwright-core/lib/coreBundle.js:9282:17)
    at callMatcherAsStep (/home/thz/.t3/worktrees/xet/t3-12b280df-0580c6b778ba17e5/frontend/node_modules/playwright/lib/matchers/expect.js:13316:57)
    at Object.toEqual (/home/thz/.t3/worktrees/xet/t3-12b280df-0580c6b778ba17e5/frontend/node_modules/playwright/lib/matchers/expect.js:13308:23)
    at /home/thz/.t3/worktrees/xet/t3-12b280df-0580c6b778ba17e5/.verify-app/runs/run-20261231-233709/retry-custo.mjs:173:90
    at Journey.step (/home/thz/.t3/worktrees/xet/t3-12b280df-0580c6b778ba17e5/scripts/verify/scripts/journey-lib.mjs:163:27)
    at /home/thz/.t3/worktrees/xet/t3-12b280df-0580c6b778ba17e5/.verify-app/runs/run-20261231-233709/retry-custo.mjs:173:11
    at async journey (/home/thz/.t3/worktrees/xet/t3-12b280df-0580c6b778ba17e5/scripts/verify/scripts/journey-lib.mjs:561:5)
    at async file:///home/thz/.t3/worktrees/xet/t3-12b280df-0580c6b778ba17e5/.verify-app/runs/run-20261231-233709/retry-custo.mjs:16:1
```

Máquina no momento da falha. Num tempo esgotado, confira isto antes de atribuir ao código:

```text
               total       usada       livre    compart.  buff/cache  disponível
Mem.:          15412        8702        1723        1075        7060        6709
Swap:           7705        6676        1029

procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu
 1  0 6836944 1764948  668 7229516   3   70   342  1791 3642    4  1  1 98  0  0  0
 0  0 6836944 1764956  668 7229096   0    0     0     0 1640 2290  0  0 100 0  0  0
```

### Estado final observado

Retry e falhas:

```json
{
  "total": 36,
  "ok": 24,
  "falhas": [
    {
      "engine": "chromium",
      "name": "anonimo parametrizada",
      "mode": "abort",
      "ok": false,
      "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\""
    },
    {
      "engine": "chromium",
      "name": "anonimo estatica",
      "mode": "abort",
      "ok": false,
      "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\""
    },
    {
      "engine": "chromium",
      "name": "anonimo parametrizada",
      "mode": "preso",
      "ok": false,
      "error": "route.continue: Route is already handled!"
    },
    {
      "engine": "chromium",
      "name": "anonimo estatica",
      "mode": "preso",
      "ok": false,
      "error": "route.continue: Route is already handled!"
    },
    {
      "engine": "firefox",
      "name": "anonimo parametrizada",
      "mode": "abort",
      "ok": false,
      "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\""
    },
    {
      "engine": "firefox",
      "name": "anonimo estatica",
      "mode": "abort",
      "ok": false,
      "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\""
    },
    {
      "engine": "firefox",
      "name": "anonimo parametrizada",
      "mode": "preso",
      "ok": false,
      "error": "route.continue: Route is already handled!"
    },
    {
      "engine": "firefox",
      "name": "anonimo estatica",
      "mode": "preso",
      "ok": false,
      "error": "route.continue: Route is already handled!"
    },
    {
      "engine": "webkit",
      "name": "anonimo parametrizada",
      "mode": "abort",
      "ok": false,
      "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\""
    },
    {
      "engine": "webkit",
      "name": "anonimo estatica",
      "mode": "abort",
      "ok": false,
      "error": "expect(locator).toHaveText(expected) failed  Locator:  locator('h1').first() Expected: \"Chamados\""
    },
    {
      "engine": "webkit",
      "name": "anonimo parametrizada",
      "mode": "preso",
      "ok": false,
      "error": "route.continue: Route is already handled!"
    },
    {
      "engine": "webkit",
      "name": "anonimo estatica",
      "mode": "preso",
      "ok": false,
      "error": "route.continue: Route is already handled!"
    }
  ]
}
```

Custo (mediana de 7, HTTP/1.1 do vite preview, cache desligado):

```json
[
  {
    "rede": "sem limite",
    "entrada": "chamado assumido",
    "base": {
      "ms": 245,
      "faixa": "240–254",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 273,
      "faixa": "265–297",
      "js": 4,
      "gzip": 466658
    }
  },
  {
    "rede": "sem limite",
    "entrada": "/login",
    "base": {
      "ms": 267,
      "faixa": "257–286",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 95,
      "faixa": "91–103",
      "js": 3,
      "gzip": 185242
    }
  },
  {
    "rede": "sem limite",
    "entrada": "/",
    "base": {
      "ms": 240,
      "faixa": "225–260",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 98,
      "faixa": "93–103",
      "js": 3,
      "gzip": 185242
    }
  },
  {
    "rede": "sem limite",
    "entrada": "link parametrizado sem sessão",
    "base": {
      "ms": 243,
      "faixa": "231–250",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 95,
      "faixa": "92–105",
      "js": 4,
      "gzip": 466658
    }
  },
  {
    "rede": "sem limite",
    "entrada": "/contatos/abc sem sessão",
    "base": {
      "ms": 242,
      "faixa": "231–260",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 100,
      "faixa": "96–104",
      "js": 3,
      "gzip": 185242
    }
  },
  {
    "rede": "100 ms 10 Mbit",
    "entrada": "chamado assumido",
    "base": {
      "ms": 1423,
      "faixa": "1418–1429",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 1434,
      "faixa": "1431–1439",
      "js": 4,
      "gzip": 466658
    }
  },
  {
    "rede": "100 ms 10 Mbit",
    "entrada": "/login",
    "base": {
      "ms": 917,
      "faixa": "911–922",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 444,
      "faixa": "441–953",
      "js": 3,
      "gzip": 185242
    }
  },
  {
    "rede": "100 ms 10 Mbit",
    "entrada": "/",
    "base": {
      "ms": 919,
      "faixa": "914–921",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 926,
      "faixa": "924–929",
      "js": 3,
      "gzip": 185242
    }
  },
  {
    "rede": "100 ms 10 Mbit",
    "entrada": "link parametrizado sem sessão",
    "base": {
      "ms": 920,
      "faixa": "916–922",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 923,
      "faixa": "918–932",
      "js": 4,
      "gzip": 466658
    }
  },
  {
    "rede": "100 ms 10 Mbit",
    "entrada": "/contatos/abc sem sessão",
    "base": {
      "ms": 923,
      "faixa": "913–932",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 927,
      "faixa": "919–935",
      "js": 3,
      "gzip": 185242
    }
  },
  {
    "rede": "300 ms 1,6 Mbit",
    "entrada": "chamado assumido",
    "base": {
      "ms": 4717,
      "faixa": "4639–4721",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 4653,
      "faixa": "4646–4657",
      "js": 4,
      "gzip": 466658
    }
  },
  {
    "rede": "300 ms 1,6 Mbit",
    "entrada": "/login",
    "base": {
      "ms": 3720,
      "faixa": "3690–3742",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 2131,
      "faixa": "2123–2134",
      "js": 3,
      "gzip": 185242
    }
  },
  {
    "rede": "300 ms 1,6 Mbit",
    "entrada": "/",
    "base": {
      "ms": 3697,
      "faixa": "3691–3707",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 2129,
      "faixa": "2118–2140",
      "js": 3,
      "gzip": 185242
    }
  },
  {
    "rede": "300 ms 1,6 Mbit",
    "entrada": "link parametrizado sem sessão",
    "base": {
      "ms": 3698,
      "faixa": "3632–3716",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 2127,
      "faixa": "2119–2141",
      "js": 4,
      "gzip": 466658
    }
  },
  {
    "rede": "300 ms 1,6 Mbit",
    "entrada": "/contatos/abc sem sessão",
    "base": {
      "ms": 3701,
      "faixa": "3642–3711",
      "js": 1,
      "gzip": 478621
    },
    "head": {
      "ms": 2129,
      "faixa": "2126–2134",
      "js": 3,
      "gzip": 185242
    }
  }
]
```
