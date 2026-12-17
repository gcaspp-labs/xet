import {
  type APIRequestContext,
  type ElementHandle,
  expect,
  type Locator,
  type Page,
  request as apiRequest,
} from '@playwright/test'
import { clearSession, seedSector, signIn, test, unique, userPassword } from './fixtures'

type Ticket = { id: number; contact: { name: string } }

const closedTable = (page: Page) => page.getByRole('table', { name: 'Atendimentos' })
const PAGE_SIZE = 10
const CLOSED = PAGE_SIZE + 3

async function receive(page: Page, sectorId: number, phone: string, name: string, body: string) {
  const response = await page.request.post(`/api/test/messaging/sectors/${sectorId}/receive`, {
    data: {
      externalMessageId: `E2E-${unique().id}-${Math.random()}`,
      phone,
      contactName: name,
      body,
    },
  })
  expect(response.ok()).toBeTruthy()
}

async function seedClosed(page: Page, sectorId: number) {
  const { id } = unique()
  for (let i = 0; i < CLOSED - 1; i++) {
    await receive(
      page,
      sectorId,
      `5511${id}${i.toString().padStart(2, '0')}`,
      `Cliente ${id} ${i}`,
      'Olá',
    )
  }
  const long = `5511${id}99`
  for (let i = 0; i < 40; i++) {
    await receive(page, sectorId, long, `Cliente longo ${id}`, `Mensagem número ${i} do histórico`)
  }
  const list = await page.request.get(`/api/sectors/${sectorId}/tickets`)
  const tickets = (await list.json()) as Ticket[]
  expect(tickets).toHaveLength(CLOSED)
  for (const ticket of tickets) {
    const assigned = await page.request.post(`/api/tickets/${ticket.id}/assign`)
    expect(assigned.ok()).toBeTruthy()
    const cancelled = await page.request.post(`/api/tickets/${ticket.id}/cancel`, {
      data: { reason: 'Engano.' },
    })
    expect(cancelled.ok()).toBeTruthy()
  }
  const longTicket = tickets.find((ticket) => ticket.contact.name === `Cliente longo ${id}`)!
  return { longTicketId: longTicket.id }
}

async function prepare(page: Page, baseURL: string) {
  const { sector, agent } = await seedSector(baseURL)
  await signIn(page, agent, userPassword)
  const closed = await seedClosed(page, sector.id)
  return { ...closed, sectorId: sector.id }
}

async function pageScrolls(page: Page) {
  return page.evaluate(
    () =>
      Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) >
      window.innerHeight,
  )
}

async function expectInViewport(page: Page, locator: Locator) {
  const box = await locator.boundingBox()
  const viewport = page.viewportSize()!
  expect(box).not.toBeNull()
  expect(box!.y).toBeGreaterThanOrEqual(0)
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height)
}

async function scrollerOf(locator: Locator) {
  const handle = await locator.evaluateHandle((element) => {
    for (let node: Element | null = element; node; node = node.parentElement) {
      const overflow = getComputedStyle(node).overflowY
      if (overflow === 'auto' || overflow === 'scroll') return node
    }
    return null
  })
  const element = handle.asElement()
  expect(element).not.toBeNull()
  return element as ElementHandle<HTMLElement>
}

async function expectScrollsAlone(page: Page, inside: Locator, last: Locator) {
  const scroller = await scrollerOf(inside)
  const overflows = await scroller.evaluate(
    (element) => element.scrollHeight > element.clientHeight,
  )
  expect(overflows).toBe(true)
  await scroller.evaluate((element) => element.scrollTo({ top: element.scrollHeight }))
  const box = (await scroller.boundingBox())!
  const lastBox = (await last.boundingBox())!
  expect(lastBox.y + lastBox.height).toBeLessThanOrEqual(box.y + box.height + 1)
  expect(await pageScrolls(page)).toBe(false)
}

async function chooseTextSize(page: Page, name: 'Padrão' | 'Grande' | 'Maior') {
  await page.getByRole('button', { name: 'Configurações' }).click()
  await page.getByRole('menuitemradio', { name }).click()
  await page.keyboard.press('Escape')
}

async function expectListFixed(page: Page) {
  const rows = closedTable(page).locator('tbody').getByRole('row')
  await expect(rows).toHaveCount(PAGE_SIZE)
  const pagination = page.getByRole('navigation', { name: 'Paginação' })
  await expect(pagination).toBeVisible()
  expect(await pageScrolls(page)).toBe(false)
  await expectInViewport(page, pagination)
  await expectInViewport(page, page.getByRole('searchbox', { name: 'Buscar chamados' }))
  await expectScrollsAlone(page, rows.first(), rows.last())
  await expectInViewport(page, pagination)
  await expectInViewport(page, page.getByRole('columnheader', { name: /Protocolo/ }))
}

test.describe('desktop 1440×900', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('a página não rola, a lista rola no painel e a paginação continua funcionando', async ({
    page,
    baseURL,
  }) => {
    await prepare(page, baseURL!)
    await page.goto('/atendimentos')
    await expect(page.getByRole('heading', { name: 'Atendimentos' })).toBeVisible()
    await expectListFixed(page)

    await page.getByRole('button', { name: 'Página 2' }).click()
    const rows = closedTable(page).locator('tbody').getByRole('row')
    await expect(rows).toHaveCount(CLOSED - PAGE_SIZE)
    expect(await pageScrolls(page)).toBe(false)
    await expectInViewport(page, page.getByRole('navigation', { name: 'Paginação' }))
  })

  test('com o bloco ao vivo aberto ou recolhido, a lista da tabela rola e a paginação fica à vista', async ({
    page,
    baseURL,
  }) => {
    const { sectorId } = await prepare(page, baseURL!)
    const { id } = unique()
    for (let index = 0; index < 5; index++) {
      await receive(
        page,
        sectorId,
        `5511${id}${index.toString().padStart(2, '0')}`,
        `Cliente vivo ${id} ${index}`,
        'Olá',
      )
    }
    await page.goto('/atendimentos')
    await expect(page.getByRole('heading', { name: 'Atendimentos' })).toBeVisible()
    const block = page.getByRole('region', { name: 'Ao vivo', exact: true })
    await expect(block).toBeVisible()
    await expect(page.getByRole('button', { name: 'Recolher Ao vivo' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    await expectListFixed(page)

    await block.getByRole('button', { name: 'Recolher Ao vivo' }).click()
    await expect(block.getByRole('button', { name: 'Abrir Ao vivo' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    await expectListFixed(page)
  })

  test('a ficha do atendimento não rola a página; a conversa rola no painel', async ({
    page,
    baseURL,
  }) => {
    const { longTicketId } = await prepare(page, baseURL!)
    await page.goto(`/atendimentos/${longTicketId}`)
    const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
    await expect(conversation).toContainText('Mensagem número 39 do histórico')
    expect(await pageScrolls(page)).toBe(false)
    const history = conversation.getByRole('list')
    await expectScrollsAlone(page, history, history.getByRole('listitem').last())
    await expectInViewport(page, page.getByRole('region', { name: 'Atendimento', exact: true }))
  })
})

test.describe('tamanhos de texto', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('em Grande e Maior a página continua sem rolar e a lista rola no painel', async ({
    page,
    baseURL,
  }) => {
    await prepare(page, baseURL!)
    await page.goto('/atendimentos')
    await expect(page.getByRole('heading', { name: 'Atendimentos' })).toBeVisible()
    for (const size of ['Grande', 'Maior'] as const) {
      await chooseTextSize(page, size)
      await expectListFixed(page)
    }
    await chooseTextSize(page, 'Padrão')
  })
})

test.describe('celular 390×844', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  for (const size of ['', 'large', 'larger']) {
    test(`a página não rola e a lista rola no painel, com o texto ${size || 'padrão'}`, async ({
      page,
      baseURL,
    }) => {
      if (size) {
        await page.addInitScript((value) => localStorage.setItem('text-size', value), size)
      }
      await prepare(page, baseURL!)
      await page.goto('/atendimentos')
      await expect(page.getByRole('heading', { name: 'Atendimentos' })).toBeVisible()
      const block = page.getByRole('region', { name: 'Ao vivo', exact: true })
      await expect(block).toBeVisible()
      const cards = page.getByRole('list', { name: 'Atendimentos' }).getByRole('listitem')
      await expect(cards).toHaveCount(PAGE_SIZE)
      expect(await pageScrolls(page)).toBe(false)
      await expectInViewport(
        page,
        page.getByRole('banner').first().getByRole('button', { name: 'Abrir menu' }),
      )
      await expectInViewport(page, page.getByRole('navigation', { name: 'Paginação' }))
      const search = page.getByRole('searchbox', { name: 'Buscar chamados' })
      const register = page.getByRole('button', { name: 'Registrar atendimento', exact: true })
      await expectInViewport(page, search)
      await expect(register).toBeVisible()
      await expect(page.getByRole('button', { name: /^Filtros/ })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Novo atendimento' })).toHaveCount(0)
      const blockBox = (await block.boundingBox())!
      const searchBox = (await search.boundingBox())!
      const registerBox = (await register.boundingBox())!
      const cardBox = (await cards.first().boundingBox())!
      expect(searchBox.y).toBeGreaterThanOrEqual(blockBox.y + blockBox.height - 1)
      expect(registerBox.y).toBeGreaterThanOrEqual(blockBox.y + blockBox.height - 1)
      expect(cardBox.y).toBeGreaterThanOrEqual(searchBox.y + searchBox.height - 1)
      expect(cardBox.y).toBeGreaterThanOrEqual(registerBox.y + registerBox.height - 1)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true)
      expect(await pageScrolls(page)).toBe(false)
    })
  }

  for (const size of ['', 'large', 'larger']) {
    test(`a barra com busca, Registrar atendimento e etiquetas fica entre o Ao vivo e os cartões, com o texto ${size || 'padrão'}`, async ({
      page,
      baseURL,
    }) => {
      if (size) {
        await page.addInitScript((value) => localStorage.setItem('text-size', value), size)
      }
      await prepare(page, baseURL!)
      await page.goto('/atendimentos?contato=Cliente')
      await expect(page.getByRole('heading', { name: 'Atendimentos' })).toBeVisible()
      const block = page.getByRole('region', { name: 'Ao vivo', exact: true })
      const search = page.getByRole('searchbox', { name: 'Buscar chamados' })
      const register = page.getByRole('button', { name: 'Registrar atendimento', exact: true })
      const filters = page.getByRole('button', { name: /^Filtros/ })
      const tag = page.locator('[data-filter-tag="contato"]')
      const clear = page.getByRole('button', { name: 'Limpar filtros' }).first()
      await expect(block).toBeVisible()
      await expect(search).toBeVisible()
      await expect(register).toBeVisible()
      await expect(filters).toBeVisible()
      await expect(tag).toBeVisible()
      await expect(clear).toBeVisible()
      const viewport = page.viewportSize()!
      const blockBox = (await block.boundingBox())!
      const bar = [search, register, filters, tag, clear]
      let barBottom = 0
      for (const item of bar) {
        const box = (await item.boundingBox())!
        expect(box.x).toBeGreaterThanOrEqual(0)
        expect(box.x + box.width).toBeLessThanOrEqual(viewport.width)
        expect(box.y).toBeGreaterThanOrEqual(blockBox.y + blockBox.height - 1)
        barBottom = Math.max(barBottom, box.y + box.height)
      }
      const cards = page.getByRole('list', { name: 'Atendimentos' }).getByRole('listitem')
      const cardBox = (await cards.first().boundingBox())!
      expect(cardBox.y).toBeGreaterThanOrEqual(barBottom - 1)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBe(true)
      expect(await pageScrolls(page)).toBe(false)
    })
  }

  for (const size of ['', 'large', 'larger']) {
    test(`no painel de filtros, com Datas aberto, o rodapé fica à vista, com o texto ${size || 'padrão'}`, async ({
      page,
      baseURL,
    }) => {
      if (size) {
        await page.addInitScript((value) => localStorage.setItem('text-size', value), size)
      }
      await prepare(page, baseURL!)
      await page.goto('/atendimentos')
      await expect(page.getByRole('heading', { name: 'Atendimentos' })).toBeVisible()
      await page.getByRole('button', { name: /^Filtros/ }).click()
      const dialog = page.getByRole('dialog', { name: 'Filtros' })
      await expect(dialog).toBeVisible()
      const box = (await dialog.boundingBox())!
      const viewport = page.viewportSize()!
      expect(box.y).toBeGreaterThanOrEqual(0)
      expect(box.y + box.height).toBeLessThanOrEqual(viewport.height)
      await dialog.getByRole('button', { name: 'Data', exact: true }).click()
      await dialog.getByRole('radio', { name: 'Datas' }).click()
      await expect(dialog.getByLabel('De', { exact: true })).toBeVisible()
      const footer = dialog.getByRole('button', { name: 'Aplicar' })
      await expectInViewport(page, footer)
      const scroller = await scrollerOf(dialog.getByLabel('De', { exact: true }))
      await scroller.evaluate((element) => element.scrollTo({ top: element.scrollHeight }))
      await expectInViewport(page, footer)
      expect(await pageScrolls(page)).toBe(false)
    })
  }

  test('a ficha cabe na janela e a conversa rola no painel', async ({ page, baseURL }) => {
    const { longTicketId } = await prepare(page, baseURL!)
    await page.goto(`/atendimentos/${longTicketId}`)
    const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
    await expect(conversation).toContainText('Mensagem número 39 do histórico')
    expect(await pageScrolls(page)).toBe(false)
    const history = conversation.getByRole('list')
    await expectScrollsAlone(page, history, history.getByRole('listitem').last())
  })
})

async function agentRequest(baseURL: string, email: string) {
  const api = await apiRequest.newContext({ baseURL })
  const login = await api.post('/api/auth/login', { data: { email, password: userPassword } })
  expect(login.ok()).toBeTruthy()
  return api
}

async function receiveFor(api: APIRequestContext, sectorId: number, phone: string, name: string) {
  const response = await api.post(`/api/test/messaging/sectors/${sectorId}/receive`, {
    data: {
      externalMessageId: `E2E-${unique().id}-${Math.random()}`,
      phone,
      contactName: name,
      body: 'Olá',
    },
  })
  expect(response.ok()).toBeTruthy()
}

async function ticketsByName(api: APIRequestContext, sectorId: number) {
  const response = await api.get(`/api/sectors/${sectorId}/tickets`)
  expect(response.ok()).toBeTruthy()
  const tickets = (await response.json()) as Ticket[]
  return new Map(tickets.map((ticket) => [ticket.contact.name, ticket.id]))
}

async function seedClosedFor(api: APIRequestContext, sectorId: number) {
  const { id } = unique()
  const names = Array.from({ length: CLOSED }, (_, index) => `Fechado ${id} ${index}`)
  for (const [index, name] of names.entries()) {
    await receiveFor(api, sectorId, `5511${id.slice(-4)}1${String(index).padStart(2, '0')}`, name)
  }
  const byName = await ticketsByName(api, sectorId)
  for (const name of names) {
    const ticketId = byName.get(name)!
    expect((await api.post(`/api/tickets/${ticketId}/assign`)).ok()).toBeTruthy()
    expect(
      (await api.post(`/api/tickets/${ticketId}/cancel`, { data: { reason: 'Engano.' } })).ok(),
    ).toBeTruthy()
  }
}

async function seedLive(
  api: APIRequestContext,
  sectorId: number,
  counts: { queued: number; inProgress: number; pending: number },
) {
  const { id } = unique()
  const names = {
    queued: Array.from({ length: counts.queued }, (_, i) => `Vivo ${id} fila ${i + 1}`),
    inProgress: Array.from({ length: counts.inProgress }, (_, i) => `Vivo ${id} atend ${i + 1}`),
    pending: Array.from({ length: counts.pending }, (_, i) => `Vivo ${id} pend ${i + 1}`),
  }
  let counter = 0
  for (const list of Object.values(names)) {
    for (const name of list) {
      counter += 1
      await receiveFor(
        api,
        sectorId,
        `5511${id.slice(-4)}2${String(counter).padStart(2, '0')}`,
        name,
      )
    }
  }
  const byName = await ticketsByName(api, sectorId)
  for (const name of names.inProgress) {
    expect((await api.post(`/api/tickets/${byName.get(name)!}/assign`)).ok()).toBeTruthy()
  }
  for (const name of names.pending) {
    const ticketId = byName.get(name)!
    expect((await api.post(`/api/tickets/${ticketId}/assign`)).ok()).toBeTruthy()
    expect(
      (
        await api.post(`/api/tickets/${ticketId}/pending`, {
          data: { reason: 'Aguardando retorno' },
        })
      ).ok(),
    ).toBeTruthy()
  }
  return names
}

const livePanel = (page: Page) => page.locator('[role="tabpanel"]:not([inert])')
async function livePanelHeight(page: Page) {
  let height: number | null = null
  await expect
    .poll(async () => {
      const panels = livePanel(page)
      if ((await panels.count()) !== 1) return null
      const box = await panels.boundingBox()
      height = box?.height ?? null
      return height
    })
    .not.toBeNull()
  return height!
}
const liveShownRows = (page: Page) => livePanel(page).locator('tbody tr:not([aria-hidden])')

async function openAtendimentos(page: Page) {
  await page.goto('/atendimentos')
  await expect(page.getByRole('heading', { name: 'Atendimentos' })).toBeVisible()
  await expect(page.getByRole('searchbox', { name: 'Buscar chamados' })).toBeVisible({
    timeout: 15_000,
  })
}

function overflowX(page: Page) {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
}

test.describe('ao vivo com altura fixa no computador 1440×900', () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test('mantém a altura entre abas, páginas, 1 item, vazio e erro sem deslocar busca e tabela', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(240_000)
    const { sector, agent } = await seedSector(baseURL!)
    const api = await agentRequest(baseURL!, agent)
    const names = await seedLive(api, sector.id, { queued: 7, inProgress: 6, pending: 12 })
    await api.dispose()

    await signIn(page, agent, userPassword)
    await openAtendimentos(page)
    await expect(page.getByRole('tab', { name: /^Fila \(7\)$/ })).toBeVisible()
    await expect(livePanel(page).getByText(names.queued[6]).filter({ visible: true })).toBeVisible()

    const search = page.getByRole('searchbox', { name: 'Buscar chamados' })
    const baseHeight = await livePanelHeight(page)
    const baseSearchY = (await search.boundingBox())!.y
    const baseTableY = (await closedTable(page).boundingBox())!.y
    const expectStable = async (label: string) => {
      expect(await livePanelHeight(page), label).toBe(baseHeight)
      expect((await search.boundingBox())!.y, label).toBe(baseSearchY)
      expect((await closedTable(page).boundingBox())!.y, label).toBe(baseTableY)
    }

    await page.getByRole('tab', { name: /^Em atendimento/ }).click()
    await expect(
      livePanel(page).getByText(names.inProgress[5]).filter({ visible: true }),
    ).toBeVisible()
    await expectStable('em atendimento')

    await page.getByRole('tab', { name: /^Pendentes/ }).click()
    await expect(
      livePanel(page).getByText(names.pending[0]).filter({ visible: true }),
    ).toBeVisible()
    await expectStable('pendentes')
    await expect(livePanel(page).getByText('Página 1 de 2 · 10 chamados')).toBeVisible()

    await page.getByRole('tab', { name: /^Fila/ }).click()
    await livePanel(page).getByRole('button', { name: 'Próxima' }).click()
    await expect(page).toHaveURL(/paginaFila=2/)
    await expect(liveShownRows(page)).toHaveCount(2)
    await expectStable('fila página 2')

    await page.getByRole('tab', { name: /^Em atendimento/ }).click()
    await livePanel(page).getByRole('button', { name: 'Próxima' }).click()
    await expect(liveShownRows(page)).toHaveCount(1)
    await expectStable('em atendimento com 1 item')

    await page.getByRole('tab', { name: /^Pendentes/ }).click()
    await livePanel(page).getByRole('button', { name: 'Próxima' }).click()
    await expect(page).toHaveURL(/paginaPendentes=2/)
    await expect(page.getByRole('tab', { name: /^Pendentes \(12\)$/ })).toBeVisible()
    await expect(liveShownRows(page)).toHaveCount(5)
    await expectStable('pendentes página 2')

    await page.route('**/api/dashboard/tickets**', (route) =>
      route.fulfill({ json: { queued: [], inProgress: [] } }),
    )
    await page.route('**/api/dashboard/pending**', (route) =>
      route.fulfill({ json: { count: 0, tickets: [] } }),
    )
    await openAtendimentos(page)
    await expect(page.getByRole('tab', { name: /^Fila \(0\)$/ })).toBeVisible()
    await expect(livePanel(page).getByText('Nenhum chamado na fila.')).toBeVisible()
    await expectStable('fila vazia')
    await page.getByRole('tab', { name: /^Em atendimento/ }).click()
    await expect(livePanel(page).getByText('Nenhum chamado em atendimento.')).toBeVisible()
    await expectStable('em atendimento vazio')
    await page.getByRole('tab', { name: /^Pendentes/ }).click()
    await expect(livePanel(page).getByText('Nenhum chamado pendente')).toBeVisible()
    await expectStable('pendentes vazio')

    await page.unroute('**/api/dashboard/tickets**')
    await page.unroute('**/api/dashboard/pending**')
    await page.route('**/api/dashboard/tickets**', (route) =>
      route.fulfill({ status: 500, json: { error: 'Falha ao carregar chamados.' } }),
    )
    await page.route('**/api/dashboard/pending**', (route) =>
      route.fulfill({ status: 500, json: { error: 'Falha ao carregar pendentes.' } }),
    )
    await openAtendimentos(page)
    await expect(page.getByRole('tab', { name: /^Fila$/ })).toBeVisible()
    await page.getByRole('tab', { name: /^Fila$/ }).click()
    await expect(
      livePanel(page).getByRole('alert').filter({ hasText: 'Falha ao carregar chamados.' }),
    ).toBeVisible({ timeout: 15_000 })
    await expectStable('erro na fila')
    await page.getByRole('tab', { name: /^Em atendimento/ }).click()
    await expect(
      livePanel(page).getByRole('alert').filter({ hasText: 'Falha ao carregar chamados.' }),
    ).toBeVisible()
    await expectStable('erro em atendimento')
    await page.getByRole('tab', { name: /^Pendentes/ }).click()
    await expect(
      livePanel(page).getByRole('alert').filter({ hasText: 'Falha ao carregar pendentes.' }),
    ).toBeVisible()
    await expectStable('erro nos pendentes')

    await page.unroute('**/api/dashboard/tickets**')
    await page.unroute('**/api/dashboard/pending**')
    await clearSession(page)
    const single = await seedSector(baseURL!)
    const singleApi = await agentRequest(baseURL!, single.agent)
    await seedLive(singleApi, single.sector.id, { queued: 1, inProgress: 1, pending: 1 })
    await singleApi.dispose()
    await signIn(page, single.agent, userPassword)
    await openAtendimentos(page)
    await expect(page.getByRole('tab', { name: /^Fila \(1\)$/ })).toBeVisible()
    await expect(liveShownRows(page)).toHaveCount(1)
    expect(await livePanelHeight(page)).toBe(baseHeight)
    await page.getByRole('tab', { name: /^Em atendimento/ }).click()
    await expect(liveShownRows(page)).toHaveCount(1)
    expect(await livePanelHeight(page)).toBe(baseHeight)
    await page.getByRole('tab', { name: /^Pendentes/ }).click()
    await expect(liveShownRows(page)).toHaveCount(1)
    expect(await livePanelHeight(page)).toBe(baseHeight)
  })

  test('o aviso de erro ao Assumir fica sobreposto no painel, sem mudar a altura nem esconder a fila', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(180_000)
    const { sector, agent } = await seedSector(baseURL!)
    const api = await agentRequest(baseURL!, agent)
    const names = await seedLive(api, sector.id, { queued: 7, inProgress: 0, pending: 0 })
    await api.dispose()

    await signIn(page, agent, userPassword)
    await openAtendimentos(page)
    await expect(page.getByRole('tab', { name: /^Fila \(7\)$/ })).toBeVisible()
    await expect(liveShownRows(page)).toHaveCount(5)
    const baseHeight = await livePanelHeight(page)
    const baseTableY = (await closedTable(page).boundingBox())!.y

    const assignRoute = '**/api/tickets/*/assign'
    await page.route(assignRoute, (route) =>
      route.fulfill({
        status: 409,
        json: { error: 'Este chamado já foi assumido por outro atendente.' },
      }),
    )
    await livePanel(page)
      .getByRole('button', { name: `Assumir chamado de ${names.queued[6]}` })
      .filter({ visible: true })
      .click()
    const notice = livePanel(page)
      .getByRole('alert')
      .filter({ hasText: 'Este chamado já foi assumido por outro atendente.' })
    await expect(notice).toBeVisible()
    expect(await livePanelHeight(page)).toBe(baseHeight)
    expect((await closedTable(page).boundingBox())!.y).toBe(baseTableY)
    await expect(liveShownRows(page)).toHaveCount(5)

    await page.unroute(assignRoute)
    await livePanel(page)
      .getByRole('button', { name: `Assumir chamado de ${names.queued[5]}` })
      .filter({ visible: true })
      .click()
    await expect(page).toHaveURL(/\/chamados\/\d+$/)
  })
})

test.describe('ao vivo com altura fixa no celular 390×844', () => {
  test('mantém a altura entre abas, páginas, vazio e erro nos três tamanhos de texto', async ({
    browser,
    baseURL,
  }) => {
    test.setTimeout(300_000)
    const { sector, agent } = await seedSector(baseURL!)
    const api = await agentRequest(baseURL!, agent)
    await seedClosedFor(api, sector.id)
    const names = await seedLive(api, sector.id, { queued: 7, inProgress: 6, pending: 12 })
    await api.dispose()

    for (const size of ['', 'large', 'larger']) {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
      const page = await context.newPage()
      if (size) {
        await page.addInitScript((value) => localStorage.setItem('text-size', value), size)
      }
      try {
        await signIn(page, agent, userPassword)
        await openAtendimentos(page)
        await expect(page.getByRole('tab', { name: /^Fila \(7\)$/ })).toBeVisible()
        await expect(
          livePanel(page).getByText(names.queued[6]).filter({ visible: true }),
        ).toBeVisible()
        const baseHeight = await livePanelHeight(page)
        const expectStable = async (label: string) => {
          expect(await livePanelHeight(page), `${label} texto ${size || 'padrão'}`).toBe(baseHeight)
          expect(await overflowX(page), `${label} texto ${size || 'padrão'}`).toBeLessThanOrEqual(0)
          await expectInViewport(
            page,
            page.getByRole('navigation', { name: 'Paginação', exact: true }),
          )
        }
        await expectStable('fila')
        await page.getByRole('tab', { name: /^Atendimento/ }).click()
        await expect(
          livePanel(page).getByText(names.inProgress[5]).filter({ visible: true }),
        ).toBeVisible()
        await expectStable('em atendimento')
        await page.getByRole('tab', { name: /^Pendentes/ }).click()
        await expect(
          livePanel(page).getByText(names.pending[0]).filter({ visible: true }),
        ).toBeVisible()
        await expectStable('pendentes')

        await page.getByRole('tab', { name: /^Fila/ }).click()
        await livePanel(page).getByRole('button', { name: 'Próxima' }).click()
        await expect(page).toHaveURL(/paginaFila=2/)
        await expectStable('fila página 2')
        await page.getByRole('tab', { name: /^Atendimento/ }).click()
        await livePanel(page).getByRole('button', { name: 'Próxima' }).click()
        await expect(livePanel(page).locator('ul li')).toHaveCount(1)
        await expectStable('em atendimento com 1 item')
        await page.getByRole('tab', { name: /^Pendentes/ }).click()
        await livePanel(page).getByRole('button', { name: 'Próxima' }).click()
        await expect(page).toHaveURL(/paginaPendentes=2/)
        await expect(page.getByRole('tab', { name: /^Pendentes \(12\)$/ })).toBeVisible()
        await expect(livePanel(page).locator('ul li')).toHaveCount(5)
        await expectStable('pendentes página 2')

        await page.route('**/api/dashboard/tickets**', (route) =>
          route.fulfill({ json: { queued: [], inProgress: [] } }),
        )
        await page.route('**/api/dashboard/pending**', (route) =>
          route.fulfill({ json: { count: 0, tickets: [] } }),
        )
        await openAtendimentos(page)
        await expect(page.getByRole('tab', { name: /^Fila \(0\)$/ })).toBeVisible()
        await expect(livePanel(page).getByText('Nenhum chamado na fila.')).toBeVisible()
        await expectStable('fila vazia')
        await page.getByRole('tab', { name: /^Atendimento/ }).click()
        await expect(livePanel(page).getByText('Nenhum chamado em atendimento.')).toBeVisible()
        await expectStable('em atendimento vazio')
        await page.getByRole('tab', { name: /^Pendentes/ }).click()
        await expect(livePanel(page).getByText('Nenhum chamado pendente')).toBeVisible()
        await expectStable('pendentes vazio')

        await page.unroute('**/api/dashboard/tickets**')
        await page.unroute('**/api/dashboard/pending**')
        await page.route('**/api/dashboard/tickets**', (route) =>
          route.fulfill({ status: 500, json: { error: 'Falha ao carregar chamados.' } }),
        )
        await page.route('**/api/dashboard/pending**', (route) =>
          route.fulfill({ status: 500, json: { error: 'Falha ao carregar pendentes.' } }),
        )
        await openAtendimentos(page)
        await expect(page.getByRole('tab', { name: /^Fila$/ })).toBeVisible()
        await expect(
          livePanel(page).getByRole('alert').filter({ hasText: 'Falha ao carregar chamados.' }),
        ).toBeVisible({ timeout: 15_000 })
        await expectStable('erro na fila')
        await page.getByRole('tab', { name: /^Atendimento/ }).click()
        await expectStable('erro em atendimento')
        await page.getByRole('tab', { name: /^Pendentes/ }).click()
        await expect(
          livePanel(page).getByRole('alert').filter({ hasText: 'Falha ao carregar pendentes.' }),
        ).toBeVisible()
        await expectStable('erro nos pendentes')
      } finally {
        await context.close()
      }
    }
  })

  test('a paginação mostra menos números no celular, cabe na largura e vale para todas as listas', async ({
    browser,
    baseURL,
  }) => {
    test.setTimeout(240_000)
    const { sector, agent } = await seedSector(baseURL!)
    const api = await agentRequest(baseURL!, agent)
    await seedClosedFor(api, sector.id)
    await seedLive(api, sector.id, { queued: 26, inProgress: 0, pending: 0 })
    await api.dispose()

    for (const size of ['', 'large', 'larger']) {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
      const page = await context.newPage()
      if (size) {
        await page.addInitScript((value) => localStorage.setItem('text-size', value), size)
      }
      try {
        await signIn(page, agent, userPassword)
        await openAtendimentos(page)
        await expect(page.getByRole('tab', { name: /^Fila \(26\)$/ })).toBeVisible()
        const label = size || 'padrão'
        const pagination = livePanel(page).getByRole('navigation', { name: 'Paginação da Fila' })
        const numbers = pagination.getByRole('button', { name: /^Página \d+$/ })
        const baseHeight = await livePanelHeight(page)
        const fit = async (step: string) => {
          expect(await livePanelHeight(page), `${step} texto ${label}`).toBe(baseHeight)
          expect(await overflowX(page), `${step} texto ${label}`).toBeLessThanOrEqual(0)
          const panel = (await livePanel(page).boundingBox())!
          const nav = (await pagination.boundingBox())!
          expect(nav.y, `${step} texto ${label}`).toBeGreaterThanOrEqual(panel.y)
          expect(nav.y + nav.height, `${step} texto ${label}`).toBeLessThanOrEqual(
            panel.y + panel.height,
          )
        }

        await expect(
          pagination.getByRole('button', { name: 'Anterior', exact: true }),
        ).toBeVisible()
        await expect(pagination.getByRole('button', { name: 'Próxima', exact: true })).toBeVisible()
        await expect(pagination.getByText('Anterior', { exact: true })).toBeHidden()
        await expect(pagination.getByText('Próxima', { exact: true })).toBeHidden()
        await expect(numbers).toHaveCount(3)
        for (const name of ['Página 1', 'Página 2', 'Página 6']) {
          await expect(pagination.getByRole('button', { name, exact: true })).toBeVisible()
        }
        await fit('fila página 1')

        await pagination.getByRole('button', { name: 'Próxima', exact: true }).click()
        await expect(page).toHaveURL(/paginaFila=2/)
        await pagination.getByRole('button', { name: 'Próxima', exact: true }).click()
        await expect(page).toHaveURL(/paginaFila=3/)
        await expect(numbers).toHaveCount(3)
        for (const name of ['Página 1', 'Página 3', 'Página 6']) {
          await expect(pagination.getByRole('button', { name, exact: true })).toBeVisible()
        }
        await expect(pagination.getByRole('button', { name: 'Página 2', exact: true })).toHaveCount(
          0,
        )
        await expect(pagination.getByRole('button', { name: 'Página 4', exact: true })).toHaveCount(
          0,
        )
        await fit('fila página 3')

        const closedPagination = page.getByRole('navigation', { name: 'Paginação', exact: true })
        await expect(closedPagination).toBeVisible()
        await expect(closedPagination.getByText('Anterior', { exact: true })).toBeHidden()
        await expectInViewport(page, closedPagination)
      } finally {
        await context.close()
      }
    }
  })
})
