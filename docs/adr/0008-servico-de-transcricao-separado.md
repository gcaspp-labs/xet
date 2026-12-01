# Serviço de transcrição separado, em Python, com o modelo dentro da imagem

A transcrição dos áudios recebidos do WhatsApp roda num serviço próprio, `transcriber`, em Python, e não dentro do backend Go. O motor (faster-whisper, sobre o Whisper) só existe em Python; isolá-lo num contêiner permite limitar a 2 CPUs e 2 GB de memória sem competir com o resto do XET e sem trazer um runtime Python para dentro do backend. O serviço recebe o arquivo pelo pedido — não acessa o volume de mídia — e atende só na rede interna do Compose, sem porta publicada: o áudio não sai do servidor da empresa.

O modelo `small` roda em CPU com `compute_type=int8`, em português, com `cpu_threads=2` e `beam_size=5` — os parâmetros medidos na #398 (11 s por minuto de áudio, pico de 899 MB). Ele é baixado no build e fica dentro da imagem; em execução o serviço usa `HF_HUB_OFFLINE=1` e não precisa de internet. As versões de `faster-whisper`, `av` (PyAV), `numpy` e `ctranslate2` ficam fixas na combinação testada, e o áudio é convertido com ffmpeg para wav 16 kHz mono antes de virar amostras para o `transcribe`: o PyAV 14 tirou o argumento `metadata_errors` que o `decode_audio` do faster-whisper usa, e o serviço não depende dessa função.

Uma transcrição por vez: um pedido que chega enquanto outro roda recebe "ocupado". A fila, o limite de 10 minutos por áudio e o tempo limite de 5 minutos são do backend, que é o único cliente do serviço.

## Consequências

- A imagem carrega o modelo (cerca de 464 MB) e o build precisa de internet para baixá-lo; o contêiner em execução, não.
- O `make up` passa a construir a imagem do `transcriber`, e o backend espera o healthcheck `service_healthy` dele para subir.
- O serviço é um componente novo para monitorar, com healthcheck e logs próprios.
- Trocar o motor (modelo maior, GPU, outro idioma) mexe só neste serviço: o contrato HTTP com o backend continua o mesmo.
- Os testes do serviço rodam dentro da imagem; o teste com o modelo real fica marcado, fora da suíte comum.
