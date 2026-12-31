import { readFileSync } from 'node:fs'
import { expect, request as apiRequest, type Page } from '@playwright/test'
import { admin, json, login, ok, seedSector, signIn, test, unique, userPassword } from './fixtures'

test.use({ serviceWorkers: 'block' })

const distDir = new URL('../dist/', import.meta.url)

function initialScripts() {
  const html = readFileSync(new URL('index.html', distDir), 'utf8')
  const urls = new Set<string>()
  for (const match of html.matchAll(/<script[^>]+src="([^"]+\.js)"/g)) urls.add(match[1])
  for (const match of html.matchAll(/<link[^>]+href="([^"]+\.js)"/g)) urls.add(match[1])
  return [...urls].sort()
}

async function trackLoads(page: Page) {
  await page.addInitScript(() => {
    const key = 'e2e:loads'
    sessionStorage.setItem(key, String(Number(sessionStorage.getItem(key) ?? '0') + 1))
  })
}

const loads = (page: Page) =>
  page.evaluate(() => Number(sessionStorage.getItem('e2e:loads') ?? '0'))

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
  const requested = new Set<string>()
  page.on('request', (request) => {
    const { pathname } = new URL(request.url())
    if (pathname.endsWith('.js')) requested.add(pathname)
  })

  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Central de Atendimento' })).toBeVisible()
  await page.waitForLoadState('networkidle')

  expect([...requested].sort()).toEqual(initialScripts())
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

  expect(
    [...requested].some((path) => /(UsersPage|ClassificationsPage|ModulesPage)-/.test(path)),
  ).toBe(false)
})

test('espera ao carregar uma página mostra o estado de carregamento', async ({ page }) => {
  await signIn(page, admin.email, admin.password)
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(/\/assets\/ContactsPage-[^/]+\.js$/, async (route) => {
    await gate
    await route.continue()
  })

  await page.getByRole('link', { name: 'Contatos', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Carregando')
  release()
  await expect(page).toHaveURL(/\/contatos$/)
  await expect(page.getByRole('heading', { name: 'Contatos' })).toBeVisible()
  await expect(page.getByRole('status')).toHaveCount(0)
})

test('falha ao carregar uma página mostra aviso e recupera sem recarregar', async ({ page }) => {
  await trackLoads(page)
  await signIn(page, admin.email, admin.password)
  const before = await loads(page)
  let failures = 0
  await page.route(/\/assets\/ContactsPage-[^/]+\.js$/, async (route) => {
    if (failures === 0) {
      failures += 1
      await route.abort('failed')
      return
    }
    await route.continue()
  })

  await page.getByRole('link', { name: 'Contatos', exact: true }).click()
  await expect(
    page.getByText('Não foi possível carregar esta tela. Verifique a conexão e tente novamente.'),
  ).toBeVisible()
  await page.waitForTimeout(300)
  expect(await loads(page)).toBe(before)

  await page.getByRole('button', { name: 'Tentar novamente' }).click()
  await expect(page).toHaveURL(/\/contatos$/)
  await expect(page.getByRole('heading', { name: 'Contatos' })).toBeVisible()
  expect(failures).toBe(1)
  expect(await loads(page)).toBe(before)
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

  let failures = 0
  await page.route(/\/(?:ConversasPage|TicketPage)-[^/]+\.js$/, async (route) => {
    if (failures === 0) {
      failures += 1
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

  await page.getByRole('button', { name: 'Tentar novamente' }).click()
  await expect(page.getByRole('region', { name: 'Conversa', exact: true })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toHaveValue('rascunho preservado')
  expect(failures).toBe(1)
  expect(await loads(page)).toBe(afterReload)
})
