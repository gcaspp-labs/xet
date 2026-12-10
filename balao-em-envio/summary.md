# Jornada balao-em-envio: PASSOU

Commit `73a86c21467ceb11625d9c7043fe87329b393477`, início 2026-12-10T10:00:11.710Z, duração 3 s.

### Passos

1. ok: Preparar setor conectado, atendente e contato (522 ms)
2. ok: Atendente assume o chamado (576 ms)
3. ok: Texto em envio tem a coloração do enviado, com a citação (721 ms): `01-texto-em-envio.png`, `02-texto-enviado.png`
4. ok: Documento em envio tem o mesmo visual do enviado (485 ms): `03-documento-em-envio.png`, `04-documento-enviado.png`
5. ok: Estado final no banco (128 ms)

### Estado final observado

Cores em envio:

```json
{
  "balao": {
    "fundo": "rgb(1, 70, 111)",
    "texto": "rgb(255, 255, 255)",
    "borda": "rgb(1, 70, 111)"
  },
  "status": {
    "fundo": "rgba(0, 0, 0, 0)",
    "texto": "rgb(255, 255, 255)",
    "borda": "rgb(212, 212, 216)"
  },
  "citacao": {
    "fundo": "oklab(0.999994 0.0000455678 0.0000200868 / 0.1)",
    "texto": "rgb(255, 255, 255)",
    "borda": "rgb(255, 255, 255)"
  }
}
```

Cores depois de enviar:

```json
{
  "balao": {
    "fundo": "rgb(1, 70, 111)",
    "texto": "rgb(255, 255, 255)",
    "borda": "rgb(1, 70, 111)"
  },
  "status": {
    "fundo": "rgba(0, 0, 0, 0)",
    "texto": "rgb(255, 255, 255)",
    "borda": "rgb(212, 212, 216)"
  },
  "citacao": {
    "fundo": "oklab(0.999994 0.0000455678 0.0000200868 / 0.1)",
    "texto": "rgb(255, 255, 255)",
    "borda": "rgb(255, 255, 255)"
  }
}
```

Mensagens do chamado:

```json
[
  {
    "direction": "inbound",
    "type": "text",
    "body": "Bom dia, preciso de ajuda",
    "status": null
  },
  {
    "direction": "outbound",
    "type": "text",
    "body": "*Atendente1 811711296:*\nVou verificar para você",
    "status": "sent"
  },
  {
    "direction": "outbound",
    "type": "document",
    "body": "*Atendente1 811711296:*\nComprovante de dezembro",
    "status": "sent"
  }
]
```
