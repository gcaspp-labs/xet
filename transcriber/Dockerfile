# Estágio base: ffmpeg e as dependências fixas, sem o modelo. É a base dos testes,
# para o build da suíte não baixar o modelo do Whisper (cerca de 464 MB) no CI.
FROM python:3.12-slim AS base

ENV PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    OMP_NUM_THREADS=2

RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Estágio dos testes: `docker build --target test` inclui a pasta `tests/` e é o
# build do `make test-transcriber` (local e CI). Não leva o modelo: a suíte comum
# usa um motor falso. Roda offline para que um teste que crie o motor de verdade
# por engano falhe na hora, em vez de baixar o modelo escondido no CI.
FROM base AS test
ENV HF_HUB_OFFLINE=1
COPY app.py audio.py engine.py ./
COPY tests ./tests

# Estágio do modelo: baixa o Whisper small e o deixa dentro da imagem. Em execução
# o serviço roda com HF_HUB_OFFLINE=1, sem internet.
FROM base AS model
RUN python -c "from faster_whisper import download_model; download_model('small', output_dir='/models/small')"

ENV HF_HUB_OFFLINE=1 \
    MODEL_PATH=/models/small

# Teste com o modelo real (`TRANSCRIBER_MODEL_TEST=1`): junta o modelo com a pasta
# `tests/`, que a imagem de produção não tem. Fica fora do build do CI.
FROM model AS test-model
COPY app.py audio.py engine.py ./
COPY tests ./tests

# Imagem de produção: só o serviço. É o estágio padrão do build.
FROM model AS runtime
COPY app.py audio.py engine.py ./
RUN useradd --create-home --uid 10001 app \
    && chown -R app:app /models /app
USER app

EXPOSE 8000
CMD ["python", "app.py"]
