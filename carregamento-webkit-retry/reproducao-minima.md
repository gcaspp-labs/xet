# Reprodução mínima (sem o app), WebKit 27.2, Chromium 156, Firefox 157

Página com um `import("./m.js")`; `m.js` responde 404 uma vez e volta.

| Cenário | WebKit: repetir o import | WebKit: após recarregar | WebKit: aba nova | Chromium / Firefox |
|---|---|---|---|---|
| só `import()` | ok | ok | ok | ok |
| `<link rel="modulepreload">` falho e depois `import()` | erro, sem pedido ao servidor | erro | ok | ok |
