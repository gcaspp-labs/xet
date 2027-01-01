import { readFileSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { expect, request as apiRequest, type Page } from '@playwright/test'
import { admin, json, login, ok, seedSector, signIn, test, unique, userPassword } from './fixtures'

test.use({ serviceWorkers: 'block' })

const distDir = new URL('../dist/', import.meta.url)
const assetsDir = new URL('assets/', distDir)
const INITIAL_GZIP_BUDGET = 200_000

function initialScripts() {
  const html = readFileSync(new URL('index.html', distDir), 'utf8')
  const urls = new Set<string>()
  for (const match of html.matchAll(/<script[^>]+src="([^"]+\.js)"/g)) urls.add(match[1])
  for (const match of html.matchAll(/<link[^>]+href="([^"]+\.js)"/g)) urls.add(match[1])
  return [...urls].sort()
}

function gzipBytes(pathname: string) {
  return gzipSync(readFileSync(new URL(`.${pathname}`, distDir))).length
}

function trackJsRequests(page: Page) {
  const requested = new Set<string>()
  page.on('request', (request) => {
    const { pathname } = new URL(request.url())
    if (pathname.endsWith('.js')) requested.add(pathname)
  })
  return requested
}

function expectInitialWithinBudget(requested: Set<string>) {
  expect([...requested].sort()).toEqual(initialScripts())
  const gzip = [...requested].reduce((sum, pathname) => sum + gzipBytes(pathname), 0)
  expect(gzip).toBeLessThanOrEqual(INITIAL_GZIP_BUDGET)
}

function chunkAsset(prefix: string) {
  const asset = readdirSync(assetsDir).find(
    (name) => name.startsWith(prefix) && name.endsWith('.js'),
  )
  if (!asset) throw new Error(`chunk ${prefix} não encontrado em dist/assets`)
  return asset
}

function chunkPattern(prefix: string) {
  const escaped = chunkAsset(prefix).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`/assets/${escaped}$`)
}

function builtVersion() {
  return JSON.parse(readFileSync(new URL('version.json', distDir), 'utf8')) as { id: string }
}

async function trackLoads(page: Page) {
  await page.addInitScript(() => {
    const key = 'e2e:loads'
    sessionStorage.setItem(key, String(Number(sessionStorage.getItem(key) ?? '0') + 1))
  })
}

const loads = (page: Page) =>
  page.evaluate(() => Number(sessionStorage.getItem('e2e:loads') ?? '0'))

async function fillLogin(page: Page, email: string, password: string) {
  await page.goto('/login')
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(password)
}

async function activeTicket(baseURL: string) {
  const { sector, agent } = await seedSector(baseURL)
  const api = await apiRequest.newContext({ baseURL })
  ok(await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } }))
  ok(await api.post(`/api/sectors/${sector.id}/connection`))
  ok(await api.post(`/api/test/messaging/sectors/${sector.id}/pair`))
  const { id, phone } = unique()
  const name = `Carregamento ${id}`
  ok(
    await api.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
      data: { externalMessageId: `E2E-${id}`, phone, contactName: name, body: 'Bom dia' },
    }),
  )
  await api.dispose()
  const agentApi = await apiRequest.newContext({ baseURL })
  ok(await agentApi.post('/api/auth/login', { data: { email: agent, password: userPassword } }))
  const [ticket] = await json<{ id: number }[]>(
    await agentApi.get(`/api/sectors/${sector.id}/tickets`),
  )
  ok(await agentApi.post(`/api/tickets/${ticket.id}/assign`))
  await agentApi.dispose()
  return { ticketId: ticket.id, agent }
}

test('o login busca somente os módulos iniciais do build', async ({ page }) => {
  const requested = trackJsRequests(page)

  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Central de Atendimento' })).toBeVisible()
  await page.waitForLoadState('networkidle')

  expectInitialWithinBudget(requested)
})

test('o build mantém apenas os chunks iniciais, lazy-app e lazy-admin', () => {
  const chunks = readdirSync(assetsDir)
    .filter((name) => name.endsWith('.js'))
    .sort()
  expect(chunks).toHaveLength(5)
  for (const name of chunks) {
    expect(name).toMatch(/^(index|field|rolldown-runtime|lazy-app|lazy-admin)-/)
  }
  expect(chunks.filter((name) => name.startsWith('lazy-app-'))).toHaveLength(1)
  expect(chunks.filter((name) => name.startsWith('lazy-admin-'))).toHaveLength(1)
})

for (const expired of [false, true]) {
  test(`${expired ? 'sessão expirada' : 'acesso anônimo'} em / não baixa módulos adiados antes do login`, async ({
    page,
    baseURL,
  }) => {
    if (expired) {
      await page
        .context()
        .addCookies([{ name: 'xet_session', value: 'sessao-expirada', url: baseURL! }])
    }
    const requested = trackJsRequests(page)

    await page.goto('/')
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.getByRole('heading', { name: 'Central de Atendimento' })).toBeVisible()
    await page.waitForLoadState('networkidle')

    expectInitialWithinBudget(requested)
  })
}

test('com sessão válida, / carrega o lazy-app depois de /auth/me confirmar', async ({ page }) => {
  await apiSignIn(page)
  let startRequest!: () => void
  let release!: () => void
  const started = new Promise<void>((resolve) => {
    startRequest = resolve
  })
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/auth/me', async (route) => {
    startRequest()
    await gate
    await route.continue()
  })
  const appChunk = chunkAsset('lazy-app-')
  let requested = false
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === `/assets/${appChunk}`) requested = true
  })

  await page.goto('/')
  await started
  await page.waitForTimeout(100)
  expect(requested).toBe(false)
  release()
  await expect.poll(() => requested).toBe(true)
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
})

test('link direto protegido inicia o lazy-app em paralelo à sessão', async ({ page }) => {
  await apiSignIn(page)
  let startRequest!: () => void
  let release!: () => void
  const started = new Promise<void>((resolve) => {
    startRequest = resolve
  })
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/auth/me', async (route) => {
    startRequest()
    await gate
    await route.continue()
  })
  const appChunk = chunkAsset('lazy-app-')
  let requested = false
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === `/assets/${appChunk}`) requested = true
  })

  await page.goto('/chamados')
  await started
  await expect.poll(() => requested).toBe(true)
  release()
  await expect(page).toHaveURL(/\/chamados$/)
  await expect(page.getByRole('heading', { name: 'Chamados' })).toBeVisible()
})

test('rota inexistente não antecipa o lazy-app antes da sessão', async ({ page }) => {
  let startRequest!: () => void
  let release!: () => void
  const started = new Promise<void>((resolve) => {
    startRequest = resolve
  })
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/auth/me', async (route) => {
    startRequest()
    await gate
    await route.continue()
  })
  const requested = trackJsRequests(page)

  await page.goto('/contatos/abc')
  await started
  await page.waitForTimeout(100)
  expect(requested.has(`/assets/${chunkAsset('lazy-app-')}`)).toBe(false)
  release()
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('heading', { name: 'Central de Atendimento' })).toBeVisible()
  await page.waitForLoadState('networkidle')
  expectInitialWithinBudget(requested)
})

test('link direto a rota parametrizada inicia o lazy-app em paralelo à sessão', async ({
  page,
}) => {
  let startRequest!: () => void
  let release!: () => void
  const started = new Promise<void>((resolve) => {
    startRequest = resolve
  })
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/auth/me', async (route) => {
    startRequest()
    await gate
    await route.continue()
  })
  const appChunk = chunkAsset('lazy-app-')
  let requested = false
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === `/assets/${appChunk}`) requested = true
  })

  await page.goto('/chamados/123')
  await started
  await expect.poll(() => requested).toBe(true)
  release()
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('heading', { name: 'Central de Atendimento' })).toBeVisible()
  await expect(page.getByRole('status')).toHaveCount(0)
})

test('acesso direto e navegação entre rotas carregam as páginas sob demanda', async ({ page }) => {
  await signIn(page, admin.email, admin.password)
  await page.goto('/admin/usuarios')
  await expect(page.getByRole('heading', { name: 'Usuários' })).toBeVisible()
  await page.goto('/modulos')
  await expect(page.getByRole('heading', { name: 'Módulos' })).toBeVisible()

  await page.getByRole('link', { name: 'Contatos', exact: true }).click()
  await expect(page).toHaveURL(/\/contatos$/)
  await expect(page.getByRole('heading', { name: 'Contatos' })).toBeVisible()

  await page.goBack()
  await expect(page).toHaveURL(/\/modulos$/)
  await expect(page.getByRole('heading', { name: 'Módulos' })).toBeVisible()
})

test('páginas de módulo já carregado não mostram o aviso de carregamento', async ({ page }) => {
  await signIn(page, admin.email, admin.password)
  await page.evaluate(() => {
    const state = { seen: 0 }
    Object.assign(window, { __loadingSeen: state })
    new MutationObserver(() => {
      const statuses = [...document.querySelectorAll('[role="status"]')]
      if (statuses.some((status) => status.textContent?.includes('Carregando'))) state.seen += 1
    }).observe(document.body, { childList: true, subtree: true, characterData: true })
  })

  await page.getByRole('link', { name: 'Contatos', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Contatos' })).toBeVisible()
  await page.getByRole('link', { name: 'Órgãos', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Órgãos' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Contatos' })).toBeVisible()
  await page.getByRole('link', { name: 'Órgãos', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Órgãos' })).toBeVisible()

  expect(
    await page.evaluate(
      () => (window as unknown as { __loadingSeen: { seen: number } }).__loadingSeen.seen,
    ),
  ).toBe(0)
})

test('perfil sem permissão não busca nem abre a página restrita', async ({ page, baseURL }) => {
  const { agent } = await seedSector(baseURL!)
  const requested = new Set<string>()
  page.on('request', (request) => {
    const { pathname } = new URL(request.url())
    if (pathname.endsWith('.js')) requested.add(pathname)
  })

  await signIn(page, agent, userPassword)
  for (const address of ['/admin/usuarios', '/classificacoes', '/modulos']) {
    await page.goto(address)
    await expect(page).toHaveURL(/\/atendimentos$/)
    await expect(page.getByRole('heading', { name: 'Atendimentos', exact: true })).toBeVisible()
  }

  expect(requested.has(`/assets/${chunkAsset('lazy-app-')}`)).toBe(true)
  expect(requested.has(`/assets/${chunkAsset('lazy-admin-')}`)).toBe(false)
})

test('espera ao carregar uma página mostra o estado de carregamento', async ({ page }) => {
  await fillLogin(page, admin.email, admin.password)
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(chunkPattern('lazy-app-'), async (route) => {
    await gate
    await route.continue()
  })

  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('status')).toContainText('Carregando')
  release()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await expect(page.getByRole('status')).toHaveCount(0)
})

test('fallback de módulo só aparece depois da autenticação aceita', async ({ page }) => {
  await fillLogin(page, admin.email, admin.password)
  let startRequest!: () => void
  let releaseLogin!: () => void
  const loginStarted = new Promise<void>((resolve) => {
    startRequest = resolve
  })
  const loginGate = new Promise<void>((resolve) => {
    releaseLogin = resolve
  })
  let releaseApp!: () => void
  const appGate = new Promise<void>((resolve) => {
    releaseApp = resolve
  })
  await page.route('**/api/auth/login', async (route) => {
    startRequest()
    await loginGate
    await route.continue()
  })
  await page.route(chunkPattern('lazy-app-'), async (route) => {
    await appGate
    await route.continue()
  })

  await page.getByRole('button', { name: 'Entrar' }).click()
  await loginStarted
  await expect(page.getByLabel('E-mail')).toBeVisible()
  await expect(page.getByLabel('Senha')).toBeVisible()
  await expect(page.getByRole('status')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeDisabled()

  releaseLogin()
  await expect(page.getByRole('status')).toContainText('Carregando')
  releaseApp()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await expect(page.getByRole('status')).toHaveCount(0)
})

test('falha ao carregar uma página mostra aviso e recupera sem recarregar', async ({ page }) => {
  await trackLoads(page)
  await fillLogin(page, admin.email, admin.password)
  const before = await loads(page)
  let failing = true
  let requests = 0
  await page.route(chunkPattern('lazy-app-'), async (route) => {
    requests += 1
    if (failing) {
      await route.abort('failed')
      return
    }
    await route.continue()
  })

  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(
    page.getByText('Não foi possível carregar esta tela. Verifique a conexão e tente novamente.'),
  ).toBeVisible()
  await page.waitForTimeout(300)
  expect(await loads(page)).toBe(before)

  failing = false
  await page.getByRole('button', { name: 'Tentar novamente' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  expect(requests).toBeGreaterThanOrEqual(2)
  expect(await loads(page)).toBe(before)
})

test('retry preserva foco e anúncio acessível no carregamento e na tela recuperada', async ({
  page,
}) => {
  await fillLogin(page, admin.email, admin.password)
  let failing = true
  let gated = false
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(chunkPattern('lazy-app-'), async (route) => {
    if (failing) {
      await route.abort('failed')
      return
    }
    if (gated) await gate
    await route.continue()
  })

  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('alert')).toContainText('Não foi possível carregar esta tela.')
  failing = false
  gated = true
  await page.getByRole('button', { name: 'Tentar novamente' }).click()
  const status = page.getByRole('status')
  await expect(status).toContainText('Carregando')
  await expect(status).toBeFocused()
  await expect(status).toHaveAttribute('aria-live', 'polite')
  await expect(status).toHaveAttribute('aria-atomic', 'true')

  release()
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await expect
    .poll(() => page.evaluate(() => Boolean(document.activeElement?.closest('main'))))
    .toBe(true)
})

async function apiSignIn(page: Page) {
  const response = await page.request.post('/api/auth/login', {
    data: { email: admin.email, password: admin.password },
  })
  expect(response.ok()).toBeTruthy()
}

test('falha transitória em rota administrativa recupera na mesma aba sem recarregar', async ({
  page,
}) => {
  await trackLoads(page)
  await apiSignIn(page)
  await page.goto('/contatos')
  await expect(page.getByRole('heading', { name: 'Contatos' })).toBeVisible()
  const before = await loads(page)
  const chunk = chunkPattern('lazy-admin-')
  let failing = true
  let requests = 0
  await page.route(chunk, async (route) => {
    requests += 1
    if (failing) {
      await route.fulfill({ status: 404, body: 'not found' })
      return
    }
    await route.continue()
  })

  await page.getByRole('button', { name: 'Configurações' }).click()
  await page.getByRole('menuitem', { name: 'Usuários' }).click()
  await expect(
    page.getByText('Não foi possível carregar esta tela. Verifique a conexão e tente novamente.'),
  ).toBeVisible()
  failing = false
  await page.getByRole('button', { name: 'Tentar novamente' }).click()
  await expect(page.getByRole('heading', { name: 'Usuários' })).toBeVisible()
  expect(await loads(page)).toBe(before)
  expect(requests).toBe(2)
  await expect(page.locator('link[rel="modulepreload"][href*="lazy-"]')).toHaveCount(0)
})

test('falha transitória em link direto recupera na mesma aba sem recarregar', async ({ page }) => {
  await trackLoads(page)
  await apiSignIn(page)
  const chunk = chunkPattern('lazy-app-')
  let failing = true
  let requests = 0
  await page.route(chunk, async (route) => {
    requests += 1
    if (failing) {
      await route.fulfill({ status: 404, body: 'not found' })
      return
    }
    await route.continue()
  })

  await page.goto('/contatos')
  await expect(
    page.getByText('Não foi possível carregar esta tela. Verifique a conexão e tente novamente.'),
  ).toBeVisible()
  const before = await loads(page)
  failing = false
  await page.getByRole('button', { name: 'Tentar novamente' }).click()
  await expect(page.getByRole('heading', { name: 'Contatos' })).toBeVisible()
  expect(await loads(page)).toBe(before)
  expect(requests).toBeGreaterThanOrEqual(2)
  await expect(page.locator('link[rel="modulepreload"][href*="lazy-"]')).toHaveCount(0)
})

test('falha transitória em link direto administrativo recupera na mesma aba', async ({ page }) => {
  await trackLoads(page)
  await apiSignIn(page)
  const chunk = chunkPattern('lazy-admin-')
  let failing = true
  let requests = 0
  await page.route(chunk, async (route) => {
    requests += 1
    if (failing) {
      await route.fulfill({ status: 404, body: 'not found' })
      return
    }
    await route.continue()
  })

  await page.goto('/admin/usuarios')
  await expect(
    page.getByText('Não foi possível carregar esta tela. Verifique a conexão e tente novamente.'),
  ).toBeVisible()
  const before = await loads(page)
  failing = false
  await page.getByRole('button', { name: 'Tentar novamente' }).click()
  await expect(page.getByRole('heading', { name: 'Usuários' })).toBeVisible()
  expect(await loads(page)).toBe(before)
  expect(requests).toBe(2)
  await expect(page.locator('link[rel="modulepreload"][href*="lazy-"]')).toHaveCount(0)
})

test('retry que falha de novo devolve o foco ao botão', async ({ page }) => {
  await fillLogin(page, admin.email, admin.password)
  let failing = true
  let gated = false
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(chunkPattern('lazy-app-'), async (route) => {
    if (failing) {
      await route.abort('failed')
      return
    }
    if (gated) {
      gated = false
      await gate
      await route.abort('failed')
      return
    }
    await route.continue()
  })

  await page.getByRole('button', { name: 'Entrar' }).click()
  const alert = page.getByRole('alert')
  await expect(alert).toContainText('Não foi possível carregar esta tela.')
  failing = false
  gated = true
  await page.getByRole('button', { name: 'Tentar novamente' }).click()
  const status = page.getByRole('status')
  await expect(status).toContainText('Carregando')
  await expect(status).toBeFocused()
  release()
  await expect(alert).toContainText('Não foi possível carregar esta tela.')
  const retry = page.getByRole('button', { name: 'Tentar novamente' })
  await expect(retry).toBeFocused()
  await retry.click()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
})

test('falha ao carregar o chamado preserva o rascunho e recupera ao tentar de novo', async ({
  page,
  baseURL,
}) => {
  const { ticketId, agent } = await activeTicket(baseURL!)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
  await trackLoads(page)
  await login(page, agent, userPassword)
  await expect(page).toHaveURL(/\/atendimentos$/)
  await expect(page.getByRole('heading', { name: 'Atendimentos', exact: true })).toBeVisible()

  await page.goto(`/chamados/${ticketId}`)
  await expect(page.getByRole('region', { name: 'Conversa', exact: true })).toBeVisible()
  const message = page.getByRole('textbox', { name: 'Mensagem' })
  await message.fill('rascunho preservado')

  let failing = true
  await page.route(chunkPattern('lazy-app-'), async (route) => {
    if (failing) {
      await route.abort('failed')
      return
    }
    await route.continue()
  })
  await page.reload()
  await expect(
    page.getByText('Não foi possível carregar esta tela. Verifique a conexão e tente novamente.'),
  ).toBeVisible()
  const afterReload = await loads(page)
  await page.waitForTimeout(300)
  expect(await loads(page)).toBe(afterReload)

  failing = false
  await page.getByRole('button', { name: 'Tentar novamente' }).click()
  await expect(page.getByRole('region', { name: 'Conversa', exact: true })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toHaveValue('rascunho preservado')
  expect(await loads(page)).toBe(afterReload)
})

test('módulo removido após deploy recarrega uma vez, sem ciclo, e preserva o rascunho', async ({
  page,
  baseURL,
}) => {
  const { ticketId, agent } = await activeTicket(baseURL!)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
  await trackLoads(page)
  await login(page, agent, userPassword)
  await expect(page).toHaveURL(/\/atendimentos$/)
  await expect(page.getByRole('heading', { name: 'Atendimentos', exact: true })).toBeVisible()

  await page.goto(`/chamados/${ticketId}`)
  await expect(page.getByRole('region', { name: 'Conversa', exact: true })).toBeVisible()
  await page.getByRole('textbox', { name: 'Mensagem' }).fill('rascunho preservado')

  const appChunk = chunkPattern('lazy-app-')
  const published = 'versao-nova-do-deploy'
  await page.route('**/version.json', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ id: published }),
    })
  })
  let chunkRequests = 0
  await page.route(appChunk, async (route) => {
    chunkRequests += 1
    await route.fulfill({ status: 404, body: 'not found' })
  })

  await page.reload()
  await expect(
    page.getByText('Não foi possível carregar esta tela. Verifique a conexão e tente novamente.'),
  ).toBeVisible()
  const stableLoads = await loads(page)
  const stableRequests = chunkRequests
  await page.waitForTimeout(500)
  expect(await loads(page)).toBe(stableLoads)
  expect(chunkRequests).toBe(stableRequests)
  expect(await page.evaluate(() => sessionStorage.getItem('xet.app-version-reloaded'))).toBe(
    published,
  )

  await page.unroute(appChunk)
  await page.getByRole('button', { name: 'Tentar novamente' }).click()
  await expect(page.getByRole('region', { name: 'Conversa', exact: true })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toHaveValue('rascunho preservado')
  expect(builtVersion().id).not.toBe(published)
})
