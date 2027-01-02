import {
  type APIRequestContext,
  type APIResponse,
  test as base,
  expect,
  type Locator,
  request,
  type Page,
  type Route,
} from '@playwright/test'

import { admin, userPassword } from './credentials'

export { admin, userPassword }

// O banco é compartilhado e acumula um setor por teste que usa seedSector. Em Chamados, o
// administrador busca a fila e os pendentes de todos os setores; com centenas de setores no fim
// da suíte, cada abertura da tela dispara milhares de requisições, satura o backend e derruba por
// tempo de espera testes de outras telas. Cada página autenticada passa a ver só os setores da
// própria jornada, criados por seedSector ou pela tela; a fila e o tempo real seguem do backend.
// Setor criado por chamada direta à API, fora de seedSector e do POST da própria página, não entra
// neste conjunto e fica invisível para a interface: crie-o por seedSector ou pela tela.
const testSectorIds = new Set<number>()
const scopedPages = new WeakSet<Page>()
// Uma página que já limita os setores por onlySectors mantém a lista exata que o teste escolheu.
const explicitSectorList = new WeakSet<Page>()

function isSectorList(body: unknown): body is SectorData[] {
  return (
    Array.isArray(body) &&
    body.every(
      (sector: unknown) =>
        typeof sector === 'object' &&
        sector !== null &&
        typeof (sector as { id?: unknown }).id === 'number',
    )
  )
}

async function filterSectorList(route: Route, keep: (sector: SectorData) => boolean) {
  await patchJson<unknown>(route, (body) =>
    isSectorList(body) ? body.filter((sector) => keep(sector)) : body,
  )
}

async function scopeSectorList(page: Page) {
  if (scopedPages.has(page) || explicitSectorList.has(page)) {
    return
  }
  scopedPages.add(page)
  await page.route('**/api/sectors', async (route) => {
    const request = route.request()
    if (request.method() === 'GET') {
      await filterSectorList(route, (sector) => testSectorIds.has(sector.id))
      return
    }
    if (request.method() === 'POST') {
      await forwardRoute(route, undefined, async (response) => {
        if (!response.ok()) {
          return
        }
        const sector = (await response.json()) as SectorData
        testSectorIds.add(sector.id)
      })
      return
    }
    await forwardRoute(route)
  })
}

export async function login(page: Page, email: string, password: string) {
  await scopeSectorList(page)
  await page.goto('/login')
  await page.getByLabel('E-mail').fill(email)
  await page.getByLabel('Senha').fill(password)
  await page.getByRole('button', { name: 'Entrar' }).click()
}

export async function signIn(page: Page, email: string, password: string) {
  await login(page, email, password)
  await expect(page).not.toHaveURL(/\/login$/)
  await page.goto('/chamados')
  await expect(page.getByRole('heading', { name: 'Chamados' })).toBeVisible()
}

export async function clearSession(page: Page) {
  await page.goto('about:blank')
  await page.request.post('/api/auth/logout')
  await page.context().clearCookies()
}

export function createHold() {
  let markRequested = () => {}
  const requested = new Promise<void>((resolve) => {
    markRequested = resolve
  })
  let release = () => {}
  const released = new Promise<void>((resolve) => {
    release = resolve
  })
  return { requested, markRequested, released, release }
}

export function unique() {
  const id = `${Date.now()}${Math.floor(Math.random() * 1000)}`.slice(-9)
  return { id, phone: `5511${id}` }
}

type SectorData = { id: number; name: string; phone: string | null }

export async function seedSector(baseURL: string, name?: string) {
  const api = await request.newContext({ baseURL })
  const login = await api.post('/api/auth/login', {
    data: { email: admin.email, password: admin.password },
  })
  expect(login.ok()).toBeTruthy()
  const { id } = unique()
  const sector = await api.post('/api/sectors', { data: { name: name ?? `Setor ${id}` } })
  expect(sector.ok()).toBeTruthy()
  const data = (await sector.json()) as SectorData
  testSectorIds.add(data.id)

  const createUser = async (role: 'agent' | 'supervisor') => {
    const email = `${role}.${id}@e2e.test`
    const response = await api.post('/api/users', {
      data: { name: `${role} ${id}`, email, role, sectorId: data.id, password: userPassword },
    })
    expect(response.ok()).toBeTruthy()
    return email
  }

  const result = {
    sector: data,
    supervisor: await createUser('supervisor'),
    agent: await createUser('agent'),
  }
  await api.dispose()
  return result
}

// Nome exibido do atendente criado por seedSector, a partir do e-mail.
export function agentDisplayName(email: string) {
  return email.replace(/^agent\.(\d+)@.*$/, 'agent $1')
}

export async function seedPendingWithNewTicket(baseURL: string) {
  const seed = await seedSector(baseURL)
  const adminApi = await request.newContext({ baseURL })
  await ok(
    await adminApi.post('/api/auth/login', {
      data: { email: admin.email, password: admin.password },
    }),
  )
  await ok(await adminApi.post(`/api/sectors/${seed.sector.id}/connection`))
  await ok(await adminApi.post(`/api/test/messaging/sectors/${seed.sector.id}/pair`))
  await adminApi.dispose()

  const api = await request.newContext({ baseURL })
  await ok(
    await api.post('/api/auth/login', { data: { email: seed.agent, password: userPassword } }),
  )
  const contact = `Cliente ${unique().id}`
  const phone = unique().phone
  const send = async (body: string) => {
    await ok(
      await api.post(`/api/test/messaging/sectors/${seed.sector.id}/receive`, {
        data: { externalMessageId: `E2E-${unique().id}`, phone, contactName: contact, body },
      }),
    )
  }
  const queued = async () => {
    const tickets = await json<{ id: number; status: string; contact: { name: string } }[]>(
      await api.get(`/api/sectors/${seed.sector.id}/tickets`),
    )
    const found = tickets.find((item) => item.status === 'queued' && item.contact.name === contact)
    expect(found).toBeTruthy()
    return found!
  }
  await send('Preciso da nota fiscal do serviço')
  const pending = await queued()
  await ok(await api.post(`/api/tickets/${pending.id}/assign`))
  await ok(
    await api.post(`/api/tickets/${pending.id}/pending`, {
      data: { reason: 'Aguardando a nota fiscal do serviço' },
    }),
  )
  await send('Voltei com a nota fiscal')
  const ticket = await queued()
  await api.dispose()
  return { ...seed, contact, phone, pendingId: pending.id, ticketId: ticket.id }
}

export function unrouteAfterEach() {
  test.afterEach(async ({ context }) => {
    await unrouteRoutes(...context.pages())
  })
}

// Erros de quando o teste ou a página termina com uma busca em voo; nenhuma conferência a espera.
// A página fechada é o sinal estruturado do fim do teste; as mensagens do Playwright ficam como
// apoio para quando o contexto fecha antes de a página aparecer fechada. Qualquer outro erro sobe
// para o teste, em vez de esconder uma falha real no tempo de espera.
function isTestTeardown(error: unknown, route?: Route) {
  if (error instanceof Error && error.name === 'TargetClosedError') {
    return true
  }
  if (route) {
    try {
      if (route.request().frame().page()?.isClosed()) {
        return true
      }
    } catch {
      // Requisição de service worker não tem frame; cai na checagem pela mensagem.
    }
  }
  const message = String(error)
  return (
    message.includes('Test ended') ||
    message.includes('Test timeout') ||
    message.includes('has been closed') ||
    message.includes('Page closed') ||
    message.includes('Request context disposed') ||
    message.includes('Response has been disposed')
  )
}

// Busca a resposta original, deixa o chamador ajustar o JSON e devolve para a página.
export async function patchJson<T>(
  route: Route,
  patch: (body: T) => unknown,
  options?: Parameters<Route['fetch']>[0],
) {
  try {
    const response = await route.fetch(options)
    if (!response.ok()) {
      await route.fulfill({ response })
      return
    }
    const body = (await response.json()) as T
    await route.fulfill({ response, json: patch(body) })
  } catch (error) {
    if (!isTestTeardown(error, route)) throw error
  }
}

// Busca a resposta original e devolve para a página sem ajustar o corpo. O `onResponse` roda antes
// de devolver, para o chamador ler a resposta original (ex.: registrar um setor criado).
export async function forwardRoute(
  route: Route,
  options?: Parameters<Route['fetch']>[0],
  onResponse?: (response: APIResponse) => Promise<void> | void,
) {
  try {
    const response = await route.fetch(options)
    await onResponse?.(response)
    await route.fulfill({ response })
  } catch (error) {
    if (!isTestTeardown(error, route)) throw error
  }
}

export async function unrouteRoutes(...pages: Page[]) {
  await Promise.all(
    pages.map((page) =>
      page.unrouteAll({ behavior: 'ignoreErrors' }).catch((error: unknown) => {
        if (!String(error).includes('has been closed')) throw error
      }),
    ),
  )
}

export const test = base.extend<{
  sectorScope: void
  onlySectors: (...ids: number[]) => Promise<void>
}>({
  // Cada teste começa sem os setores do anterior no mesmo processo do worker. É uma fixture auto
  // (roda em todo teste de todo arquivo) e não depende de `page`, então não cria página em teste
  // que só usa a API. Um hook no topo do módulo valeria só para o primeiro arquivo do worker,
  // porque o módulo é avaliado uma vez por worker.
  sectorScope: [
    async ({}, provide) => {
      testSectorIds.clear()
      await provide()
    },
    { auto: true },
  ],
  onlySectors: async ({ page }, provide) => {
    let routed = false
    await provide(async (...ids) => {
      routed = true
      explicitSectorList.add(page)
      await page.route('**/api/sectors', async (route) => {
        await filterSectorList(route, (sector) => ids.includes(sector.id))
      })
    })
    if (routed) {
      await unrouteRoutes(page)
    }
  },
})

declare global {
  interface Window {
    __toasts: string[]
    __socketOpen: boolean
  }
}

export async function trackSocket(page: Page) {
  await page.addInitScript(() => {
    window.__socketOpen = false
    const Real = window.WebSocket
    class Tracked extends Real {
      constructor(url: string | URL, protocols?: string | string[]) {
        super(url, protocols)
        this.addEventListener('open', () => {
          window.__socketOpen = true
        })
      }
    }
    window.WebSocket = Tracked
  })
}

export async function openWhenLive(
  page: Page,
  sectorId: number,
  url?: string,
  listPath = `/api/sectors/${sectorId}/tickets`,
) {
  if (url) {
    await page.goto(url, { waitUntil: 'commit' })
  } else {
    await page.reload({ waitUntil: 'commit' })
  }
  const queue = page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' && new URL(response.url()).pathname === listPath,
  )
  await (await queue).finished()
  await page.waitForFunction(() => window.__socketOpen)
}

export async function recordToasts(page: Page) {
  await page.addInitScript(() => {
    window.__toasts = []
    const check = () => {
      for (const toast of document.querySelectorAll('[data-sonner-toast]')) {
        const box = toast.getBoundingClientRect()
        const visible =
          box.width > 0 && box.height > 0 && toast.checkVisibility({ visibilityProperty: true })
        const text = toast.textContent ?? ''
        if (visible && !window.__toasts.includes(text)) {
          window.__toasts.push(text)
        }
      }
    }
    new MutationObserver(check).observe(document, {
      childList: true,
      subtree: true,
      attributes: true,
    })
    setInterval(check, 50)
  })
  return () => page.evaluate(() => window.__toasts)
}

function cnpjCheckDigit(prefix: string) {
  let sum = 0
  let weight = 2
  for (let i = prefix.length - 1; i >= 0; i--) {
    sum += (prefix.charCodeAt(i) - 48) * weight
    weight = weight === 9 ? 2 : weight + 1
  }
  const rest = sum % 11
  return rest < 2 ? '0' : String(11 - rest)
}

export function uniqueCnpj(alphanumeric = false) {
  const digits = unique().id.slice(-8)
  const base = alphanumeric
    ? `${digits.slice(0, 2)}AB${digits.slice(2, 6)}C${digits.slice(6)}1`
    : `${digits}0001`
  const first = cnpjCheckDigit(base)
  return base + first + cnpjCheckDigit(base + first)
}

export function formatCnpj(cnpj: string) {
  return `${cnpj.slice(0, 2)}.${cnpj.slice(2, 5)}.${cnpj.slice(5, 8)}/${cnpj.slice(8, 12)}-${cnpj.slice(12)}`
}

export const e2eBackendURL = `http://localhost:${process.env.E2E_BACKEND_PORT ?? 18080}`
export const e2eCnpjApiURL = `http://localhost:${process.env.E2E_CNPJ_PORT ?? 18081}`
export const e2eDbContainer = process.env.XET_E2E_DB_CONTAINER ?? 'xet-e2e-db'

export async function fakeCnpjResponse(cnpj: string, status: number, body: unknown = {}) {
  const response = await fetch(`${e2eCnpjApiURL}/responses/${cnpj}`, {
    method: 'PUT',
    body: JSON.stringify({ status, body }),
  })
  expect(response.ok).toBeTruthy()
}

type OrganizationData = {
  id: number
  name: string
  cnpj: string | null
  municipality: { id: number; name: string }
}

export const defaultMunicipality = 'Itu'

export async function municipalityId(api: APIRequestContext, name = defaultMunicipality) {
  const response = await api.get('/api/municipalities')
  expect(response.ok()).toBeTruthy()
  const municipalities = (await response.json()) as { id: number; name: string }[]
  return municipalities.find((municipality) => municipality.name === name)!.id
}

export async function seedDirectory(
  baseURL: string,
  organizations: { name: string; cnpj?: string; municipality?: string }[],
  contacts: { name: string; phone: string; organization: number; sector: number }[],
) {
  const api = await request.newContext({ baseURL })
  const login = await api.post('/api/auth/login', {
    data: { email: admin.email, password: admin.password },
  })
  expect(login.ok()).toBeTruthy()
  const created: OrganizationData[] = []
  for (const { municipality, ...org } of organizations) {
    const response = await api.post('/api/organizations', {
      data: { ...org, municipalityId: await municipalityId(api, municipality) },
    })
    expect(response.ok()).toBeTruthy()
    created.push((await response.json()) as OrganizationData)
  }
  for (const contact of contacts) {
    const response = await api.post('/api/contacts', {
      data: {
        name: contact.name,
        phone: contact.phone,
        organizationId: created[contact.organization].id,
        sectorIds: [contact.sector],
      },
    })
    expect(response.ok()).toBeTruthy()
  }
  await api.dispose()
  return created
}

export async function expectLockedDialog(
  page: Page,
  dialog: Locator,
  { field, cancel = 'Cancelar' }: { field?: string; cancel?: string } = {},
) {
  const text = 'Texto digitado antes de tentar fechar'
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Fechar', exact: true })).toHaveCount(0)
  if (field) {
    await dialog.getByLabel(field).fill(text)
  }
  await page.keyboard.press('Escape')
  await page.mouse.click(10, 300)
  await expect(dialog).toBeVisible()
  if (field) {
    await expect(dialog.getByLabel(field)).toHaveValue(text)
  }
  await dialog.getByRole('button', { name: cancel, exact: true }).click()
  await expect(dialog).toBeHidden()
}

export async function expectClosableDialog(page: Page, dialog: Locator, open: () => Promise<void>) {
  await open()
  await dialog.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(dialog).toBeHidden()
  await open()
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await open()
  await expect(dialog).toBeVisible()
  await page.mouse.click(10, 300)
  await expect(dialog).toBeHidden()
}

type Response = { ok(): boolean; json(): Promise<unknown> }

export const ok = (response: Response) => expect(response.ok()).toBeTruthy()

export const json = async <T>(response: Response) => {
  ok(response)
  return (await response.json()) as T
}

export async function adminApi(baseURL: string) {
  const api = await request.newContext({ baseURL })
  ok(await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } }))
  return api
}

export async function seedContact(
  baseURL: string,
  sectorId: number,
  name: string,
  phoneNumber: string,
) {
  const api = await adminApi(baseURL)
  const { id } = unique()
  const organization = await json<{ id: number; name: string }>(
    await api.post('/api/organizations', {
      data: { name: `Órgão ${id}`, municipalityId: await municipalityId(api) },
    }),
  )
  const contact = await json<{ id: number }>(
    await api.post('/api/contacts', {
      data: { name, phone: phoneNumber, organizationId: organization.id, sectorIds: [sectorId] },
    }),
  )
  await api.dispose()
  return { id: contact.id, organizationId: organization.id, organizationName: organization.name }
}

async function subjectId(api: APIRequestContext, sectorId: number, name: string) {
  for (let page = 1; ; page++) {
    const list = await json<{
      items: { id: number; name: string }[]
      total: number
      pageSize: number
    }>(await api.get(`/api/sectors/${sectorId}/subjects`, { params: { q: name, page } }))
    const found = list.items.find((item) => item.name === name)
    if (found) return found.id
    if (page * list.pageSize >= list.total) throw new Error(`Assunto não encontrado: ${name}`)
  }
}

export async function addSolutions(
  baseURL: string,
  sectorId: number,
  subject: string,
  bodies: string[],
) {
  const api = await adminApi(baseURL)
  const id = await subjectId(api, sectorId, subject)
  for (const body of bodies) {
    ok(await api.post(`/api/sectors/${sectorId}/subjects/${id}/solutions`, { data: { body } }))
  }
  await api.dispose()
}

export async function seedSubjects(
  baseURL: string,
  sectorId: number,
  list: Record<string, string[]>,
) {
  const api = await adminApi(baseURL)
  const module = await json<{ id: number }>(
    await api.post(`/api/sectors/${sectorId}/modules`, { data: { name: 'Sistema' } }),
  )
  for (const name of Object.keys(list)) {
    ok(await api.post(`/api/sectors/${sectorId}/subjects`, { data: { name, moduleId: module.id } }))
  }
  await api.dispose()
  for (const [name, bodies] of Object.entries(list)) {
    await addSolutions(baseURL, sectorId, name, bodies)
  }
}

export async function seedClosedTicket(baseURL: string, classificationId?: number) {
  const { sector, agent, supervisor } = await seedSector(baseURL)
  const { id, phone } = unique()
  const [organization] = await seedDirectory(
    baseURL,
    [{ name: `Prefeitura ${id}` }],
    [{ name: `Rita ${id}`, phone, organization: 0, sector: sector.id }],
  )

  const api = await request.newContext({ baseURL })
  ok(await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } }))
  ok(await api.post(`/api/sectors/${sector.id}/connection`))
  ok(await api.post(`/api/test/messaging/sectors/${sector.id}/pair`))
  const modules: { id: number }[] = []
  for (const name of ['Folha', 'Patrimônio']) {
    modules.push(
      await json(await api.post(`/api/sectors/${sector.id}/modules`, { data: { name } })),
    )
  }
  const otherAgent = `agent2.${id}@e2e.test`
  ok(
    await api.post('/api/users', {
      data: {
        name: `agent2 ${id}`,
        email: otherAgent,
        role: 'agent',
        sectorId: sector.id,
        password: userPassword,
      },
    }),
  )
  ok(
    await api.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
      data: { externalMessageId: `E2E-${id}`, phone, contactName: 'Rita', body: 'Contracheque' },
    }),
  )
  await api.dispose()

  const agentApi = await request.newContext({ baseURL })
  ok(await agentApi.post('/api/auth/login', { data: { email: agent, password: userPassword } }))
  const [ticket] = await json<{ id: number }[]>(
    await agentApi.get(`/api/sectors/${sector.id}/tickets`),
  )
  ok(await agentApi.post(`/api/tickets/${ticket.id}/assign`))
  ok(
    await agentApi.post(`/api/tickets/${ticket.id}/close`, {
      data: {
        subject: 'Contracheque',
        resolution: 'Enviada a segunda via.',
        moduleIds: modules.map((module) => module.id),
        organizationId: organization.id,
        classificationId: classificationId ?? null,
      },
    }),
  )
  await agentApi.dispose()
  return { ticketId: ticket.id, agent, otherAgent, supervisor, sector, modules, organization }
}

export async function seedTransferredTicket(baseURL: string) {
  const origin = await seedSector(baseURL)
  const destination = await seedSector(baseURL)
  const { id, phone } = unique()
  const contact = `Lúcia ${id}`
  await seedDirectory(
    baseURL,
    [{ name: `Prefeitura ${id}` }],
    [{ name: contact, phone, organization: 0, sector: origin.sector.id }],
  )

  const api = await request.newContext({ baseURL })
  ok(await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } }))
  for (const sectorId of [origin.sector.id, destination.sector.id]) {
    ok(await api.post(`/api/sectors/${sectorId}/connection`))
    ok(await api.post(`/api/test/messaging/sectors/${sectorId}/pair`))
  }
  ok(
    await api.post(`/api/test/messaging/sectors/${origin.sector.id}/receive`, {
      data: { externalMessageId: `E2E-${id}`, phone, contactName: contact, body: 'Folha de março' },
    }),
  )
  await api.dispose()

  const agentApi = await request.newContext({ baseURL })
  ok(
    await agentApi.post('/api/auth/login', {
      data: { email: origin.agent, password: userPassword },
    }),
  )
  const [ticket] = await json<{ id: number }[]>(
    await agentApi.get(`/api/sectors/${origin.sector.id}/tickets`),
  )
  ok(await agentApi.post(`/api/tickets/${ticket.id}/assign`))
  ok(
    await agentApi.post(`/api/tickets/${ticket.id}/sector-transfer`, {
      data: { sectorId: destination.sector.id },
    }),
  )
  await agentApi.dispose()
  return { ticketId: ticket.id, contact, origin, destination }
}

export async function seedMergedTicket(
  baseURL: string,
  { resumed = false }: { resumed?: boolean } = {},
) {
  const { sector, agent } = await seedSector(baseURL)
  const { id, phone } = unique()
  const contact = `Cliente ${id}`
  const [organization] = await seedDirectory(
    baseURL,
    [{ name: `Prefeitura ${id}` }],
    [{ name: contact, phone, organization: 0, sector: sector.id }],
  )

  const admins = await request.newContext({ baseURL })
  ok(
    await admins.post('/api/auth/login', {
      data: { email: admin.email, password: admin.password },
    }),
  )
  ok(await admins.post(`/api/sectors/${sector.id}/connection`))
  ok(await admins.post(`/api/test/messaging/sectors/${sector.id}/pair`))
  const module = await json<{ id: number }>(
    await admins.post(`/api/sectors/${sector.id}/modules`, { data: { name: 'Folha' } }),
  )
  await admins.dispose()

  const api = await request.newContext({ baseURL })
  ok(await api.post('/api/auth/login', { data: { email: agent, password: userPassword } }))
  const receive = async (body: string) =>
    ok(
      await api.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
        data: { externalMessageId: `E2E-${unique().id}`, phone, contactName: contact, body },
      }),
    )
  const queued = async () => {
    const tickets = await json<
      { id: number; protocol: string; status: string; contact: { name: string } }[]
    >(await api.get(`/api/sectors/${sector.id}/tickets`))
    const found = tickets.find(
      (ticket) => ticket.status === 'queued' && ticket.contact.name === contact,
    )
    expect(found).toBeTruthy()
    return found!
  }

  if (resumed) {
    await receive('Preciso da segunda via do contracheque')
    const original = await queued()
    ok(await api.post(`/api/tickets/${original.id}/assign`))
    ok(
      await api.post(`/api/tickets/${original.id}/pending`, {
        data: { reason: 'Aguardando o cliente' },
      }),
    )
    await receive('Agora preciso do comprovante de férias')
    const merged = await queued()
    ok(await api.post(`/api/tickets/${merged.id}/assign`))
    ok(
      await api.post(`/api/tickets/${merged.id}/resume-pending`, {
        data: { pendingTicketId: original.id },
      }),
    )
    await api.dispose()
    return { sector, agent, contact, merged, original }
  }

  await receive('Preciso da segunda via do contracheque')
  const original = await queued()
  ok(await api.post(`/api/tickets/${original.id}/assign`))
  ok(
    await api.post(`/api/tickets/${original.id}/pending`, {
      data: { reason: 'Aguardando o cliente' },
    }),
  )
  await receive('Agora preciso do comprovante de férias')
  const merged = await queued()
  ok(await api.post(`/api/tickets/${merged.id}/assign`))
  ok(
    await api.post(`/api/tickets/${merged.id}/close`, {
      data: {
        subject: 'Segunda via',
        resolution: 'Enviada por e-mail.',
        moduleIds: [module.id],
        organizationId: organization.id,
      },
    }),
  )
  ok(
    await api.post(`/api/tickets/${merged.id}/merge-into-pending`, {
      data: { pendingTicketId: original.id },
    }),
  )
  await api.dispose()
  return { sector, agent, contact, merged, original }
}

export async function seedTicketToMergeIntoPending(
  baseURL: string,
  {
    cancelled = false,
    secondPending = false,
  }: { cancelled?: boolean; secondPending?: boolean } = {},
) {
  const { sector, agent } = await seedSector(baseURL)
  const { id, phone } = unique()
  const contact = `Cliente ${id}`
  const reason = 'Aguardando a nota fiscal do serviço'
  const [organization] = await seedDirectory(
    baseURL,
    [{ name: `Prefeitura ${id}` }],
    [{ name: contact, phone, organization: 0, sector: sector.id }],
  )

  const admins = await request.newContext({ baseURL })
  ok(
    await admins.post('/api/auth/login', {
      data: { email: admin.email, password: admin.password },
    }),
  )
  ok(await admins.post(`/api/sectors/${sector.id}/connection`))
  ok(await admins.post(`/api/test/messaging/sectors/${sector.id}/pair`))
  const module = await json<{ id: number }>(
    await admins.post(`/api/sectors/${sector.id}/modules`, { data: { name: 'Folha' } }),
  )
  const otherAgent = `agent2.${id}@e2e.test`
  ok(
    await admins.post('/api/users', {
      data: {
        name: `agent2 ${id}`,
        email: otherAgent,
        role: 'agent',
        sectorId: sector.id,
        password: userPassword,
      },
    }),
  )
  await admins.dispose()

  const api = await request.newContext({ baseURL })
  ok(await api.post('/api/auth/login', { data: { email: agent, password: userPassword } }))
  const receive = async (body: string) =>
    ok(
      await api.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
        data: { externalMessageId: `E2E-${unique().id}`, phone, contactName: contact, body },
      }),
    )
  const queued = async () => {
    const tickets = await json<
      { id: number; protocol: string; status: string; contact: { name: string } }[]
    >(await api.get(`/api/sectors/${sector.id}/tickets`))
    const found = tickets.find(
      (ticket) => ticket.status === 'queued' && ticket.contact.name === contact,
    )
    expect(found).toBeTruthy()
    return found!
  }

  await receive('Preciso da segunda via do contracheque')
  const pending = await queued()
  ok(await api.post(`/api/tickets/${pending.id}/assign`))
  ok(
    await api.post(`/api/tickets/${pending.id}/pending`, {
      data: { reason },
    }),
  )
  let secondPendingId: number | undefined
  if (secondPending) {
    await receive('Ainda estou esperando a nota fiscal')
    const second = await queued()
    ok(await api.post(`/api/tickets/${second.id}/assign`))
    ok(
      await api.post(`/api/tickets/${second.id}/pending`, {
        data: { reason: `${reason} (segundo)` },
      }),
    )
    secondPendingId = second.id
  }
  await receive('Voltei, o comprovante veio errado')
  const closed = await queued()
  ok(await api.post(`/api/tickets/${closed.id}/assign`))
  const cancelReason = 'Cliente desistiu do comprovante'
  if (cancelled) {
    ok(await api.post(`/api/tickets/${closed.id}/cancel`, { data: { reason: cancelReason } }))
  } else {
    ok(
      await api.post(`/api/tickets/${closed.id}/close`, {
        data: {
          subject: 'Segunda via',
          resolution: 'Enviada por e-mail.',
          moduleIds: [module.id],
          organizationId: organization.id,
        },
      }),
    )
  }
  await api.dispose()
  return {
    sector,
    agent,
    otherAgent,
    contact,
    phone,
    organization,
    module,
    pendingId: pending.id,
    secondPendingId,
    ticketId: closed.id,
    reason,
    cancelReason,
  }
}

export async function chooseAction(page: Page, name: string) {
  await page.getByRole('button', { name: 'Mais ações' }).click()
  await page.getByRole('menuitem', { name, exact: true }).click()
}

export async function openColumnFilter(page: Page, name: string) {
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('table').getByRole('button', { name, exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
}

export async function openMenuAndWait(trigger: Locator) {
  await trigger.click()
  await expect(trigger.page().getByRole('menu')).toBeVisible()
}

export async function closeMenuWithEsc(page: Page) {
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
}

export async function queuedTicketId(page: Page, phone: string, sectorId?: number) {
  const sectors = sectorId
    ? [sectorId]
    : [(await json<{ sectorId: number }>(await page.request.get('/api/auth/me'))).sectorId]
  for (const id of sectors) {
    const tickets = await json<{ id: number; contact: { phone: string } }[]>(
      await page.request.get(`/api/sectors/${id}/tickets`),
    )
    const ticket = tickets.find((ticket) => ticket.contact.phone === phone)
    if (ticket) {
      return ticket.id
    }
  }
  throw new Error(`o chamado do telefone ${phone} não está na fila`)
}

export async function expectFieldOrder(root: Locator, selector: string, labels: string[]) {
  const texts = await root.locator(selector).allTextContents()
  expect(texts.filter((text) => labels.includes(text))).toEqual(labels)
}

export function modulesField(dialog: Locator) {
  return dialog.getByRole('group', { name: 'Módulos' })
}

export function modulesTrigger(dialog: Locator) {
  return dialog.locator('button[aria-label="Módulos"]')
}

export async function toggleModules(page: Page, dialog: Locator, names: string[]) {
  await modulesTrigger(dialog).click()
  for (const name of names) {
    await page.getByRole('checkbox', { name, exact: true }).click()
  }
  await modulesTrigger(dialog).click()
  await expect(page.getByRole('checkbox', { name: names[0], exact: true })).toHaveCount(0)
}

export async function openQueued(
  page: Page,
  contactName: string,
  phone: string,
  sectorId?: number,
) {
  await page.goto(`/chamados/${await queuedTicketId(page, phone, sectorId)}`)
  await expect(page.getByRole('heading', { name: contactName })).toBeVisible()
}

export async function topbarMetrics(heading: Locator) {
  return heading.evaluate((h1) => {
    const header = h1.closest('header')
    const inset = document.querySelector('[data-slot=sidebar-inset]')
    if (!header || !inset) throw new Error('Topbar ou conteúdo não encontrados')
    const title = h1.getBoundingClientRect()
    const subtitle = h1.nextElementSibling
    const blockBottom = subtitle ? subtitle.getBoundingClientRect().bottom : title.bottom
    const visible = (el: Element) => {
      const style = getComputedStyle(el)
      const rect = el.getBoundingClientRect()
      return (
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        style.position !== 'fixed' &&
        style.position !== 'absolute' &&
        rect.width > 0 &&
        rect.height > 0
      )
    }
    let next: Element | null = header.nextElementSibling
    while (next && !visible(next)) next = next.nextElementSibling
    const headerRect = header.getBoundingClientRect()
    const insetRect = inset.getBoundingClientRect()
    return {
      titleTop: title.top - insetRect.top,
      hasTextBeforeTitle: h1.previousElementSibling !== null,
      titleHeight: title.height,
      titleCenter: (title.top + title.bottom) / 2,
      blockBottom,
      contentTop: next ? next.getBoundingClientRect().top : null,
      contentGap: next ? next.getBoundingClientRect().top - blockBottom : null,
      headerHeight: headerRect.height,
    }
  })
}
