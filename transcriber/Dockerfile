# Estágio comum: dependências e o modelo. O modelo fica dentro da imagem: em
# execução o serviço não precisa de internet.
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

RUN python -c "from faster_whisper import download_model; download_model('small', output_dir='/models/small')"

ENV HF_HUB_OFFLINE=1 \
    MODEL_PATH=/models/small

# Estágio dos testes: `docker build --target test` inclui a pasta `tests/` e é
# o único que a tem, para a imagem de produção não levar a suíte junto.
FROM base AS test
COPY app.py audio.py engine.py ./
COPY tests ./tests

# Imagem de produção: só o serviço. É o estágio padrão do build.
FROM base AS runtime
COPY app.py audio.py engine.py ./
RUN useradd --create-home --uid 10001 app \
    && chown -R app:app /models /app
USER app

EXPOSE 8000
CMD ["python", "app.py"]
