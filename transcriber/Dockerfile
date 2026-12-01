FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    OMP_NUM_THREADS=2

RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# O modelo fica dentro da imagem: em execução o serviço não precisa de internet.
RUN python -c "from faster_whisper import download_model; download_model('small', output_dir='/models/small')"

COPY app.py audio.py engine.py ./
COPY tests ./tests

RUN useradd --create-home --uid 10001 app \
    && chown -R app:app /models /app
USER app

ENV HF_HUB_OFFLINE=1 \
    MODEL_PATH=/models/small

EXPOSE 8000
CMD ["python", "app.py"]
