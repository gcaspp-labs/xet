# Jornada rotas-firefox: PASSOU

Commit `3760223df12a2b06846106a439b2b36cc6e2b5db`, início 2027-01-01T02:48:00.045Z, duração 54 s.

### Passos

1. ok: Preparar setor, pessoas e um chamado assumido (333 ms)
2. ok: Preparar sessões: anônimo, vencida, atendente, supervisor, administrador (281 ms)
3. ok: Matriz Firefox sem sessão: 84 combinações (52901 ms)
4. ok: Sem divergências (4 ms)

### Estado final observado

Firefox sem sessão:

```json
{
  "combinacoes": 84,
  "divergencias": [],
  "networkidleEstourado": [
    {
      "target": "/contatos/abc",
      "state": "anonimo",
      "origin": "http://127.0.0.1:26173",
      "url": "http://127.0.0.1:26173/login",
      "pending": [],
      "timeline": [
        "> http://127.0.0.1:26173/assets/rolldown-runtime-XKyaHtl9.js",
        "> http://127.0.0.1:26173/assets/field-D1z1FBmJ.js",
        "> http://127.0.0.1:26173/assets/index-BfPVk9Ga.css",
        "> http://127.0.0.1:26173/version.json",
        "> http://127.0.0.1:26173/apple-touch-icon.png",
        "> http://127.0.0.1:26173/favicon.svg?v=2",
        "> http://127.0.0.1:26173/api/auth/me",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-BR7ou2Vt.svg",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-escuro-DdUeu4_6.svg",
        "> http://127.0.0.1:26173/assets/ibm-plex-serif-latin-600-normal-DAxitmSu.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-600-normal-CuJfVYMP.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-400-normal-CDDApCn2.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-500-normal-6ng42L7E.woff2",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-BR7ou2Vt.svg",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-escuro-DdUeu4_6.svg"
      ],
      "h1": [
        "Central de Atendimento"
      ]
    },
    {
      "target": "/admin/legado/x",
      "state": "anonimo",
      "origin": "http://127.0.0.1:26173",
      "url": "http://127.0.0.1:26173/login",
      "pending": [],
      "timeline": [
        "> http://127.0.0.1:26173/assets/field-D1z1FBmJ.js",
        "> http://127.0.0.1:26173/assets/index-BfPVk9Ga.css",
        "> http://127.0.0.1:26173/version.json",
        "> http://127.0.0.1:26173/api/auth/me",
        "> http://127.0.0.1:26173/apple-touch-icon.png",
        "> http://127.0.0.1:26173/favicon.svg?v=2",
        "> http://127.0.0.1:26173/assets/ibm-plex-serif-latin-600-normal-DAxitmSu.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-600-normal-CuJfVYMP.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-400-normal-CDDApCn2.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-500-normal-6ng42L7E.woff2",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-BR7ou2Vt.svg",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-escuro-DdUeu4_6.svg",
        "x http://127.0.0.1:26173/assets/gcaspp-horizontal-escuro-DdUeu4_6.svg NS_BINDING_ABORTED",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-BR7ou2Vt.svg",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-escuro-DdUeu4_6.svg"
      ],
      "h1": [
        "Central de Atendimento"
      ]
    },
    {
      "target": "/dashboard",
      "state": "vencida",
      "origin": "http://127.0.0.1:26173",
      "url": "http://127.0.0.1:26173/login",
      "pending": [],
      "timeline": [
        "> http://127.0.0.1:26173/assets/field-D1z1FBmJ.js",
        "> http://127.0.0.1:26173/assets/index-BfPVk9Ga.css",
        "> http://127.0.0.1:26173/version.json",
        "> http://127.0.0.1:26173/apple-touch-icon.png",
        "> http://127.0.0.1:26173/favicon.svg?v=2",
        "> http://127.0.0.1:26173/api/auth/me",
        "> http://127.0.0.1:26173/assets/lazy-app-CJrSoASf.js",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-BR7ou2Vt.svg",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-escuro-DdUeu4_6.svg",
        "> http://127.0.0.1:26173/assets/ibm-plex-serif-latin-600-normal-DAxitmSu.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-600-normal-CuJfVYMP.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-400-normal-CDDApCn2.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-500-normal-6ng42L7E.woff2",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-BR7ou2Vt.svg",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-escuro-DdUeu4_6.svg"
      ],
      "h1": [
        "Central de Atendimento"
      ]
    },
    {
      "target": "/chamados/",
      "state": "vencida",
      "origin": "http://127.0.0.1:26173",
      "url": "http://127.0.0.1:26173/login",
      "pending": [],
      "timeline": [
        "> http://127.0.0.1:26173/assets/field-D1z1FBmJ.js",
        "> http://127.0.0.1:26173/assets/index-BfPVk9Ga.css",
        "> http://127.0.0.1:26173/version.json",
        "> http://127.0.0.1:26173/apple-touch-icon.png",
        "> http://127.0.0.1:26173/favicon.svg?v=2",
        "> http://127.0.0.1:26173/assets/lazy-app-CJrSoASf.js",
        "> http://127.0.0.1:26173/api/auth/me",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-BR7ou2Vt.svg",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-escuro-DdUeu4_6.svg",
        "> http://127.0.0.1:26173/assets/ibm-plex-serif-latin-600-normal-DAxitmSu.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-600-normal-CuJfVYMP.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-400-normal-CDDApCn2.woff2",
        "> http://127.0.0.1:26173/assets/ibm-plex-sans-latin-500-normal-6ng42L7E.woff2",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-BR7ou2Vt.svg",
        "> http://127.0.0.1:26173/assets/gcaspp-horizontal-escuro-DdUeu4_6.svg"
      ],
      "h1": [
        "Central de Atendimento"
      ]
    }
  ]
}
```
