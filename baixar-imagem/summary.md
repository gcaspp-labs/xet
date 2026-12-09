# Jornada baixar-imagem: PASSOU

Commit `ec1e8a979064645d034a282edd3e52a4ab71c0bc`, início 2026-12-09T04:08:03.222Z, duração 4 s.

### Passos

1. ok: Preparar setor, contato, órgão e uma imagem recebida (757 ms)
2. ok: Atendente assume pela fila e vê a imagem com Baixar (397 ms): `01-imagem-recebida.png`
3. ok: O clique em Baixar entrega o arquivo sem sair da conversa (139 ms): `02-imagem-baixada.png`
4. ok: Tab depois da miniatura alcança Baixar, com foco visível (96 ms): `03-foco-no-baixar.png`
5. ok: A miniatura continua abrindo o visualizador, que não tem Baixar (191 ms): `04-visualizador-sem-baixar.png`
6. ok: Imagem enviada pelo painel também tem Baixar (429 ms): `05-imagem-enviada-baixada.png`
7. ok: No atendimento encerrado, só leitura, o Baixar aparece e funciona (739 ms): `06-encerrado-so-leitura.png`, `07-encerrado-visualizador-sem-baixar.png`
8. ok: Estado final no banco (126 ms)

### Estado final observado

Imagens do chamado:

```json
[
  {
    "direction": "inbound",
    "type": "image",
    "file_name": null
  },
  {
    "direction": "outbound",
    "type": "image",
    "file_name": "recibo-dezembro.png"
  }
]
```
