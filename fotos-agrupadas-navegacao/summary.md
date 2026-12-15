# Jornada fotos-agrupadas-navegacao: PASSOU

Commit `7a5f492acafc043a922a57507bda16e5b13ea70d`, início 2026-12-15T22:29:54.789Z, duração 8 s.

### Passos

1. ok: Preparar setor, órgão, contato e chamado com fotos (1147 ms)
2. ok: Atendente assume o chamado e vê o grupo e as fotos avulsas (875 ms): `01-grupo-de-tres-na-conversa.png`
3. ok: Responsável reage e clica na citação que aponta para uma foto do grupo (815 ms): `02-reacao-na-foto-do-grupo.png`, `03-citacao-aponta-para-foto-do-grupo.png`
4. ok: Abrir uma foto do grupo e navegar pelas fotos do chamado (1554 ms): `04-visualizador-foto-2-de-5.png`, `05-visualizador-ultima-foto.png`
5. ok: Encerrar e abrir a ficha de Atendimentos com o mesmo grupo e navegação (1369 ms): `06-grupo-na-ficha.png`, `07-visualizador-na-ficha.png`
6. ok: Estado final no banco (448 ms)

### Estado final observado

Mensagens do chamado:

```json
[
  {
    "type": "image",
    "body": null,
    "tem_midia": true
  },
  {
    "type": "image",
    "body": null,
    "tem_midia": true
  },
  {
    "type": "image",
    "body": null,
    "tem_midia": true
  },
  {
    "type": "image",
    "body": "Foto com legenda",
    "tem_midia": true
  },
  {
    "type": "image",
    "body": null,
    "tem_midia": true
  },
  {
    "type": "text",
    "body": "Confirmando a foto",
    "tem_midia": false
  }
]
```

Reações da foto citada:

```json
[
  {
    "side": "sector",
    "emoji": "❤️"
  }
]
```

Situação do chamado:

```json
[
  {
    "status": "closed"
  }
]
```
