# Contêiner do robô do legado: Node 24 com o Chromium do Playwright.
#
# O robô é um app separado (spec #410): se o navegador travar, o backend e o
# WhatsApp continuam no ar. A senha do legado só existe no arquivo do Docker
# secret montado neste processo, nunca na imagem, no backend, no banco ou no log.

FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
COPY test ./test
RUN npm run build

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    LEGACY_HEADLESS=true \
    LEGACY_ROBOT_PORT=8090 \
    HOME=/home/robot
WORKDIR /app

# As dependências de runtime e o Chromium (com as bibliotecas do sistema) vêm
# antes do código: o navegador é o que muda menos. O download automático do
# `npm ci` é pulado porque o `playwright install` abaixo já instala o Chromium
# no caminho compartilhado do Playwright.
ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1
COPY package.json package-lock.json ./
RUN npm ci --omit=dev \
 && npx playwright install --with-deps chromium \
 && rm -rf /root/.npm /home/robot/.npm /var/lib/apt/lists/*

# O robô roda como usuário comum (uid 1001), nunca como root: o Chromium do
# Playwright já sobe sem o sandbox dele e só precisa de um HOME gravável, que
# este usuário tem. /home/robot pode já existir (o `playwright install` usa o
# HOME), então ele é criado/ajustado aqui e o dono passa a ser o robô, junto de
# /app e /ms-playwright: o navegador e o Node leem sem privilégio.
RUN groupadd --gid 1001 robot \
 && useradd --uid 1001 --gid robot --no-create-home --home-dir /home/robot \
      --shell /usr/sbin/nologin robot \
 && mkdir -p /home/robot \
 && chown -R robot:robot /home/robot /app /ms-playwright
USER robot

# Só o código de execução: os testes compilados (dist/test) ficam na imagem de
# compilação, onde o `npm test` roda; a imagem final leva apenas dist/src.
COPY --from=build /app/dist/src ./dist/src

# O processo é o PID 1 e trata SIGTERM: o laço tenta devolver o último
# resultado ao XET antes de sair (por isso o stop_grace_period de 20 s no
# Compose).
CMD ["node", "dist/src/main.js"]
