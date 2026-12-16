import { expect, request as apiRequest, type Page } from '@playwright/test'
import {
  admin,
  adminApi,
  defaultMunicipality,
  formatCnpj,
  login,
  seedDirectory,
  seedSector,
  signIn,
  unique,
  uniqueCnpj,
  userPassword,
  test,
} from './fixtures'

type Sector = { id: number; name: string }

const notApplicable = 'Não se aplica ao filtro'

const sectorRow = (page: Page) => page.getByRole('row', { name: /^Do setor/ })

async function expectSectorNumber(page: Page, label: string, value: string) {
  await expect(sectorRow(page)).toContainText(`${label} ${value}`)
}

async function expectTotal(page: Page, label: string, value: string) {
  const table = page.getByRole('region', { name: 'Por atendente', exact: true })
  await expect(table.getByRole('columnheader', { name: label })).toBeVisible()
  const headers = await table.getByRole('columnheader').allTextContents()
  const column = headers.indexOf(label)
  expect(column, `coluna ${label}`).toBeGreaterThan(0)
  const lead = headers.includes('Setor') ? 2 : 1
  await expect(
    table
      .getByRole('row', { name: /^Total/ })
      .getByRole('cell')
      .nth(column - lead + 1),
  ).toHaveText(value)
}

async function choose(page: Page, label: string, option: string | RegExp) {
  await page.getByRole('combobox', { name: label }).click()
  await page.getByRole('option', { name: option }).click()
}

async function receive(baseURL: string, sectorId: number, contactName: string, phone?: string) {
  const api = await apiRequest.newContext({ baseURL })
  const response = await api.post(`/api/test/messaging/sectors/${sectorId}/receive`, {
    data: {
      externalMessageId: `E2E-${unique().id}`,
      phone: phone ?? unique().phone,
      contactName,
      body: 'Bom dia',
    },
  })
  expect(response.ok()).toBeTruthy()
  await api.dispose()
}

async function assignNext(baseURL: string, sectorId: number, email: string) {
  const api = await apiRequest.newContext({ baseURL })
  const login = await api.post('/api/auth/login', { data: { email, password: userPassword } })
  expect(login.ok()).toBeTruthy()
  const tickets = (await (await api.get(`/api/sectors/${sectorId}/tickets`)).json()) as {
    id: number
    status: string
  }[]
  const ticket = tickets.find((item) => item.status === 'queued')!
  expect((await api.post(`/api/tickets/${ticket.id}/assign`)).ok()).toBeTruthy()
  return { api, ticketId: ticket.id }
}

async function addAgent(baseURL: string, sectorId: number) {
  const { id } = unique()
  const name = `Colega ${id}`
  const email = `agent3.${id}@e2e.test`
  const api = await adminApi(baseURL)
  const created = await api.post('/api/users', {
    data: { name, email, role: 'agent', sectorId, password: userPassword },
  })
  expect(created.ok()).toBeTruthy()
  await api.dispose()
  return { name, email }
}

async function assignAndClose(
  baseURL: string,
  sectorId: number,
  email: string,
  closing: { moduleId: number; organizationId: number },
) {
  const { api, ticketId } = await assignNext(baseURL, sectorId, email)
  const closed = await api.post(`/api/tickets/${ticketId}/close`, {
    data: {
      subject: 'Contracheque',
      resolution: 'Enviada a segunda via.',
      moduleIds: [closing.moduleId],
      organizationId: closing.organizationId,
    },
  })
  expect(closed.ok(), await closed.text()).toBeTruthy()
  await api.dispose()
}

async function contactId(baseURL: string, name: string) {
  const api = await adminApi(baseURL)
  const response = await api.get(`/api/contacts?q=${encodeURIComponent(name)}`)
  expect(response.ok()).toBeTruthy()
  const listed = (await response.json()) as { items: { id: number; name: string }[] }
  await api.dispose()
  const contact = listed.items.find((item) => item.name === name)
  expect(contact, `contato ${name}`).toBeDefined()
  return contact!.id
}

async function registerPhone(
  baseURL: string,
  sectorId: number,
  email: string,
  data: { contact: string; organizationId: number; moduleId: number; minutes: [number, number] },
) {
  const api = await sessionOf(baseURL, email)
  const started = new Date(Date.now() - data.minutes[0] * 60_000)
  const ended = new Date(Date.now() - data.minutes[1] * 60_000)
  const response = await api.post(`/api/sectors/${sectorId}/phone-tickets`, {
    data: {
      contactId: await contactId(baseURL, data.contact),
      organizationId: data.organizationId,
      moduleIds: [data.moduleId],
      subject: 'Contracheque',
      resolution: 'Orientado por telefone.',
      startedAt: started.toISOString(),
      endedAt: ended.toISOString(),
      clientRequestId: crypto.randomUUID(),
    },
  })
  expect(response.ok(), await response.text()).toBeTruthy()
  await api.dispose()
}

async function createModule(baseURL: string, sector: Sector, name: string) {
  const api = await adminApi(baseURL)
  const response = await api.post(`/api/sectors/${sector.id}/modules`, { data: { name } })
  expect(response.ok()).toBeTruthy()
  const module = (await response.json()) as { id: number; name: string }
  await api.dispose()
  return module
}

const nameOf = (email: string) => email.replace(/^(\w+)\.(\d+)@.*$/, '$1 $2')

async function sessionOf(baseURL: string, email: string) {
  const api = await apiRequest.newContext({ baseURL })
  const login = await api.post('/api/auth/login', { data: { email, password: userPassword } })
  expect(login.ok()).toBeTruthy()
  return api
}

type ListedTicket = { id: number; status: string; protocol: string; contact: { name: string } }

async function ticketOf(baseURL: string, sectorId: number, email: string, contactName: string) {
  const api = await sessionOf(baseURL, email)
  const tickets = (await (
    await api.get(`/api/sectors/${sectorId}/tickets`)
  ).json()) as ListedTicket[]
  await api.dispose()
  const ticket = tickets.find((item) => item.contact.name === contactName)
  expect(ticket, `chamado de ${contactName}`).toBeDefined()
  return ticket!
}

async function assignContact(baseURL: string, sectorId: number, email: string, name: string) {
  const { id } = await ticketOf(baseURL, sectorId, email, name)
  const api = await sessionOf(baseURL, email)
  expect((await api.post(`/api/tickets/${id}/assign`)).ok()).toBeTruthy()
  await api.dispose()
  return id
}

async function startBySystem(baseURL: string, sectorId: number, email: string, contact: number) {
  const api = await sessionOf(baseURL, email)
  const response = await api.post(`/api/sectors/${sectorId}/conversations`, {
    data: { contactId: contact, clientRequestId: crypto.randomUUID(), body: 'Bom dia' },
  })
  expect(response.ok(), await response.text()).toBeTruthy()
  await api.dispose()
}

function dayIso(offsetDays = 0) {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })
  const day = new Date(`${today}T12:00:00Z`)
  day.setUTCDate(day.getUTCDate() + offsetDays)
  return day.toISOString().slice(0, 10)
}

function dayLabel(offsetDays: number) {
  const iso = dayIso(offsetDays)
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
}

function yesterday() {
  return dayIso(-1)
}

for (const who of ['supervisor', 'admin'] as const) {
  test(`Dashboard de ${who} mostra só "No período", sem "Agora" nem recolher`, async ({
    page,
    baseURL,
  }) => {
    const { sector, supervisor } = await seedSector(baseURL!)
    await receive(baseURL!, sector.id, 'Ana Cliente')
    await page.addInitScript(() => {
      localStorage.setItem('dashboard-now-collapsed', 'on')
      localStorage.setItem('dashboard-period-collapsed', 'on')
    })
    await login(
      page,
      who === 'admin' ? admin.email : supervisor,
      who === 'admin' ? admin.password : userPassword,
    )
    await expect(page).toHaveURL(/\/dashboard$/)
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
    const period = page.getByRole('region', { name: 'No período', exact: true })
    await expect(period).toBeVisible()
    await expect(period.getByRole('heading', { name: 'No período' })).toBeVisible()
    await expect(period.locator('p.caption.mono-num')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Agora' })).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: /Recolher No período|Abrir No período/ }),
    ).toHaveCount(0)
    await expect(page.getByRole('region', { name: /^Fila/ })).toHaveCount(0)
    await expect(page.getByRole('region', { name: /^Em atendimento/ })).toHaveCount(0)
    await expect(page.getByText('Pendentes (')).toHaveCount(0)
    await expect(page.getByRole('region', { name: 'Volume', exact: true })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Por atendente', exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('region', { name: 'Por atendente', exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: /Recolher No período/ })).toHaveCount(0)
  })
}

test('atendente cai em Atendimentos, sem Dashboard no menu, e a API recusa os números e gráficos', async ({
  page,
  baseURL,
}) => {
  const { agent } = await seedSector(baseURL!)
  await login(page, agent, userPassword)
  await expect(page).toHaveURL(/\/atendimentos$/)
  await expect(page.getByRole('heading', { name: 'Atendimentos', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Dashboard' })).toHaveCount(0)

  await page.goto('/')
  await expect(page).toHaveURL(/\/atendimentos$/)
  await page.goto('/dashboard')
  await expect(page).toHaveURL(/\/atendimentos$/)
  await expect(page.getByRole('heading', { name: 'Atendimentos', exact: true })).toBeVisible()

  expect((await page.request.get('/api/dashboard')).status()).toBe(403)
  expect((await page.request.get('/api/dashboard/graphs')).status()).toBe(403)
})

test('supervisor e administrador abrem no Dashboard, com o item no menu fora do Helpdesk', async ({
  browser,
  baseURL,
}) => {
  const { supervisor } = await seedSector(baseURL!)
  for (const credentials of [
    { email: supervisor, password: userPassword },
    { email: admin.email, password: admin.password },
  ]) {
    const context = await browser.newContext()
    const page = await context.newPage()
    await login(page, credentials.email, credentials.password)
    await expect(page).toHaveURL(/\/dashboard$/)
    const menu = page.locator('[data-slot=sidebar-inner]')
    await expect(
      menu.locator('[data-slot=sidebar-group]').first().getByRole('link', { name: 'Dashboard' }),
    ).toBeVisible()
    await page.goto('/')
    await expect(page).toHaveURL(/\/dashboard$/)
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
    await context.close()
  }
})

test('supervisor abre pelo menu, vê só o próprio setor e não tem filtro de setor', async ({
  page,
  baseURL,
}) => {
  const own = await seedSector(baseURL!)
  const other = await seedSector(baseURL!)
  await receive(baseURL!, own.sector.id, 'Ana Cliente')
  await receive(baseURL!, other.sector.id, 'Bia Cliente')
  await receive(baseURL!, other.sector.id, 'Caio Cliente')

  await signIn(page, own.supervisor, userPassword)
  await page.getByRole('link', { name: 'Dashboard' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  await expect(page.getByText(own.sector.name, { exact: true })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Setor' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Hoje' })).toHaveAttribute('aria-pressed', 'true')
  await expectSectorNumber(page, 'Recebidos', '1')

  await page.goto(`/dashboard?sectorId=${other.sector.id}`)
  await expectSectorNumber(page, 'Recebidos', '1')
  await expect(page.getByText(own.sector.name, { exact: true })).toBeVisible()
})

test('administrador alterna entre todos os setores e um setor; atendente e módulo dependem do setor', async ({
  page,
  baseURL,
}) => {
  const first = await seedSector(baseURL!)
  const second = await seedSector(baseURL!)
  const module = await createModule(baseURL!, first.sector, 'Folha')
  await receive(baseURL!, first.sector.id, 'Ana Cliente')
  await receive(baseURL!, first.sector.id, 'Bia Cliente')
  const assigned = await assignNext(baseURL!, first.sector.id, first.agent)
  await assigned.api.dispose()

  await signIn(page, admin.email, admin.password)
  await page.getByRole('link', { name: 'Dashboard' }).click()
  const sectorFilter = page.getByRole('combobox', { name: 'Setor' })
  const assigneeFilter = page.getByRole('combobox', { name: 'Atendente' })
  const moduleFilter = page.getByRole('combobox', { name: 'Módulo' })

  await expect(sectorFilter).toHaveText(/Todos os setores/)
  await expect(assigneeFilter).toBeDisabled()
  await expect(moduleFilter).toBeDisabled()
  const table = page.getByRole('region', { name: 'Por atendente', exact: true })
  await expect(table.getByRole('columnheader', { name: 'Setor' })).toBeVisible()
  await expect(table.getByRole('row', { name: new RegExp(first.sector.name) })).toBeVisible()

  await choose(page, 'Setor', first.sector.name)
  await expect(page).toHaveURL(new RegExp(`sectorId=${first.sector.id}`))
  await expectTotal(page, 'Em atendimento', '1')
  await expect(table.getByRole('columnheader', { name: 'Setor' })).toHaveCount(0)
  await expect(table.getByRole('row', { name: /^agent / })).toBeVisible()
  await expect(assigneeFilter).toBeEnabled()
  await expect(moduleFilter).toBeEnabled()

  await choose(page, 'Atendente', /^agent /)
  await choose(page, 'Módulo', module.name)
  await expect(page).toHaveURL(/assigneeId=.*moduleId=|moduleId=.*assigneeId=/)
  await choose(page, 'Setor', second.sector.name)
  await expect(assigneeFilter).toHaveText(/Todos os atendentes/)
  await expect(moduleFilter).toHaveText(/Todos os módulos/)
  await expect(page).not.toHaveURL(/assigneeId|moduleId/)
  await expect(table.getByText('Nenhum atendente com números nestes filtros.')).toBeVisible()

  await choose(page, 'Setor', 'Todos os setores')
  await expect(assigneeFilter).toBeDisabled()
  await expect(moduleFilter).toBeDisabled()
})

test('chamado novo muda "Em atendimento" e "Recebidos" sem recarregar', async ({
  page,
  baseURL,
}) => {
  const { sector, supervisor, agent } = await seedSector(baseURL!)
  await signIn(page, supervisor, userPassword)
  await page.getByRole('link', { name: 'Dashboard' }).click()
  await expectTotal(page, 'Em atendimento', '0')
  await expectSectorNumber(page, 'Recebidos', '0')
  await expectSectorNumber(page, 'Tempo médio de espera', '—')
  await expect(sectorRow(page)).not.toContainText(notApplicable)

  await receive(baseURL!, sector.id, 'Ana Cliente')
  await expectSectorNumber(page, 'Recebidos', '1')

  const assigned = await assignNext(baseURL!, sector.id, agent)
  await assigned.api.dispose()
  await expectTotal(page, 'Em atendimento', '1')
  await expectSectorNumber(page, 'Tempo médio de espera', 'menos de 1 min')
})

test('recarrega os números ao reconectar o tempo real', async ({ page, baseURL }) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  let reconnected = false
  let dropConnection = () => {}
  await page.routeWebSocket(/\/api\/ws$/, (socket) => {
    if (!reconnected) {
      dropConnection = () => {
        reconnected = true
        void socket.close()
      }
      return
    }
    socket.connectToServer()
  })
  await signIn(page, supervisor, userPassword)
  await page.getByRole('link', { name: 'Dashboard' }).click()
  await expectSectorNumber(page, 'Recebidos', '0')

  await receive(baseURL!, sector.id, 'Ana Cliente')
  await page.waitForTimeout(300)
  await expectSectorNumber(page, 'Recebidos', '0')

  dropConnection()
  await expectSectorNumber(page, 'Recebidos', '1')
})

test('filtros mudam os números, indicam o que não se aplica e sobrevivem ao recarregar', async ({
  page,
  baseURL,
}) => {
  const { sector, supervisor, agent } = await seedSector(baseURL!)
  const { id } = unique()
  const anaPhone = unique().phone
  const biaPhone = unique().phone
  const [cityHall, chamber] = await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }, { name: `Câmara ${id}` }],
    [
      { name: 'Ana Cliente', phone: anaPhone, organization: 0, sector: sector.id },
      { name: 'Bia Cliente', phone: biaPhone, organization: 1, sector: sector.id },
    ],
  )
  const payroll = await createModule(baseURL!, sector, 'Folha')
  const assets = await createModule(baseURL!, sector, 'Patrimônio')
  const api = await adminApi(baseURL!)
  const secondEmail = `agent2.${id}@e2e.test`
  const created = await api.post('/api/users', {
    data: {
      name: `Segundo ${id}`,
      email: secondEmail,
      role: 'agent',
      sectorId: sector.id,
      password: userPassword,
    },
  })
  expect(created.ok()).toBeTruthy()
  expect((await api.post(`/api/sectors/${sector.id}/connection`)).ok()).toBeTruthy()
  expect((await api.post(`/api/test/messaging/sectors/${sector.id}/pair`)).ok()).toBeTruthy()
  await api.dispose()

  await receive(baseURL!, sector.id, 'Ana Cliente', anaPhone)
  await assignAndClose(baseURL!, sector.id, agent, {
    moduleId: payroll.id,
    organizationId: cityHall.id,
  })
  await receive(baseURL!, sector.id, 'Bia Cliente', biaPhone)
  await assignAndClose(baseURL!, sector.id, secondEmail, {
    moduleId: assets.id,
    organizationId: chamber.id,
  })
  await receive(baseURL!, sector.id, 'Caio Cliente')

  await signIn(page, supervisor, userPassword)
  await page.getByRole('link', { name: 'Dashboard' }).click()
  const table = page.getByRole('region', { name: 'Por atendente', exact: true })
  await expectTotal(page, 'Encerrados', '2')
  await expectSectorNumber(page, 'Recebidos', '3')
  await expect(table.getByRole('row', { name: /^agent / })).toContainText('1')
  await expect(table.getByRole('row', { name: new RegExp(`^Segundo ${id}`) })).toContainText('1')

  await page.getByRole('button', { name: '7 dias' }).click()
  await expect(page).toHaveURL(/period=7d/)
  await expectTotal(page, 'Encerrados', '2')
  await page.getByRole('button', { name: 'Datas' }).click()
  await expect(page.getByLabel('Início')).toBeVisible()
  await page.getByLabel('Início').fill(yesterday())
  await page.getByLabel('Fim').fill(yesterday())
  await expectTotal(page, 'Encerrados', '0')
  await expectSectorNumber(page, 'Recebidos', '0')
  await expect(page.getByText('Nenhum atendente com números nestes filtros.')).toBeVisible()

  await page.getByLabel('Fim').fill('2020-01-01')
  await expect(page.getByText(/Período incompleto ou invertido/)).toBeVisible()
  await page.getByRole('button', { name: 'Hoje' }).click()
  await expect(page.getByText(/Período incompleto ou invertido/)).toHaveCount(0)
  await expect(page).not.toHaveURL(/from=|period=/)
  await expectTotal(page, 'Encerrados', '2')

  await choose(page, 'Atendente', new RegExp(`^Segundo ${id}`))
  await expectTotal(page, 'Encerrados', '1')
  for (const label of ['Recebidos', 'Tempo médio de espera']) {
    await expectSectorNumber(page, label, '—')
    await expect(sectorRow(page)).toContainText(notApplicable)
  }
  await expectTotal(page, 'Encerrados', '1')
  await expect(
    table
      .getByRole('row', { name: /^Total/ })
      .getByRole('cell')
      .last(),
  ).not.toContainText(notApplicable)
  await expect(table.getByRole('row')).toHaveCount(4)
  await choose(page, 'Atendente', 'Todos os atendentes')

  await choose(page, 'Módulo', 'Folha')
  await expectTotal(page, 'Encerrados', '1')
  await expectTotal(page, 'Em atendimento', `— ${notApplicable}`)
  await expectTotal(page, 'Iniciados', `— ${notApplicable}`)
  for (const label of ['Em atendimento', 'Iniciados', 'Cancelados']) {
    await expect(table.getByText(new RegExp(`^${notApplicable}: `))).toContainText(label)
  }
  await choose(page, 'Módulo', 'Todos os módulos')

  const organization = page.getByRole('combobox', { name: 'Órgão' })
  await organization.fill(`Prefeitura ${id}`)
  await page.getByRole('option', { name: new RegExp(`Prefeitura ${id}`) }).click()
  await expectTotal(page, 'Encerrados', '1')

  await choose(page, 'Atendente', /^agent /)
  await choose(page, 'Módulo', 'Folha')
  await page.getByRole('button', { name: '30 dias' }).click()
  await expectTotal(page, 'Encerrados', '1')
  await page.reload()
  await expect(page.getByRole('button', { name: '30 dias' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await expect(page.getByRole('combobox', { name: 'Atendente' })).toHaveText(/^agent /)
  await expect(page.getByRole('combobox', { name: 'Módulo' })).toHaveText(/Folha/)
  await expect(organization).toHaveValue(new RegExp(`Prefeitura ${id}`))
  await expectTotal(page, 'Encerrados', '1')

  await page.getByRole('button', { name: 'Datas' }).click()
  await page.getByLabel('Início').fill(yesterday())
  await page.reload()
  await expect(page.getByRole('button', { name: 'Datas' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Início')).toHaveValue(yesterday())

  await page.getByRole('button', { name: 'Limpar órgão' }).click()
  await expect(page).not.toHaveURL(/organizationId/)
})

test('o filtro Canal separa WhatsApp de Avulso e não se aplica aos números da fila', async ({
  page,
  baseURL,
}) => {
  const { sector, supervisor, agent } = await seedSector(baseURL!)
  const { id } = unique()
  const anaPhone = unique().phone
  const ana = `Ana ${id}`
  const bia = `Bia ${id}`
  const caio = `Caio ${id}`
  const [cityHall] = await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [
      { name: ana, phone: anaPhone, organization: 0, sector: sector.id },
      { name: bia, phone: unique().phone, organization: 0, sector: sector.id },
    ],
  )
  const payroll = await createModule(baseURL!, sector, 'Folha')
  await receive(baseURL!, sector.id, ana, anaPhone)
  await assignAndClose(baseURL!, sector.id, agent, {
    moduleId: payroll.id,
    organizationId: cityHall.id,
  })
  await receive(baseURL!, sector.id, caio)
  await registerPhone(baseURL!, sector.id, agent, {
    contact: bia,
    organizationId: cityHall.id,
    moduleId: payroll.id,
    minutes: [40, 25],
  })

  await signIn(page, supervisor, userPassword)
  await page.getByRole('link', { name: 'Dashboard' }).click()
  const table = page.getByRole('region', { name: 'Por atendente', exact: true })
  await expect(page.getByRole('combobox', { name: 'Canal' })).toHaveText(/Todos os canais/)
  await expectTotal(page, 'Encerrados', '2')
  await expectSectorNumber(page, 'Recebidos', '2')

  await choose(page, 'Canal', 'Avulso')
  await expect(page).toHaveURL(/channel=phone/)
  await expectTotal(page, 'Encerrados', '1')
  await expectTotal(page, 'Transferidos', '0')
  await expectTotal(page, 'Cancelados', '0')
  await expectTotal(page, 'Tempo médio de atendimento', '15 min')
  for (const label of ['Em atendimento', 'Iniciados']) {
    await expectTotal(page, label, `— ${notApplicable}`)
  }
  for (const label of ['Recebidos', 'Tempo médio de espera']) {
    await expectSectorNumber(page, label, '—')
  }
  await expect(sectorRow(page)).toContainText(notApplicable)

  await expect(table.getByRole('row')).toHaveCount(4)
  const row = table.getByRole('row', { name: new RegExp(`^${nameOf(agent)}`) })
  const cells = row.getByRole('cell')
  await expect(cells.nth(1)).toHaveText(`— ${notApplicable}`)
  await expect(cells.nth(2)).toHaveText(`— ${notApplicable}`)
  await expect(cells.nth(3)).toHaveText('1')
  await expect(cells.nth(4)).toHaveText('0')
  await expect(cells.nth(5)).toHaveText('0')
  await expect(cells.nth(6)).toHaveText('15 min')
  await expect(table.getByText(new RegExp(`^${notApplicable}: `))).toContainText(
    'Em atendimento, Iniciados, Recebidos e Tempo médio de espera.',
  )

  await choose(page, 'Canal', 'WhatsApp')
  await expect(page).toHaveURL(/channel=whatsapp/)
  await expectTotal(page, 'Encerrados', '1')
  await expectTotal(page, 'Transferidos', '0')
  await expectTotal(page, 'Cancelados', '0')
  await expectTotal(page, 'Tempo médio de atendimento', 'menos de 1 min')
  await expect(sectorRow(page)).toContainText(notApplicable)
  await expect(row.getByRole('cell').nth(3)).toHaveText('1')

  await page.reload()
  await expect(page.getByRole('combobox', { name: 'Canal' })).toHaveText(/WhatsApp/)
  await expectTotal(page, 'Encerrados', '1')

  await choose(page, 'Canal', 'Todos os canais')
  await expect(page).not.toHaveURL(/channel=/)
  await expectTotal(page, 'Encerrados', '2')
  await expect(sectorRow(page)).not.toContainText(notApplicable)
  await expect(table).not.toContainText(notApplicable)
})

test('o seletor de órgão do filtro mostra o nome inteiro e município · CNPJ em uma lista mais larga', async ({
  page,
  baseURL,
}) => {
  const { supervisor } = await seedSector(baseURL!)
  const { id } = unique()
  const cnpj = uniqueCnpj()
  const longName = `Fundação Municipal de Amparo ao Desenvolvimento Científico, Cultural e Tecnológico ${id}`
  await seedDirectory(baseURL!, [{ name: longName, cnpj }, { name: `Sem CNPJ ${id}` }], [])
  await signIn(page, supervisor, userPassword)
  await page.getByRole('link', { name: 'Dashboard' }).click()

  const field = page.getByRole('combobox', { name: 'Órgão' })
  await field.fill(id)
  const long = page.getByRole('option', { name: new RegExp(longName) })
  await expect(long).toBeVisible()

  const name = long.getByText(longName, { exact: true })
  await expect(name).toBeVisible()
  expect(await name.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  expect(await name.evaluate((el) => getComputedStyle(el).textOverflow)).not.toBe('ellipsis')
  await expect(long.getByText(`${defaultMunicipality} · ${formatCnpj(cnpj)}`)).toBeVisible()

  const bare = page.getByRole('option', { name: new RegExp(`Sem CNPJ ${id}`) })
  await expect(bare.getByText(defaultMunicipality, { exact: true })).toBeVisible()
  await expect(bare).not.toContainText('·')

  const fieldWidth = (await field.boundingBox())!.width
  const listWidth = (await page.getByRole('listbox').boundingBox())!.width
  expect(listWidth).toBeGreaterThan(fieldWidth)
  expect(listWidth).toBeLessThanOrEqual(512)
})

test('a linha TOTAL soma as linhas e a média de atendimento é a geral; "Do setor" mostra recebidos e espera', async ({
  page,
  baseURL,
}) => {
  const { sector, supervisor, agent } = await seedSector(baseURL!)
  const { id } = unique()
  const ana = `Ana ${id}`
  const bia = `Bia ${id}`
  const [cityHall] = await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [
      { name: ana, phone: unique().phone, organization: 0, sector: sector.id },
      { name: bia, phone: unique().phone, organization: 0, sector: sector.id },
    ],
  )
  const payroll = await createModule(baseURL!, sector, 'Folha')
  const api = await adminApi(baseURL!)
  const secondEmail = `agent2.${id}@e2e.test`
  const created = await api.post('/api/users', {
    data: {
      name: `Segundo ${id}`,
      email: secondEmail,
      role: 'agent',
      sectorId: sector.id,
      password: userPassword,
    },
  })
  expect(created.ok()).toBeTruthy()
  await api.dispose()
  await registerPhone(baseURL!, sector.id, agent, {
    contact: ana,
    organizationId: cityHall.id,
    moduleId: payroll.id,
    minutes: [40, 25],
  })
  await registerPhone(baseURL!, sector.id, secondEmail, {
    contact: bia,
    organizationId: cityHall.id,
    moduleId: payroll.id,
    minutes: [50, 20],
  })
  await receive(baseURL!, sector.id, 'Caio Cliente')
  await assignContact(baseURL!, sector.id, agent, 'Caio Cliente')

  await signIn(page, supervisor, userPassword)
  await page.getByRole('link', { name: 'Dashboard' }).click()
  const table = page.getByRole('region', { name: 'Por atendente', exact: true })
  const first = table.getByRole('row', { name: new RegExp(`^${nameOf(agent)}`) })
  const second = table.getByRole('row', { name: new RegExp(`^Segundo ${id}`) })
  await expect(first.getByRole('cell').nth(1)).toHaveText('1')
  await expect(first.getByRole('cell').nth(3)).toHaveText('1')
  await expect(first.getByRole('cell').nth(6)).toHaveText('15 min')
  await expect(second.getByRole('cell').nth(3)).toHaveText('1')
  await expect(second.getByRole('cell').nth(6)).toHaveText('30 min')

  await expectTotal(page, 'Em atendimento', '1')
  await expectTotal(page, 'Encerrados', '2')
  await expectTotal(page, 'Tempo médio de atendimento', '22 min')

  await expectSectorNumber(page, 'Recebidos', '1')
  await expectSectorNumber(page, 'Tempo médio de espera', 'menos de 1 min')
})

async function sendOutside(baseURL: string, sectorId: number, contactName: string, phone?: string) {
  const api = await apiRequest.newContext({ baseURL })
  const response = await api.post(`/api/test/messaging/sectors/${sectorId}/send-outside`, {
    data: {
      externalMessageId: `E2E-OUT-${unique().id}`,
      phone: phone ?? unique().phone,
      contactName,
      body: 'Bom dia',
    },
  })
  expect(response.ok(), await response.text()).toBeTruthy()
  await api.dispose()
}

test('iniciados pelo celular do setor ficam em "Sem atendente" até alguém assumir, e o Total bate', async ({
  page,
  baseURL,
}) => {
  const { sector, supervisor, agent } = await seedSector(baseURL!)
  const { id } = unique()
  const contact = `Iniciado ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name: contact, phone: unique().phone, organization: 0, sector: sector.id }],
  )
  const admins = await adminApi(baseURL!)
  expect((await admins.post(`/api/sectors/${sector.id}/connection`)).ok()).toBeTruthy()
  expect((await admins.post(`/api/test/messaging/sectors/${sector.id}/pair`)).ok()).toBeTruthy()
  await admins.dispose()
  await startBySystem(baseURL!, sector.id, agent, await contactId(baseURL!, contact))
  await sendOutside(baseURL!, sector.id, `Celular ${id}`)

  await signIn(page, supervisor, userPassword)
  await page.getByRole('link', { name: 'Dashboard' }).click()
  const table = page.getByRole('region', { name: 'Por atendente', exact: true })
  await expect(
    table
      .getByRole('row', { name: new RegExp(`^${nameOf(agent)}`) })
      .getByRole('cell')
      .nth(2),
  ).toHaveText('1')

  const withoutPerson = table.getByRole('row', { name: /^Sem atendente/ })
  await expect(withoutPerson.getByRole('cell').nth(1)).toHaveText('0')
  await expect(withoutPerson.getByRole('cell').nth(2)).toHaveText('1')
  await expect(withoutPerson.getByRole('cell').nth(6)).toHaveText('—')
  await expectTotal(page, 'Iniciados', '2')
  await expect(table).toContainText(
    'Sem atendente: chamados iniciados pelo celular do setor, ainda sem registro de quem assumiu primeiro.',
  )

  const assigned = await assignNext(baseURL!, sector.id, agent)
  await assigned.api.dispose()
  await expect(
    table
      .getByRole('row', { name: new RegExp(`^${nameOf(agent)}`) })
      .getByRole('cell')
      .nth(2),
  ).toHaveText('2')
  await expect(table.getByRole('row', { name: /^Sem atendente/ })).toHaveCount(0)
  await expectTotal(page, 'Iniciados', '2')
  await expect(table).not.toContainText('Sem atendente:')
})

for (const viewport of [
  { width: 375, height: 700 },
  { width: 1280, height: 800 },
]) {
  test(`com o texto "Maior", a página não rola para o lado na largura ${viewport.width}`, async ({
    browser,
    baseURL,
  }) => {
    const { sector, supervisor, agent } = await seedSector(baseURL!)
    await receive(baseURL!, sector.id, 'Ana Cliente')
    const assigned = await assignNext(baseURL!, sector.id, agent)
    await assigned.api.dispose()

    const context = await browser.newContext({ viewport })
    await context.addInitScript(() => localStorage.setItem('text-size', 'larger'))
    const page = await context.newPage()
    await signIn(page, supervisor, userPassword)
    await page.goto('/dashboard?from=2026-01-01&to=2026-01-31')
    const table = page.getByRole('region', { name: 'Por atendente', exact: true })
    await expect(table.getByRole('row')).toHaveCount(4)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
    await context.close()
  })
}

const ringGraph = (page: Page) =>
  page.getByRole('region', { name: 'Atendimentos por atendente', exact: true })
const volumeGraph = (page: Page) => page.getByRole('region', { name: 'Volume', exact: true })

const ringSlice = (page: Page, name: string | RegExp) =>
  ringGraph(page).getByRole('listitem').filter({ hasText: name })

async function closeContact(
  baseURL: string,
  sectorId: number,
  email: string,
  contact: string,
  closing: { moduleId: number; organizationId: number },
) {
  const id = await assignContact(baseURL, sectorId, email, contact)
  const api = await sessionOf(baseURL, email)
  const closed = await api.post(`/api/tickets/${id}/close`, {
    data: {
      subject: 'Contracheque',
      resolution: 'Enviada a segunda via.',
      moduleIds: [closing.moduleId],
      organizationId: closing.organizationId,
    },
  })
  expect(closed.ok(), await closed.text()).toBeTruthy()
  await api.dispose()
}

async function closingDirectory(baseURL: string, sector: Sector, clients: string[]) {
  const phones = clients.map(() => unique().phone)
  const [organization] = await seedDirectory(
    baseURL,
    [{ name: `Prefeitura ${unique().id}` }],
    clients.map((name, index) => ({
      name,
      phone: phones[index],
      organization: 0,
      sector: sector.id,
    })),
  )
  const module = await createModule(baseURL, sector, 'Folha')
  return {
    moduleId: module.id,
    organizationId: organization.id,
    clients: clients.map((name, index) => ({ name, phone: phones[index] })),
  }
}

test('os gráficos Volume e Atendimentos por atendente mostram os números do período', async ({
  page,
  baseURL,
}) => {
  const { sector, supervisor, agent } = await seedSector(baseURL!)
  const closing = await closingDirectory(baseURL!, sector, ['Ana Cliente', 'Bia Cliente'])
  await receive(baseURL!, sector.id, closing.clients[0].name, closing.clients[0].phone)
  await assignAndClose(baseURL!, sector.id, agent, closing)
  await receive(baseURL!, sector.id, closing.clients[1].name, closing.clients[1].phone)

  await signIn(page, supervisor, userPassword)
  await page.getByRole('link', { name: 'Dashboard' }).click()

  const table = page.getByRole('region', { name: 'Por atendente', exact: true })
  await expect(table).toBeVisible()
  await expect(table.getByRole('row', { name: new RegExp(`^${nameOf(agent)}`) })).toContainText('1')

  await expect(ringGraph(page)).toBeVisible()
  await expect(volumeGraph(page)).toBeVisible()
  const [ringBox, volumeBox, tableBox] = await Promise.all([
    ringGraph(page).boundingBox(),
    volumeGraph(page).boundingBox(),
    table.boundingBox(),
  ])
  expect(ringBox!.x).toBeLessThan(volumeBox!.x)
  expect(volumeBox!.y + volumeBox!.height).toBeLessThanOrEqual(tableBox!.y)

  await expect(ringGraph(page).getByText('chamados hoje')).toBeVisible()
  await expect(ringGraph(page).getByRole('img')).toHaveAttribute('aria-label', /Total 2\./)
  await expect(ringSlice(page, nameOf(agent))).toContainText('1')
  await expect(ringSlice(page, nameOf(agent))).toContainText('50%')
  await expect(ringSlice(page, 'Não finalizados')).toContainText('1')
  await expect(ringSlice(page, 'Não finalizados')).toContainText('50%')

  await expect(volumeGraph(page).getByText('Entraram', { exact: true })).toBeVisible()
  await expect(volumeGraph(page).getByText('Saíram', { exact: true })).toBeVisible()
  await expect(volumeGraph(page).getByRole('img')).toHaveAttribute(
    'aria-label',
    'Volume por hora: Entraram 2 e Saíram 1.',
  )

  await receive(baseURL!, sector.id, 'Caio Cliente')
  await expect(ringSlice(page, 'Não finalizados')).toContainText('2')
  await expect(volumeGraph(page).getByRole('img')).toHaveAttribute(
    'aria-label',
    'Volume por hora: Entraram 3 e Saíram 1.',
  )

  await page.getByRole('button', { name: '7 dias' }).click()
  await expect(page).toHaveURL(/period=7d/)
  await expect(volumeGraph(page).getByRole('img')).toHaveAttribute(
    'aria-label',
    'Volume por dia: Entraram 3 e Saíram 1.',
  )
  await expect(volumeGraph(page).getByRole('img')).toBeVisible()

  const periodDays = 30
  await page.goto(`/dashboard?from=${dayIso(1 - periodDays)}&to=${dayIso(0)}`)
  await expect(volumeGraph(page).getByRole('img')).toHaveAttribute('aria-label', /Volume por dia/)
  const labelIndexes = [0, 5, 10, 15, 20, 25, periodDays - 1]
  const shownDays = labelIndexes.map((index) => dayLabel(index - (periodDays - 1)))
  for (const day of shownDays) {
    await expect(volumeGraph(page).getByText(day, { exact: true })).toBeVisible()
  }
  for (const index of [1, 4, 6, 19, 28]) {
    await expect(
      volumeGraph(page).getByText(dayLabel(index - (periodDays - 1)), { exact: true }),
    ).not.toBeVisible()
  }

  // Esconder o rótulo não pode tirar a coluna dele do eixo: cada data visível fica em
  // cima da barra do seu dia, e a última (hoje) em cima da última barra.
  async function expectLabelsOverColumns() {
    for (const day of shownDays) {
      const [labelBox, columnBox] = await Promise.all([
        volumeGraph(page).getByText(day, { exact: true }).boundingBox(),
        volumeGraph(page).locator(`[title^="${day}:"]`).boundingBox(),
      ])
      const drift = Math.abs(
        labelBox!.x + labelBox!.width / 2 - (columnBox!.x + columnBox!.width / 2),
      )

      expect(drift, `rótulo ${day} centralizado sobre a barra dele`).toBeLessThanOrEqual(3)
    }
  }

  await expectLabelsOverColumns()

  await page.setViewportSize({ width: 390, height: 844 })
  for (const day of shownDays) {
    await expect(volumeGraph(page).getByText(day, { exact: true })).toBeVisible()
  }
  await expectLabelsOverColumns()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0)
})

test('com filtro de atendente, módulo ou canal, os gráficos dizem "Não se aplica ao filtro"', async ({
  page,
  baseURL,
}) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  const closing = await closingDirectory(baseURL!, sector, ['Ana Cliente'])
  await receive(baseURL!, sector.id, closing.clients[0].name, closing.clients[0].phone)
  await assignAndClose(baseURL!, sector.id, supervisor, closing)
  await signIn(page, supervisor, userPassword)
  await page.goto('/dashboard')
  await expect(ringGraph(page).getByRole('img')).toBeVisible()

  for (const option of [
    { label: 'Atendente', name: /^supervisor /, clear: 'Todos os atendentes' },
    { label: 'Módulo', name: 'Folha', clear: 'Todos os módulos' },
    { label: 'Canal', name: 'Avulso', clear: 'Todos os canais' },
  ]) {
    await choose(page, option.label, option.name)
    await expect(ringGraph(page).getByText(notApplicable)).toBeVisible()
    await expect(volumeGraph(page).getByText(notApplicable)).toBeVisible()
    await expect(ringGraph(page).getByRole('img')).toHaveCount(0)
    await expect(volumeGraph(page).getByRole('img')).toHaveCount(0)
    await choose(page, option.label, option.clear)
    await expect(ringGraph(page).getByRole('img')).toBeVisible()
  }
})

test('período sem chamado mostra o aviso de vazio no lugar dos gráficos', async ({
  page,
  baseURL,
}) => {
  const { supervisor } = await seedSector(baseURL!)
  await signIn(page, supervisor, userPassword)
  await page.goto('/dashboard?from=2026-01-01&to=2026-01-31')
  await expect(
    ringGraph(page).getByText(
      'Nenhum atendimento encerrado ou não finalizado no período. O anel aparece quando houver movimento.',
    ),
  ).toBeVisible()
  await expect(
    volumeGraph(page).getByText(
      'Nenhum chamado no período. O gráfico aparece quando houver movimento.',
    ),
  ).toBeVisible()
  await expect(ringGraph(page).getByRole('img')).toHaveCount(0)
  await expect(volumeGraph(page).getByRole('img')).toHaveCount(0)
})

test('com mais de 8 atendentes, o anel mostra os 8 e "Outros", e a tabela lista todos', async ({
  page,
  browser,
  baseURL,
}) => {
  test.slow()
  const { sector } = await seedSector(baseURL!)
  const { id } = unique()
  const clientNames = Array.from({ length: 9 }, (_, index) => `Cliente ${index} ${id}`)
  const closing = await closingDirectory(baseURL!, sector, clientNames)
  const names: string[] = []
  for (let index = 0; index < 9; index++) {
    const agent = await addAgent(baseURL!, sector.id)
    const client = closing.clients[index]
    await receive(baseURL!, sector.id, client.name, client.phone)
    await closeContact(baseURL!, sector.id, agent.email, client.name, closing)
    names.push(agent.name)
  }
  const sorted = [...names].sort((left, right) =>
    left.toLowerCase() < right.toLowerCase() ? -1 : 1,
  )
  const others = sorted[8]

  await signIn(page, admin.email, admin.password)
  await page.goto('/dashboard')
  await choose(page, 'Setor', sector.name)
  await expect(page).toHaveURL(new RegExp(`sectorId=${sector.id}`))
  const table = page.getByRole('region', { name: 'Por atendente', exact: true })
  await expect(table.getByRole('row')).toHaveCount(12)
  await expect(ringGraph(page).getByRole('listitem')).toHaveCount(9)
  await expect(ringSlice(page, 'Outros')).toContainText('1')
  await expect(ringGraph(page)).toContainText(
    `Outros: os atendentes fora dos 8 que mais encerraram (${others}).`,
  )

  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  await context.addInitScript(() => localStorage.setItem('text-size', 'larger'))
  const phone = await context.newPage()
  await signIn(phone, admin.email, admin.password)
  await phone.goto(`/dashboard?sectorId=${sector.id}`)
  await expect(ringGraph(phone).getByRole('listitem')).toHaveCount(9)
  await expect(ringSlice(phone, 'Outros')).toBeVisible()
  const overflow = await phone.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
  await context.close()
})

test('dois atendentes com o mesmo nome aparecem com o setor na legenda do anel', async ({
  page,
  baseURL,
}) => {
  const { sector, supervisor, agent } = await seedSector(baseURL!)
  const closing = await closingDirectory(baseURL!, sector, ['Ana Cliente', 'Bia Cliente'])
  const name = nameOf(agent)
  const duplicate = `duplicado.${unique().id}@e2e.test`
  const api = await adminApi(baseURL!)
  const created = await api.post('/api/users', {
    data: {
      name,
      nickname: `apelido${unique().id}`,
      email: duplicate,
      role: 'agent',
      sectorId: sector.id,
      password: userPassword,
    },
  })
  expect(created.ok(), await created.text()).toBeTruthy()
  await api.dispose()

  await receive(baseURL!, sector.id, closing.clients[0].name, closing.clients[0].phone)
  await closeContact(baseURL!, sector.id, agent, closing.clients[0].name, closing)
  await receive(baseURL!, sector.id, closing.clients[1].name, closing.clients[1].phone)
  await closeContact(baseURL!, sector.id, duplicate, closing.clients[1].name, closing)

  await signIn(page, supervisor, userPassword)
  await page.goto('/dashboard')
  const label = `${name} · ${sector.name}`
  await expect(ringGraph(page).getByRole('listitem').filter({ hasText: label })).toHaveCount(2)
})
