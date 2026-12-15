# Jornada fotos-agrupadas-navegacao: PASSOU

Commit `bc1f5eb5a1b035bac5091deb3209bb794e7e019a`, início 2026-12-15T22:08:50.246Z, duração 6 s.

### Passos

1. ok: Preparar setor, órgão, contato e chamado com fotos (1228 ms)
2. ok: Atendente assume o chamado e vê o grupo e as fotos avulsas (556 ms): `01-grupo-de-tres-na-conversa.png`
3. ok: Abrir uma foto do grupo e navegar pelas fotos do chamado (1407 ms): `02-visualizador-foto-2-de-5.png`, `03-visualizador-ultima-foto.png`
4. ok: Encerrar e abrir a ficha de Atendimentos com o mesmo grupo e navegação (1298 ms): `04-grupo-na-ficha.png`, `05-visualizador-na-ficha.png`
5. ok: Estado final no banco (328 ms)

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
