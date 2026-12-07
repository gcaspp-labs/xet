import { defineConfig, devices } from '@playwright/test'

// Portas próprias para não colidir com servidores de desenvolvimento. O Makefile passa as da
// pasta (somadas ao XET_PORT_OFFSET do .env.ports); sem ele, valem as de sempre, que são as do CI.
const backendPort = Number(process.env.E2E_BACKEND_PORT ?? 18080)
const frontendPort = Number(process.env.E2E_FRONTEND_PORT ?? 15173)
const cnpjApiPort = Number(process.env.E2E_CNPJ_PORT ?? 18081)
// O servidor dos testes sobe com a transcrição ligada num serviço falso: a
// própria API serve o falso em /api/test/transcriber (só com MESSAGING_PROVIDER=fake),
// e as rotas /hold, /release, /fail, /invalid e /busy seguram a resposta,
// forçam falha e simulam o serviço ocupado.
const transcriberUrl = `http://localhost:${backendPort}/api/test/transcriber`

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // Na máquina de desenvolvimento, com outros programas abertos, mais navegadores em paralelo
  // esgotam a memória e param o sistema por segundos, estourando os tempos de espera dos testes.
  // Com mais de uma pasta rodando E2E ao mesmo tempo, E2E_WORKERS no .env.ports de cada uma
  // divide os navegadores entre elas.
  workers: process.env.CI ? undefined : Number(process.env.E2E_WORKERS || 4),
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${frontendPort}`,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // Microfone simulado (um tom contínuo) para a gravação de áudio, sem pedir permissão.
        permissions: ['microphone'],
        launchOptions: {
          args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
        },
      },
    },
  ],
  webServer: [
    {
      // API de CNPJ falsa: os testes nunca chamam o serviço real.
      command: 'node e2e/fake-cnpj-api.mjs',
      url: `http://localhost:${cnpjApiPort}/health`,
      env: { PORT: String(cnpjApiPort) },
    },
    {
      command: 'go run ./cmd/server',
      cwd: '../backend',
      url: `http://localhost:${backendPort}/health`,
      env: {
        HTTP_ADDR: `:${backendPort}`,
        DATABASE_URL: process.env.DATABASE_URL ?? '',
        COOKIE_SECURE: 'false',
        // WhatsApp simulado; as rotas /api/test/messaging controlam o celular falso.
        MESSAGING_PROVIDER: 'fake',
        CNPJ_API_URL: `http://localhost:${cnpjApiPort}/cnpj`,
        // Transcrição ligada no serviço falso da própria API (acima).
        TRANSCRIBER_URL: transcriberUrl,
        // Token fixo da API interna com o robô: os testes fazem o papel dele.
        // O mesmo valor está em internal/testapi e scripts/verify/scripts/launch.sh.
        LEGACY_ROBOT_TOKEN: 'xet-e2e-robot-token',
      },
    },
    {
      // Build de produção servido pelo vite preview (com o mesmo proxy de /api):
      // o servidor de desenvolvimento compila cada módulo no primeiro acesso, e
      // com vários navegadores em paralelo e o cache vazio (como no CI) os
      // primeiros carregamentos estouravam os tempos de espera dos testes.
      command: `npx vite build --logLevel warn && npx vite preview --port ${frontendPort} --strictPort`,
      url: `http://localhost:${frontendPort}`,
      timeout: 120_000,
      env: { BACKEND_URL: `http://localhost:${backendPort}` },
    },
  ],
})
