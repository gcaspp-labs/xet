# Transcriber

Serviço Python que transcreve os áudios recebidos do WhatsApp para o XET. Roda
num contêiner próprio no `deploy/compose.yml`, só na rede interna do Compose
(`internal: true`, compartilhada apenas com o backend), sem porta publicada: o
backend o chama por HTTP e o contêiner não tem rota para fora. O áudio não sai
do servidor.

## Contrato

- `POST /transcribe`: o corpo são os bytes do áudio (ogg/opus do WhatsApp).
  Responde `200 {"text": "..."}` ou um erro com `{"error": "..."}` curto.
- `GET /health`: responde `200` só quando o modelo está carregado. É o
  healthcheck do Compose.
- Uma transcrição por vez: um pedido que chega enquanto outro roda recebe
  `429 {"error": "busy"}`. A fila e o tempo limite de 5 minutos são do backend.

## Motor e versões

- `faster-whisper` 1.2.1 com o modelo `small`, `compute_type=int8`,
  `language=pt`, `cpu_threads=2` e `beam_size=5` (parâmetros do teste da #398).
- `av` (PyAV) 13.1.0, `numpy` 2.5.5 e `ctranslate2` 4.9.1, fixados junto com o
  faster-whisper na combinação testada: o PyAV 14 tirou o argumento
  `metadata_errors` que o `decode_audio` usa, e um numpy/ctranslate2 novo pode
  quebrar a imagem do mesmo jeito. O serviço não chama `decode_audio`: converte
  o áudio com ffmpeg para wav 16 kHz mono e passa as amostras ao `transcribe`.
- O modelo é baixado no build e fica dentro da imagem; em execução o serviço
  roda com `HF_HUB_OFFLINE=1`, sem internet.

## Build e execução

Da raiz do repositório:

```bash
docker build -t xet-transcriber transcriber/
docker run --rm -p 127.0.0.1:8000:8000 xet-transcriber
curl http://127.0.0.1:8000/health
curl --data-binary @fala.ogg http://127.0.0.1:8000/transcribe
```

A porta publicada acima serve só para testar na máquina; no `deploy/compose.yml`
o serviço não publica porta.

## Testes

A suíte comum usa um motor falso e um tom gerado pelo ffmpeg: não precisa do
modelo. Ela roda no estágio `test` da imagem, que leva a pasta `tests/` e não
baixa o Whisper — a imagem de produção não tem a suíte. O mesmo alvo roda no
local e no CI:

```bash
make test-transcriber
```

que faz, por baixo:

```bash
docker build --target test -t xet-transcriber-test transcriber/
docker run --rm xet-transcriber-test python -m unittest discover -s tests -t .
```

O teste com o modelo real fica fora da suíte comum e só roda com
`TRANSCRIBER_MODEL_TEST=1`. Ele usa o modelo embutido na imagem e gera uma fala
sintetizada com o filtro `flite` do ffmpeg (nenhum dado de cliente). Como o
estágio `test` não leva o modelo, ele usa o estágio `test-model`, que tem o
modelo e a pasta `tests/`:

```bash
docker build --target test-model -t xet-transcriber-model-test transcriber/
docker run --rm -e TRANSCRIBER_MODEL_TEST=1 xet-transcriber-model-test python -m unittest tests.test_model
```

## Limites

- O corpo do pedido vai até 25 MB; o limite de 10 minutos por áudio é do
  backend (#570).
- No Compose, o serviço tem 2 CPUs e 2 GB de memória, sem swap extra.
