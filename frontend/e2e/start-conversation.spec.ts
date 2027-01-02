import { expect, request as apiRequest, type APIRequestContext } from '@playwright/test'
import {
  admin,
  defaultMunicipality,
  openQueued,
  patchJson,
  seedDirectory,
  seedSector,
  signIn,
  unique,
  userPassword,
  test,
  unrouteAfterEach,
} from './fixtures'

unrouteAfterEach()

async function connectSector(baseURL: string, request: APIRequestContext, sectorId: number) {
  const api = await apiRequest.newContext({ baseURL })
  expect(
    (
      await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } })
    ).ok(),
  ).toBeTruthy()
  expect((await api.post(`/api/sectors/${sectorId}/connection`)).ok()).toBeTruthy()
  await api.dispose()
  expect((await request.post(`/api/test/messaging/sectors/${sectorId}/pair`)).ok()).toBeTruthy()
}

async function loginApi(baseURL: string, email: string, password = userPassword) {
  const api = await apiRequest.newContext({ baseURL })
  expect((await api.post('/api/auth/login', { data: { email, password } })).ok()).toBeTruthy()
  return api
}

function personName(email: string) {
  return email.replace(/^([a-z]+)\.(\d+)@.*$/, '$1 $2')
}

async function receiveMessage(
  request: APIRequestContext,
  sectorId: number,
  phone: string,
  contactName: string,
  body: string,
  suffix: string,
) {
  expect(
    (
      await request.post(`/api/test/messaging/sectors/${sectorId}/receive`, {
        data: {
          externalMessageId: `E2E-${suffix}`,
          phone,
          contactName,
          body,
        },
      })
    ).ok(),
  ).toBeTruthy()
}

async function ticketIdOfContact(api: APIRequestContext, sectorId: number, contactName: string) {
  const tickets = (await (await api.get(`/api/sectors/${sectorId}/tickets`)).json()) as {
    id: number
    contact: { name: string }
  }[]
  const ticket = tickets.find((item) => item.contact.name === contactName)
  expect(ticket).toBeTruthy()
  return ticket!.id
}

async function receiveCard(
  request: APIRequestContext,
  sectorId: number,
  phone: string,
  contactName: string,
  cards: { name: string; phones: string[] }[],
  suffix: string,
) {
  expect(
    (
      await request.post(`/api/test/messaging/sectors/${sectorId}/receive`, {
        data: {
          externalMessageId: `E2E-${suffix}`,
          phone,
          contactName,
          type: 'contact',
          contactCards: cards.map((item) => ({
            name: item.name,
            organization: null,
            phones: item.phones.map((itemPhone) => ({
              phone: itemPhone,
              whatsAppId: itemPhone,
            })),
          })),
        },
      })
    ).ok(),
  ).toBeTruthy()
}

function phoneLabel(digits: string) {
  return `+55 (${digits.slice(2, 4)}) ${digits.slice(4, 9)}-${digits.slice(9)}`
}

async function assignTicketTo(
  baseURL: string,
  sectorId: number,
  email: string,
  contactName: string,
) {
  const api = await loginApi(baseURL, email)
  const ticketId = await ticketIdOfContact(api, sectorId, contactName)
  expect((await api.post(`/api/tickets/${ticketId}/assign`)).ok()).toBeTruthy()
  await api.dispose()
  return ticketId
}

test('atendente busca um contato e inicia o chamado pelo número do setor', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  const { sector, agent, supervisor } = await seedSector(baseURL!)
  await connectSector(baseURL!, request, sector.id)
  const { id, phone } = unique()
  const name = `Carla ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name, phone, organization: 0, sector: sector.id }],
  )

  await signIn(page, agent, userPassword)
  await page.getByRole('button', { name: 'Novo chamado' }).click()
  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  await sheet.getByRole('searchbox', { name: 'Buscar contato' }).fill(name)
  const row = sheet.getByRole('row', { name: new RegExp(name) })
  await expect(row).toContainText(`Prefeitura ${id}`)
  await expect(row).toContainText(defaultMunicipality)
  await sheet.getByRole('row', { name: new RegExp(name) }).click()
  await sheet.getByRole('textbox', { name: 'Mensagem' }).fill('Bom dia, sua guia está pronta.')
  await sheet.getByRole('button', { name: 'Enviar' }).click()

  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  await expect(page.getByText('Chamado iniciado')).toBeVisible()
  await expect(page.getByRole('heading', { name })).toBeVisible()
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  const firstMessage = conversation
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({ hasText: 'Bom dia, sua guia está pronta.' })
  await expect(firstMessage.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
  )
  await expect(firstMessage.locator('strong')).toHaveText(/agent \d+:/)
  await expect(firstMessage.locator('p.whitespace-pre-wrap')).toHaveText(
    /agent \d+:\nBom dia, sua guia está pronta\./,
  )
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toBeVisible()
  await expect(conversation.getByRole('listitem').first()).toContainText(
    `${agent.replace(/^agent\.(\d+)@.*$/, 'agent $1')} abriu e assumiu o chamado`,
  )
  const ticketUrl = page.url()
  const detail = await page.request.get(`/api/tickets/${ticketUrl.split('/').pop()}`)
  const organization = ((await detail.json()) as { organization: { name: string } }).organization
  expect(organization.name).toBe(`Prefeitura ${id}`)
  await page.goto(ticketUrl)

  const otherContext = await browser.newContext()
  const other = await otherContext.newPage()
  await signIn(other, supervisor, userPassword)
  await other.getByRole('button', { name: 'Novo chamado' }).click()
  const otherSheet = other.getByRole('dialog', { name: 'Novo chamado' })
  await otherSheet.getByRole('searchbox', { name: 'Buscar contato' }).fill(name)
  await otherSheet.getByRole('row', { name: new RegExp(name) }).click()
  await expect(otherSheet).toBeVisible()
  await expect(
    otherSheet.getByText(new RegExp(`O contato já tem um chamado aberto com agent \\d+\\.`)),
  ).toBeVisible()
  await expect(otherSheet.getByRole('button', { name: 'Enviar' })).toBeDisabled()
  await expect(other).not.toHaveURL(ticketUrl)
  await otherContext.close()
})

test('contato com chamado na fila leva ao chamado existente', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, request, sector.id)
  const { id, phone } = unique()
  const name = `Cliente ${id}`
  expect(
    (
      await request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
        data: {
          externalMessageId: `E2E-${id}`,
          phone,
          contactName: name,
          body: 'Preciso de ajuda',
        },
      })
    ).ok(),
  ).toBeTruthy()

  await signIn(page, agent, userPassword)
  await page.getByRole('button', { name: 'Novo chamado' }).click()
  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  await sheet.getByRole('searchbox', { name: 'Buscar contato' }).fill(phone)
  await sheet.getByRole('row', { name: new RegExp(name) }).click()

  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  await expect(conversation).toContainText('Preciso de ajuda')
  await expect(conversation).toContainText('Chamado na fila. Assuma o chamado para responder.')
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toHaveCount(0)
})

test('atendente cadastra o contato em "Novo chamado" e envia a primeira mensagem', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, request, sector.id)
  const { id, phone } = unique()
  const taken = `Lia ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name: taken, phone, organization: 0, sector: sector.id }],
  )

  await signIn(page, agent, userPassword)
  await page.getByRole('button', { name: 'Novo chamado' }).click()
  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  await sheet.getByRole('searchbox', { name: 'Buscar contato' }).fill(`Marta ${id}`)
  await expect(sheet.getByText('Nenhum contato encontrado.')).toBeVisible()
  await sheet.getByRole('button', { name: 'Novo contato' }).click()

  const drawer = page.getByRole('dialog', { name: 'Novo contato' })
  await expect(drawer.getByRole('checkbox', { name: sector.name })).toBeChecked()
  await drawer.getByLabel('Nome').fill(`Marta ${id}`)
  await drawer.getByLabel('Telefone (WhatsApp)').fill(phone)
  await drawer.getByLabel('Órgão').fill(`Prefeitura ${id}`)
  await page.getByRole('option', { name: new RegExp(`Prefeitura ${id}`) }).click()
  await drawer.getByRole('button', { name: 'Cadastrar contato' }).click()
  await expect(drawer.getByRole('alert')).toHaveText('Já existe um contato com este telefone.')

  await drawer.getByRole('button', { name: 'Cancelar' }).click()
  await expect(drawer).toBeHidden()
  await expect(sheet).toBeVisible()
  await expect(sheet.getByRole('searchbox', { name: 'Buscar contato' })).toHaveValue(`Marta ${id}`)

  await sheet.getByRole('button', { name: 'Novo contato' }).click()
  await expect(drawer).toBeVisible()
  await page.keyboard.press('Escape')
  await page.mouse.click(10, 300)
  await expect(drawer).toBeVisible()
  await drawer.getByRole('button', { name: 'Cancelar' }).click()
  await expect(drawer).toBeHidden()
  await expect(sheet).toBeVisible()

  const newPhone = `5531${id}`
  await sheet.getByRole('button', { name: 'Novo contato' }).click()
  await drawer.getByLabel('Nome').fill(`Marta ${id}`)
  await drawer.getByLabel('Telefone (WhatsApp)').fill(newPhone)
  await drawer.getByLabel('Órgão').fill(`Prefeitura ${id}`)
  await page.getByRole('option', { name: new RegExp(`Prefeitura ${id}`) }).click()
  await drawer.getByRole('button', { name: 'Cadastrar contato' }).click()
  await expect(drawer).toBeHidden()
  await expect(page.getByText('Contato salvo')).toBeVisible()
  await expect(sheet).toContainText(`Marta ${id}`)
  await expect(sheet.getByRole('button', { name: 'Trocar' })).toBeVisible()
  await sheet.getByRole('textbox', { name: 'Mensagem' }).fill('Bom dia, seu cadastro foi feito.')
  await sheet.getByRole('button', { name: 'Enviar' }).click()

  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  await expect(page.getByText('Chamado iniciado')).toBeVisible()
  await expect(page.getByRole('heading', { name: `Marta ${id}` })).toBeVisible()
  await expect(
    page
      .getByRole('region', { name: 'Conversa', exact: true })
      .getByRole('listitem', { name: 'Mensagem enviada' })
      .filter({ hasText: 'Bom dia, seu cadastro foi feito.' })
      .locator('[data-slot="message-status"]'),
  ).toHaveAttribute('aria-label', 'Enviada')
})

test('a busca de Novo chamado abre no setor de quem usa, com a etiqueta, e remover o filtro mostra todos', async ({
  page,
  baseURL,
}) => {
  const own = await seedSector(baseURL!)
  const other = await seedSector(baseURL!)
  const { id } = unique()
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [
      { name: `Iara ${id}`, phone: `5511${id}`, organization: 0, sector: own.sector.id },
      { name: `Jonas ${id}`, phone: `5521${id}`, organization: 0, sector: other.sector.id },
    ],
  )
  await signIn(page, own.agent, userPassword)
  await page.getByRole('button', { name: 'Novo chamado' }).click()
  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  const search = sheet.getByRole('searchbox', { name: 'Buscar contato' })
  await search.fill(id)
  await expect(sheet.getByRole('row', { name: new RegExp(`Iara ${id}`) })).toBeVisible()
  await expect(sheet.getByRole('row', { name: new RegExp(`Jonas ${id}`) })).toHaveCount(0)
  const setorTag = sheet.locator('[data-filter-tag="setor"]')
  await expect(setorTag).toContainText(`Setor: ${own.sector.name}`)

  await sheet.getByRole('button', { name: 'Remover filtro Setor' }).click()
  await expect(sheet.locator('[data-filter-tag="setor"]')).toHaveCount(0)
  await expect(sheet.getByRole('row', { name: new RegExp(`Jonas ${id}`) })).toBeVisible()

  await sheet.getByRole('button', { name: 'Cancelar' }).click()
  await page.getByRole('button', { name: 'Novo chamado' }).click()
  const reopened = page.getByRole('dialog', { name: 'Novo chamado' })
  await expect(reopened.getByRole('searchbox', { name: 'Buscar contato' })).toHaveValue('')
  await expect(reopened.locator('[data-filter-tag="setor"]')).toContainText(
    `Setor: ${own.sector.name}`,
  )
})

test('a busca de Novo chamado filtra por município e órgão no cabeçalho, somando com a busca', async ({
  page,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const { id } = unique()
  await seedDirectory(
    baseURL!,
    [
      { name: `Câmara ${id}`, municipality: 'Iacanga' },
      { name: `Prefeitura ${id}`, municipality: 'Iacanga' },
      { name: `Câmara ${id}`, municipality: 'Peruíbe' },
    ],
    [
      { name: `Kátia ${id}`, phone: `5511${id}`, organization: 0, sector: sector.id },
      { name: `Léo ${id}`, phone: `5521${id}`, organization: 1, sector: sector.id },
      { name: `Nina ${id}`, phone: `5531${id}`, organization: 2, sector: sector.id },
    ],
  )
  await signIn(page, agent, userPassword)
  await page.getByRole('button', { name: 'Novo chamado' }).click()
  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  const rows = sheet.getByRole('row').filter({ hasText: id })
  const apply = () => page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  const menu = (name: string) => sheet.getByRole('table').getByRole('button', { name, exact: true })
  await expect(rows).toHaveCount(3)

  await menu('Órgão').click()
  const municipalitySearch = page.getByRole('searchbox', { name: 'Buscar valor de Município' })
  await municipalitySearch.fill('iacanga')
  await page.getByRole('checkbox', { name: 'Iacanga', exact: true }).click()
  await apply()
  await expect(rows).toHaveCount(2)
  await expect(rows.filter({ hasText: `Nina ${id}` })).toHaveCount(0)
  await expect(sheet.locator('[data-filter-tag="municipio"]')).toContainText('Município: Iacanga')
  await expect(menu('Órgão')).toHaveAttribute('data-filtered', 'true')

  await menu('Órgão').click()
  await page.getByRole('searchbox', { name: 'Buscar valor de Órgão' }).fill(id)
  await page.getByRole('checkbox', { name: `Prefeitura ${id} — Iacanga`, exact: true }).click()
  await apply()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Léo ${id}`)
  await expect(sheet.locator('[data-filter-tag="orgao"]')).toContainText(
    `Órgão: Prefeitura ${id} — Iacanga`,
  )

  const search = sheet.getByRole('searchbox', { name: 'Buscar contato' })
  await search.fill(`Kátia ${id}`)
  await expect(rows).toHaveCount(0)
  await search.fill(`Léo ${id}`)
  await expect(rows).toHaveCount(1)
  await search.fill('iacanga')
  await expect(rows).toHaveCount(1)

  await sheet.getByRole('button', { name: 'Remover filtro Órgão' }).click()
  await expect(rows).toHaveCount(2)
  await expect(rows.filter({ hasText: `Nina ${id}` })).toHaveCount(0)
  await expect(sheet.locator('[data-filter-tag="municipio"]')).toContainText('Município: Iacanga')
  await sheet.getByRole('button', { name: 'Remover filtro Município' }).click()
  await expect(rows).toHaveCount(2)
  await expect(rows.filter({ hasText: `Nina ${id}` })).toHaveCount(0)
})

test('a lista de Novo chamado pagina de 10 em 10, e mudar busca, filtro ou tamanho volta à página 1', async ({
  page,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const { id } = unique()
  const names = Array.from(
    { length: 23 },
    (_, i) => `Contato ${id} ${String(i + 1).padStart(2, '0')}`,
  )
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }, { name: `Câmara ${id}`, municipality: 'Iacanga' }],
    names.map((name, i) => ({
      name,
      phone: `5511${id.slice(0, 7)}${String(i).padStart(2, '0')}`,
      organization: i === 22 ? 1 : 0,
      sector: sector.id,
    })),
  )
  await signIn(page, agent, userPassword)
  await page.getByRole('button', { name: 'Novo chamado' }).click()
  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  const search = sheet.getByRole('searchbox', { name: 'Buscar contato' })
  const rows = sheet.getByRole('row').filter({ hasText: id })
  const pagination = sheet.getByRole('navigation', { name: 'Paginação' })
  const sizeSelect = () => sheet.getByRole('combobox', { name: 'Por página' })
  const chooseSize = async (size: number) => {
    await sizeSelect().click()
    await page.getByRole('option', { name: String(size), exact: true }).click()
  }

  await search.fill(id)
  await expect(rows).toHaveCount(10)
  await expect(rows.last()).toContainText(names[9])
  await expect(sheet.getByText('Página 1 de 3 · 23 contatos')).toBeVisible()
  await expect(sizeSelect()).toContainText('10')

  await pagination.getByRole('button', { name: 'Próxima' }).click()
  await expect(sheet.getByText('Página 2 de 3 · 23 contatos')).toBeVisible()
  await expect(rows).toHaveCount(10)
  await expect(rows.first()).toContainText(names[10])

  await chooseSize(20)
  await expect(rows).toHaveCount(20)
  await expect(sheet.getByText('Página 1 de 2 · 23 contatos')).toBeVisible()
  await pagination.getByRole('button', { name: 'Próxima' }).click()
  await expect(rows).toHaveCount(3)
  await expect(rows.last()).toContainText(names[22])

  await search.fill(`${id} 0`)
  await expect(rows).toHaveCount(9)
  await expect(sheet.getByText('Página 1 de 1 · 9 contatos')).toBeVisible()

  await chooseSize(10)
  await search.fill(id)
  await expect(sheet.getByText('Página 1 de 3 · 23 contatos')).toBeVisible()
  await pagination.getByRole('button', { name: 'Próxima' }).click()
  await expect(sheet.getByText('Página 2 de 3 · 23 contatos')).toBeVisible()
  await sheet
    .getByRole('table')
    .getByRole('button', { name: 'Setores e módulos', exact: true })
    .click()
  await page.getByRole('checkbox', { name: sector.name, exact: true }).click()
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect(sheet.getByText('Página 1 de 3 · 23 contatos')).toBeVisible()
  await expect(sheet.locator('[data-filter-tag="setor"]')).toHaveCount(0)
})

test('mudar filtro em Novo chamado na página 2 desabilita a paginação com dados anteriores', async ({
  page,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const { id } = unique()
  const names = Array.from(
    { length: 23 },
    (_, i) => `Contato ${id} ${String(i + 1).padStart(2, '0')}`,
  )
  const [organization] = await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    names.map((name, i) => ({
      name,
      phone: `5511${id.slice(0, 7)}${String(i).padStart(2, '0')}`,
      organization: 0,
      sector: sector.id,
    })),
  )
  await signIn(page, agent, userPassword)
  await page.getByRole('button', { name: 'Novo chamado' }).click()
  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  const search = sheet.getByRole('searchbox', { name: 'Buscar contato' })
  const rows = sheet.getByRole('row').filter({ hasText: id })
  const pagination = sheet.getByRole('navigation', { name: 'Paginação' })
  await search.fill(id)
  await expect(sheet.getByText('Página 1 de 3 · 23 contatos')).toBeVisible()
  await pagination.getByRole('button', { name: 'Próxima' }).click()
  await expect(sheet.getByText('Página 2 de 3 · 23 contatos')).toBeVisible()
  await expect(rows).toHaveCount(10)

  let markHeld = () => {}
  const held = new Promise<void>((resolve) => {
    markHeld = resolve
  })
  let releaseHold = () => {}
  const hold = new Promise<void>((resolve) => {
    releaseHold = resolve
  })
  await page.route('**/api/contacts?**', async (route) => {
    const url = new URL(route.request().url())
    if (
      url.pathname === '/api/contacts' &&
      url.searchParams.getAll('organizationId').includes(String(organization.id)) &&
      url.searchParams.get('page') === '1'
    ) {
      markHeld()
      await hold
    }
    await route.continue()
  })

  await sheet.getByRole('table').getByRole('button', { name: 'Órgão', exact: true }).click()
  await page.getByRole('searchbox', { name: 'Buscar valor de Órgão' }).fill(`Prefeitura ${id}`)
  await page.getByRole('checkbox', { name: `Prefeitura ${id} — Itu`, exact: true }).click()
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await held
  await expect(rows).toHaveCount(10)
  await expect(sheet.getByText('Página 2 de 3 · 23 contatos')).toBeVisible()
  for (const name of ['Anterior', 'Próxima', 'Página 1', 'Página 2', 'Página 3']) {
    await expect(pagination.getByRole('button', { name, exact: true })).toBeDisabled()
  }
  await expect(sheet.getByRole('combobox', { name: 'Por página' })).toBeDisabled()

  releaseHold()
  await expect(sheet.getByText('Página 1 de 3 · 23 contatos')).toBeVisible()
  const next = pagination.getByRole('button', { name: 'Próxima', exact: true })
  await expect(next).toBeEnabled()
  await next.focus()
  await page.keyboard.press('Enter')
  await expect(sheet.getByText('Página 2 de 3 · 23 contatos')).toBeVisible()
  await expect(rows).toHaveCount(10)
  await expect(next).toBeFocused()
})

test('Novo chamado escolhe o contato e abre o menu da coluna pelo teclado, com Enter, Espaço e Esc', async ({
  page,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const { id } = unique()
  const names = Array.from(
    { length: 23 },
    (_, i) => `Contato ${id} ${String(i + 1).padStart(2, '0')}`,
  )
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    names.map((name, i) => ({
      name,
      phone: `5511${id.slice(0, 7)}${String(i).padStart(2, '0')}`,
      organization: 0,
      sector: sector.id,
    })),
  )
  await signIn(page, agent, userPassword)
  await page.getByRole('button', { name: 'Novo chamado' }).click()
  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  const search = sheet.getByRole('searchbox', { name: 'Buscar contato' })
  await search.fill(id)
  await expect(sheet.getByRole('row').filter({ hasText: id })).toHaveCount(10)
  await sheet.getByRole('combobox', { name: 'Por página' }).click()
  await page.getByRole('option', { name: '100', exact: true }).click()
  const rows = sheet.getByRole('row').filter({ hasText: id })
  await expect(rows).toHaveCount(23)
  const last = rows.filter({ hasText: names[22] })

  await search.focus()
  for (let i = 0; i < 60 && !(await last.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press('Tab')
  }
  await expect(last).toBeFocused()
  await page.keyboard.press('Space')
  await expect(sheet.getByRole('button', { name: 'Trocar' })).toBeVisible()
  await expect(sheet).toContainText(names[22])

  await sheet.getByRole('button', { name: 'Trocar' }).click()
  const menu = sheet
    .getByRole('table')
    .getByRole('button', { name: 'Setores e módulos', exact: true })
  await menu.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('checkbox', { name: sector.name, exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('checkbox', { name: sector.name, exact: true })).toHaveCount(0)
  await expect(menu).toBeFocused()

  await page.keyboard.press('Enter')
  const sectorCheckbox = page.getByRole('checkbox', { name: sector.name, exact: true })
  await sectorCheckbox.focus()
  await page.keyboard.press('Space')
  await expect(sectorCheckbox).toHaveAttribute('aria-checked', 'false')
  await page.getByRole('button', { name: 'Aplicar', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(sheet.locator('[data-filter-tag="setor"]')).toHaveCount(0)
})

test('o filtro no cabeçalho de Setores e módulos vale OU dentro da lista e E entre listas, sem reordenar', async ({
  page,
  baseURL,
}) => {
  const first = await seedSector(baseURL!)
  const second = await seedSector(baseURL!)
  const third = await seedSector(baseURL!)
  const { id } = unique()
  await seedDirectory(
    baseURL!,
    [{ name: `Órgão A ${id}` }, { name: `Órgão B ${id}` }],
    [
      { name: `Ana ${id}`, phone: `5511${id}`, organization: 0, sector: first.sector.id },
      { name: `Bia ${id}`, phone: `5521${id}`, organization: 0, sector: second.sector.id },
      { name: `Caio ${id}`, phone: `5531${id}`, organization: 1, sector: first.sector.id },
      { name: `Dani ${id}`, phone: `5541${id}`, organization: 1, sector: third.sector.id },
    ],
  )
  await signIn(page, admin.email, admin.password)
  await page.getByRole('button', { name: 'Novo chamado' }).click()
  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  await sheet.getByRole('combobox', { name: 'Setor' }).click()
  await page.getByRole('option', { name: first.sector.name, exact: true }).click()
  await sheet.getByRole('searchbox', { name: 'Buscar contato' }).fill(id)
  const rows = sheet.getByRole('row').filter({ hasText: id })
  await expect(rows).toHaveCount(4)
  await expect(sheet.locator('[data-filter-tag="setor"]')).toHaveCount(0)

  await sheet.getByRole('table').getByRole('button', { name: 'Contato', exact: true }).click()
  await page.getByRole('radio', { name: 'Decrescente', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(rows).toHaveText([
    new RegExp(`Dani ${id}`),
    new RegExp(`Caio ${id}`),
    new RegExp(`Bia ${id}`),
    new RegExp(`Ana ${id}`),
  ])

  const menu = (name: string) => sheet.getByRole('table').getByRole('button', { name, exact: true })
  const apply = () => page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await menu('Setores e módulos').click()
  await page.getByRole('checkbox', { name: first.sector.name, exact: true }).click()
  await page.getByRole('checkbox', { name: second.sector.name, exact: true }).click()
  await apply()
  await expect(rows).toHaveText([
    new RegExp(`Caio ${id}`),
    new RegExp(`Bia ${id}`),
    new RegExp(`Ana ${id}`),
  ])
  await expect(sheet.locator('[data-filter-tag="setor"]')).toContainText(first.sector.name)
  await expect(sheet.locator('[data-filter-tag="setor"]')).toContainText(second.sector.name)

  await menu('Órgão').click()
  await page.getByRole('searchbox', { name: 'Buscar valor de Órgão' }).fill(id)
  await page
    .getByRole('checkbox', { name: `Órgão A ${id} — ${defaultMunicipality}`, exact: true })
    .click()
  await apply()
  await expect(rows).toHaveText([new RegExp(`Bia ${id}`), new RegExp(`Ana ${id}`)])
  await expect(sheet.locator('[data-filter-tag="orgao"]')).toContainText(`Órgão: Órgão A ${id}`)

  await sheet.getByRole('button', { name: 'Remover filtro Setor' }).click()
  await expect(sheet.locator('[data-filter-tag="setor"]')).toHaveCount(0)
  await expect(sheet.locator('[data-filter-tag="orgao"]')).toContainText(`Órgão: Órgão A ${id}`)
  await expect(rows).toHaveText([new RegExp(`Bia ${id}`), new RegExp(`Ana ${id}`)])

  await sheet.getByRole('button', { name: 'Remover filtro Órgão' }).click()
  await expect(rows).toHaveCount(4)
  await expect(rows).toHaveText([
    new RegExp(`Dani ${id}`),
    new RegExp(`Caio ${id}`),
    new RegExp(`Bia ${id}`),
    new RegExp(`Ana ${id}`),
  ])
})

test('a tabela de Novo chamado mostra foto, colunas sem Ações, resumo com foto e a janela de 880px com rolagem', async ({
  page,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const { id } = unique()
  const names = Array.from(
    { length: 15 },
    (_, i) => `Pessoa ${id} ${String(i + 1).padStart(2, '0')}`,
  )
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    names.map((name, i) => ({
      name,
      phone: `5511${id.slice(0, 7)}${String(i).padStart(2, '0')}`,
      organization: 0,
      sector: sector.id,
    })),
  )
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
  )
  await page.route('**/api/contacts?**', async (route) => {
    await patchJson<{ items: { name: string; photoVersion: string | null }[] }>(route, (body) => ({
      ...body,
      items: body.items.map((item) => ({ ...item, photoVersion: 'e2e-853' })),
    }))
  })
  await page.route('**/api/contacts/*/photo/thumbnail*', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: png }),
  )

  await signIn(page, agent, userPassword)
  await page.getByRole('button', { name: 'Novo chamado' }).click()
  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  await expect(sheet).toBeVisible()
  await sheet.getByRole('searchbox', { name: 'Buscar contato' }).fill(id)
  const box = await sheet.boundingBox()
  expect(box!.width).toBeCloseTo(880, 0)
  await expect(sheet.getByRole('columnheader', { name: 'Contato' })).toBeVisible()
  await expect(sheet.getByRole('columnheader', { name: 'Órgão' })).toBeVisible()
  await expect(sheet.getByRole('columnheader', { name: 'Setores e módulos' })).toBeVisible()
  await expect(sheet.getByRole('columnheader', { name: 'Ações' })).toHaveCount(0)
  await expect(sheet.getByRole('table')).toBeVisible()
  const avatar = sheet.getByTestId('contact-avatar').first()
  await expect(avatar).toHaveAttribute('data-kind', 'photo')
  const container = sheet.locator('[data-slot="table-container"]')
  const scroll = await container.evaluate((el) => ({
    scrollable: el.scrollHeight > el.clientHeight,
    maxHeight: getComputedStyle(el).maxHeight,
    sticky: getComputedStyle(el.querySelector('thead')!).position,
  }))
  expect(scroll.scrollable).toBe(true)
  expect(scroll.sticky).toBe('sticky')
  await expect(sheet.getByRole('navigation', { name: 'Paginação' })).toBeVisible()

  await sheet.getByRole('row').filter({ hasText: names[0] }).click()
  await expect(sheet.getByRole('button', { name: 'Trocar' })).toBeVisible()
  const summaryAvatar = sheet.getByTestId('contact-avatar')
  await expect(summaryAvatar).toHaveAttribute('data-kind', 'photo')
  await expect(sheet.getByTestId('contact-avatar').locator('img')).toHaveAttribute('alt', names[0])
})

test('no celular o seletor de contato vira cartões com foto e o painel Filtros em acordeão', async ({
  page,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const { id } = unique()
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [
      { name: `Marta ${id}`, phone: `5511${id}`, organization: 0, sector: sector.id },
      { name: `Nara ${id}`, phone: `5521${id}`, organization: 0, sector: sector.id },
    ],
  )
  await page.setViewportSize({ width: 390, height: 844 })
  await signIn(page, agent, userPassword)
  await page.getByRole('button', { name: 'Novo chamado' }).click()
  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  await expect(sheet.getByRole('table')).toHaveCount(0)
  const cards = sheet.getByRole('list', { name: 'Contatos' })
  await expect(cards.getByRole('button')).toHaveCount(2)
  await expect(cards.getByTestId('contact-avatar').first()).toBeVisible()

  const filterButton = sheet.getByRole('button', { name: /^Filtros/ })
  await expect(filterButton).toHaveAccessibleName('Filtros, 1 ativo')
  await filterButton.click()
  const panel = page.getByRole('dialog', { name: 'Filtros' })
  await expect(panel.getByRole('combobox', { name: 'Ordenar por' })).toBeVisible()
  for (const name of ['Setor', 'Módulo', 'Município', 'Órgão']) {
    await expect(panel.getByRole('button', { name: new RegExp(`^${name}`) })).toBeVisible()
  }
  await panel.getByRole('button', { name: /^Setor/ }).click()
  await expect(panel.getByRole('checkbox', { name: sector.name, exact: true })).toBeVisible()
  await panel.getByRole('button', { name: 'Aplicar' }).click()
  await expect(panel).toHaveCount(0)

  await cards.getByRole('button', { name: new RegExp(`Marta ${id}`) }).click()
  await expect(sheet.getByRole('button', { name: 'Trocar' })).toBeVisible()
  await expect(sheet.getByTestId('contact-avatar')).toBeVisible()
})

test('contato sem telefone fica desabilitado no seletor de Novo chamado', async ({
  page,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const { id } = unique()
  const name = `Sem telefone ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name, phone: `5511${id}`, organization: 0, sector: sector.id }],
  )
  await page.route('**/api/contacts?**', async (route) => {
    await patchJson<{ items: { name: string; phone: string | null }[] }>(route, (body) => ({
      ...body,
      items: body.items.map((item) => (item.name === name ? { ...item, phone: null } : item)),
    }))
  })
  await signIn(page, agent, userPassword)
  await page.getByRole('button', { name: 'Novo chamado' }).click()
  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  await sheet.getByRole('searchbox', { name: 'Buscar contato' }).fill(name)
  const row = sheet.getByRole('row').filter({ hasText: name })
  await expect(row).toHaveAttribute('aria-disabled', 'true')
  await expect(row).toHaveAttribute('tabindex', '-1')
  await row.click({ force: true })
  await expect(sheet.getByRole('textbox', { name: 'Mensagem' })).toHaveCount(0)
})

test('atendente inicia o chamado pela linha da lista de Contatos, com o setor próprio', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, request, sector.id)
  const { id, phone } = unique()
  const name = `Sônia ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name, phone, organization: 0, sector: sector.id }],
  )

  await signIn(page, agent, userPassword)
  await page.goto(`/contatos?busca=${id}`)
  await page.getByRole('button', { name: `Novo chamado para ${name}` }).click()

  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  await expect(sheet).toBeVisible()
  await expect(sheet.getByRole('combobox', { name: 'Setor' })).toHaveCount(0)
  await expect(sheet).toContainText(name)
  await expect(sheet).toContainText(`Prefeitura ${id}`)
  await sheet.getByRole('textbox', { name: 'Mensagem' }).fill('Bom dia, seu chamado foi aberto.')
  await sheet.getByRole('button', { name: 'Enviar' }).click()

  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  await expect(page.getByText('Chamado iniciado')).toBeVisible()
  await expect(page.getByRole('heading', { name })).toBeVisible()
  await expect(
    page
      .getByRole('region', { name: 'Conversa', exact: true })
      .getByRole('listitem', { name: 'Mensagem enviada' })
      .filter({ hasText: 'Bom dia, seu chamado foi aberto.' })
      .locator('[data-slot="message-status"]'),
  ).toHaveAttribute('aria-label', 'Enviada')
  const detail = await page.request.get(`/api/tickets/${page.url().split('/').pop()}`)
  const ticket = (await detail.json()) as { sector: { id: number } }
  expect(ticket.sector.id).toBe(sector.id)
})

test('administrador escolhe o setor na janela aberta pela linha, mantendo o contato', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector } = await seedSector(baseURL!)
  await connectSector(baseURL!, request, sector.id)
  const { id, phone } = unique()
  const name = `Tadeu ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name, phone, organization: 0, sector: sector.id }],
  )

  await signIn(page, admin.email, admin.password)
  await page.goto(`/contatos?busca=${id}`)
  await page.getByRole('button', { name: `Novo chamado para ${name}` }).click()

  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  const sectorSelect = sheet.getByRole('combobox', { name: 'Setor' })
  await expect(sectorSelect).toContainText('Escolha um setor')
  await expect(sheet).toContainText(name)
  await expect(sheet.getByRole('button', { name: 'Enviar' })).toBeDisabled()

  await sectorSelect.click()
  await page.getByRole('option', { name: sector.name, exact: true }).click()
  await expect(sheet).toContainText(name)
  await expect(sheet.getByRole('button', { name: 'Enviar' })).toBeEnabled()
  await sheet.getByRole('textbox', { name: 'Mensagem' }).fill('Bom dia, falei com a prefeitura.')
  await sheet.getByRole('button', { name: 'Enviar' }).click()

  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  await expect(page.getByText('Chamado iniciado')).toBeVisible()
  const detail = await page.request.get(`/api/tickets/${page.url().split('/').pop()}`)
  const ticket = (await detail.json()) as { sector: { id: number } }
  expect(ticket.sector.id).toBe(sector.id)
})

test('administrador troca o setor pela linha, mantém o contato e vai ao chamado do novo setor', async ({
  page,
  request,
  baseURL,
}) => {
  const first = await seedSector(baseURL!)
  const second = await seedSector(baseURL!)
  await connectSector(baseURL!, request, second.sector.id)
  const { id, phone } = unique()
  const name = `Úrsula ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name, phone, organization: 0, sector: first.sector.id }],
  )
  expect(
    (
      await request.post(`/api/test/messaging/sectors/${second.sector.id}/receive`, {
        data: {
          externalMessageId: `E2E-${id}`,
          phone,
          contactName: name,
          body: 'Já estou com um chamado aberto',
        },
      })
    ).ok(),
  ).toBeTruthy()

  await page.route(`**/api/sectors/${second.sector.id}/contacts/*/open-ticket`, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500))
    await route.continue()
  })

  await signIn(page, admin.email, admin.password)
  await page.goto(`/contatos?busca=${id}`)
  await page.getByRole('button', { name: `Novo chamado para ${name}` }).click()

  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  const sectorSelect = sheet.getByRole('combobox', { name: 'Setor' })
  await sectorSelect.click()
  await page.getByRole('option', { name: first.sector.name, exact: true }).click()
  await expect(sheet).toContainText(name)
  await expect(sheet.getByRole('textbox', { name: 'Mensagem' })).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Enviar' })).toBeEnabled()

  await sectorSelect.click()
  await page.getByRole('option', { name: second.sector.name, exact: true }).click()

  await expect(sheet).toContainText(name)
  await expect(sheet.getByRole('textbox', { name: 'Mensagem' })).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Enviar' })).toBeDisabled()

  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  await expect(page.getByText('O contato já tem um chamado aberto no setor.')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Conversa', exact: true })).toContainText(
    'Já estou com um chamado aberto',
  )
})

test('administrador troca o setor em Chamados mantendo o contato escolhido', async ({
  page,
  baseURL,
}) => {
  const first = await seedSector(baseURL!)
  const second = await seedSector(baseURL!)
  const { id, phone } = unique()
  const name = `Yara ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name, phone, organization: 0, sector: first.sector.id }],
  )

  await signIn(page, admin.email, admin.password)
  await page.getByRole('button', { name: 'Novo chamado' }).click()
  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  const sectorSelect = sheet.getByRole('combobox', { name: 'Setor' })
  await sectorSelect.click()
  await page.getByRole('option', { name: first.sector.name, exact: true }).click()
  await sheet.getByRole('searchbox', { name: 'Buscar contato' }).fill(name)
  await sheet.getByRole('row', { name: new RegExp(name) }).click()
  await expect(sheet.getByRole('textbox', { name: 'Mensagem' })).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Enviar' })).toBeEnabled()

  await sectorSelect.click()
  await page.getByRole('option', { name: second.sector.name, exact: true }).click()
  await expect(sheet).toContainText(name)
  await expect(sheet.getByRole('textbox', { name: 'Mensagem' })).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Enviar' })).toBeEnabled()
})

test('contato sem telefone não inicia chamado pela linha e explica o motivo', async ({
  page,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const { id, phone } = unique()
  const name = `Sem telefone ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name, phone, organization: 0, sector: sector.id }],
  )
  await page.route('**/api/contacts?**', async (route) => {
    await patchJson<{ items: { name: string; phone: string | null }[] }>(route, (body) => ({
      ...body,
      items: body.items.map((item) => (item.name === name ? { ...item, phone: null } : item)),
    }))
  })

  await signIn(page, agent, userPassword)
  await page.goto(`/contatos?busca=${id}`)
  await page.getByRole('button', { name: `Novo chamado para ${name}` }).click()

  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  await expect(sheet).toBeVisible()
  await expect(sheet.getByRole('alert')).toContainText(
    'Este contato não tem telefone. Cadastre o telefone no contato para iniciar o chamado.',
  )
  await expect(sheet.getByRole('button', { name: 'Enviar' })).toHaveCount(0)
  await expect(sheet.getByRole('textbox', { name: 'Mensagem' })).toHaveCount(0)

  const tickets = await page.request.get(`/api/sectors/${sector.id}/tickets`)
  const list = (await tickets.json()) as { contact: { name: string } }[]
  expect(list.some((item) => item.contact.name === name)).toBe(false)
})

test('a linha leva ao chamado já aberto no setor, sem enviar mensagem', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, request, sector.id)
  const { id, phone } = unique()
  const name = `Vera ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name, phone, organization: 0, sector: sector.id }],
  )
  expect(
    (
      await request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
        data: {
          externalMessageId: `E2E-${id}`,
          phone,
          contactName: name,
          body: 'Já estou com um chamado aberto',
        },
      })
    ).ok(),
  ).toBeTruthy()

  await signIn(page, agent, userPassword)
  await page.goto(`/contatos?busca=${id}`)
  await page.getByRole('button', { name: `Novo chamado para ${name}` }).click()

  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  await expect(page.getByText('O contato já tem um chamado aberto no setor.')).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Novo chamado' })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Conversa', exact: true })).toContainText(
    'Já estou com um chamado aberto',
  )
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toHaveCount(0)
})

test('chamado que surge enquanto a mensagem é escrita não recebe a mensagem', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, request, sector.id)
  const { id, phone } = unique()
  const name = `Wagner ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name, phone, organization: 0, sector: sector.id }],
  )

  await signIn(page, agent, userPassword)
  await page.goto(`/contatos?busca=${id}`)
  await page.getByRole('button', { name: `Novo chamado para ${name}` }).click()
  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  await sheet.getByRole('textbox', { name: 'Mensagem' }).fill(`Mensagem ${id} que não deve sair`)

  expect(
    (
      await request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
        data: {
          externalMessageId: `E2E-${id}`,
          phone,
          contactName: name,
          body: 'Escrevi enquanto o atendente digitava',
        },
      })
    ).ok(),
  ).toBeTruthy()

  await sheet.getByRole('button', { name: 'Enviar' }).click()

  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  await expect(
    page.getByText('O contato já tem um chamado aberto no setor. A mensagem não foi enviada.'),
  ).toBeVisible()
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  await expect(conversation).toContainText('Escrevi enquanto o atendente digitava')
  await expect(conversation).not.toContainText(`Mensagem ${id} que não deve sair`)
})

test('Novo chamado na linha de Contatos com chamado de outra pessoa só avisa, sem abrir a janela', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent, supervisor } = await seedSector(baseURL!)
  await connectSector(baseURL!, request, sector.id)
  const { id, phone } = unique()
  const name = `Alice ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name, phone, organization: 0, sector: sector.id }],
  )
  await receiveMessage(request, sector.id, phone, name, 'Preciso de ajuda', id)
  await assignTicketTo(baseURL!, sector.id, supervisor, name)
  await page.route(`**/api/sectors/${sector.id}/contacts/*/open-ticket`, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 400))
    await route.continue()
  })

  await signIn(page, agent, userPassword)
  await page.goto(`/contatos?busca=${id}`)
  const before = page.url()
  const button = page.getByRole('button', { name: `Novo chamado para ${name}` })
  await button.click()
  await expect(button).toBeDisabled()
  await expect(button).toHaveAttribute('aria-busy', 'true')
  await expect(page.getByRole('dialog', { name: 'Novo chamado' })).toHaveCount(0)
  await expect(
    page.getByText(`O contato já tem um chamado aberto com ${personName(supervisor)}.`),
  ).toBeVisible()
  expect(page.url()).toBe(before)
  await expect(page.getByRole('dialog', { name: 'Novo chamado' })).toHaveCount(0)
})

test('Novo chamado na linha de Contatos com chamado próprio vai ao chamado sem abrir a janela', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, request, sector.id)
  const { id, phone } = unique()
  const name = `Beto ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name, phone, organization: 0, sector: sector.id }],
  )
  await receiveMessage(request, sector.id, phone, name, 'Preciso de ajuda', id)
  const ticketId = await assignTicketTo(baseURL!, sector.id, agent, name)
  await page.route(`**/api/sectors/${sector.id}/contacts/*/open-ticket`, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 400))
    await route.continue()
  })

  await signIn(page, agent, userPassword)
  await page.goto(`/contatos?busca=${id}`)
  const button = page.getByRole('button', { name: `Novo chamado para ${name}` })
  await button.click()
  await expect(button).toBeDisabled()
  await expect(button).toHaveAttribute('aria-busy', 'true')
  await expect(page.getByRole('dialog', { name: 'Novo chamado' })).toHaveCount(0)
  await expect(page).toHaveURL(new RegExp(`/chamados/${ticketId}$`))
  await expect(page.getByText('O contato já tem um chamado aberto no setor.')).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Novo chamado' })).toHaveCount(0)
})

test('administrador em Contatos: setor com chamado de outra pessoa mantém a janela com aviso e setor livre libera o Enviar', async ({
  page,
  request,
  baseURL,
}) => {
  const free = await seedSector(baseURL!)
  const occupied = await seedSector(baseURL!)
  const { id, phone } = unique()
  const name = `Bianca ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name, phone, organization: 0, sector: free.sector.id }],
  )
  await receiveMessage(request, occupied.sector.id, phone, name, 'Já estou com chamado', id)
  await assignTicketTo(baseURL!, occupied.sector.id, occupied.supervisor, name)

  await signIn(page, admin.email, admin.password)
  await page.goto(`/contatos?busca=${id}`)
  await page.getByRole('button', { name: `Novo chamado para ${name}` }).click()
  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  const sectorSelect = sheet.getByRole('combobox', { name: 'Setor' })
  await sectorSelect.click()
  await page.getByRole('option', { name: occupied.sector.name, exact: true }).click()
  await expect(sheet).toBeVisible()
  await expect(
    sheet.getByText(`O contato já tem um chamado aberto com ${personName(occupied.supervisor)}.`),
  ).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Enviar' })).toBeDisabled()
  expect(page.url()).toContain('/contatos')

  await sectorSelect.click()
  await page.getByRole('option', { name: free.sector.name, exact: true }).click()
  await expect(
    sheet.getByText(`O contato já tem um chamado aberto com ${personName(occupied.supervisor)}.`),
  ).toHaveCount(0)
  await expect(sheet.getByRole('button', { name: 'Enviar' })).toBeEnabled()
})

test('corrida no envio com chamado de outra pessoa mantém a janela com o aviso e não envia', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent, supervisor } = await seedSector(baseURL!)
  await connectSector(baseURL!, request, sector.id)
  const { id, phone } = unique()
  const name = `Cíntia ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name, phone, organization: 0, sector: sector.id }],
  )

  await signIn(page, agent, userPassword)
  await page.goto(`/contatos?busca=${id}`)
  await page.getByRole('button', { name: `Novo chamado para ${name}` }).click()
  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  await sheet.getByRole('textbox', { name: 'Mensagem' }).fill(`Mensagem ${id} que não deve sair`)
  await receiveMessage(request, sector.id, phone, name, 'Escrevi enquanto o atendente digitava', id)
  const ticketId = await assignTicketTo(baseURL!, sector.id, supervisor, name)

  await sheet.getByRole('button', { name: 'Enviar' }).click()
  await expect(sheet).toBeVisible()
  await expect(
    sheet.getByText(`O contato já tem um chamado aberto com ${personName(supervisor)}.`),
  ).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Enviar' })).toBeDisabled()
  expect(page.url()).toContain('/contatos')

  const adminSession = await loginApi(baseURL!, admin.email, admin.password)
  const messages = (await (await adminSession.get(`/api/tickets/${ticketId}/messages`)).json()) as {
    direction: string
  }[]
  expect(messages.filter((message) => message.direction === 'outbound')).toHaveLength(0)
  await adminSession.dispose()
})

test('Conversar no cartão do chat com chamado de outra pessoa só avisa, sem janela e sem mudar a URL', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent, supervisor } = await seedSector(baseURL!)
  await connectSector(baseURL!, request, sector.id)
  const { id, phone: sender } = unique()
  const targetPhone = `5519${id.slice(-9)}`
  const targetName = `Davi ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name: targetName, phone: targetPhone, organization: 0, sector: sector.id }],
  )
  await receiveMessage(
    request,
    sector.id,
    targetPhone,
    targetName,
    'Chamado do Davi',
    `${id}-target`,
  )
  await assignTicketTo(baseURL!, sector.id, supervisor, targetName)
  const senderName = `Clara ${id}`
  await receiveCard(
    request,
    sector.id,
    sender,
    senderName,
    [{ name: `Cartão ${id}`, phones: [targetPhone] }],
    id,
  )

  await signIn(page, agent, userPassword)
  await openQueued(page, senderName, sender)
  const targetCard = page.getByRole('group', { name: `Contato: ${targetName}`, exact: true })
  await expect(targetCard).toBeVisible()
  await page.route(`**/api/sectors/${sector.id}/contacts/*/open-ticket`, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 400))
    await route.continue()
  })
  const before = page.url()
  const conversar = targetCard.getByRole('button', { name: 'Conversar', exact: true })
  await conversar.click()
  await expect(conversar).toBeDisabled()
  await expect(conversar).toHaveAttribute('aria-busy', 'true')
  await expect(page.getByRole('dialog', { name: 'Novo chamado' })).toHaveCount(0)
  await expect(
    page.getByText(`O contato já tem um chamado aberto com ${personName(supervisor)}.`),
  ).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Novo chamado' })).toHaveCount(0)
  expect(page.url()).toBe(before)
})

test('Conversar no cartão do chat com chamado próprio vai ao chamado sem abrir a janela', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, request, sector.id)
  const { id, phone: sender } = unique()
  const targetPhone = `5519${id.slice(-9)}`
  const targetName = `Eva ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name: targetName, phone: targetPhone, organization: 0, sector: sector.id }],
  )
  await receiveMessage(
    request,
    sector.id,
    targetPhone,
    targetName,
    'Chamado da Eva',
    `${id}-target`,
  )
  const targetTicketId = await assignTicketTo(baseURL!, sector.id, agent, targetName)
  const senderName = `Clara ${id}`
  await receiveCard(
    request,
    sector.id,
    sender,
    senderName,
    [{ name: `Cartão ${id}`, phones: [targetPhone] }],
    id,
  )

  await signIn(page, agent, userPassword)
  await openQueued(page, senderName, sender)
  const targetCard = page.getByRole('group', { name: `Contato: ${targetName}`, exact: true })
  await expect(targetCard).toBeVisible()
  await targetCard.getByRole('button', { name: 'Conversar', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${targetTicketId}$`))
  await expect(page.getByText('O contato já tem um chamado aberto no setor.')).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Novo chamado' })).toHaveCount(0)
})

test('Conversar no cartão do chat com chamado na fila vai ao chamado sem abrir a janela', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, request, sector.id)
  const { id, phone: sender } = unique()
  const targetPhone = `5519${id.slice(-9)}`
  const targetName = `Fábio ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name: targetName, phone: targetPhone, organization: 0, sector: sector.id }],
  )
  await receiveMessage(
    request,
    sector.id,
    targetPhone,
    targetName,
    'Chamado do Fábio',
    `${id}-target`,
  )
  const session = await loginApi(baseURL!, agent)
  const targetTicketId = await ticketIdOfContact(session, sector.id, targetName)
  await session.dispose()
  const senderName = `Clara ${id}`
  await receiveCard(
    request,
    sector.id,
    sender,
    senderName,
    [{ name: `Cartão ${id}`, phones: [targetPhone] }],
    id,
  )

  await signIn(page, agent, userPassword)
  await openQueued(page, senderName, sender)
  const targetCard = page.getByRole('group', { name: `Contato: ${targetName}`, exact: true })
  await expect(targetCard).toBeVisible()
  await targetCard.getByRole('button', { name: 'Conversar', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${targetTicketId}$`))
  await expect(page.getByText('O contato já tem um chamado aberto no setor.')).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Novo chamado' })).toHaveCount(0)
})

test('Conversar no cartão do chat com vários números segue as mesmas regras de chamado aberto', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent, supervisor } = await seedSector(baseURL!)
  await connectSector(baseURL!, request, sector.id)
  const { id, phone: sender } = unique()
  const blockedPhone = `5519${id.slice(-9)}`
  const freePhone = `5518${id.slice(-9)}`
  const blockedName = `Gabi ${id}`
  const freeName = `Hugo ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [
      { name: blockedName, phone: blockedPhone, organization: 0, sector: sector.id },
      { name: freeName, phone: freePhone, organization: 0, sector: sector.id },
    ],
  )
  await receiveMessage(
    request,
    sector.id,
    blockedPhone,
    blockedName,
    'Chamado da Gabi',
    `${id}-blocked`,
  )
  await assignTicketTo(baseURL!, sector.id, supervisor, blockedName)
  const senderName = `Clara ${id}`
  await receiveCard(
    request,
    sector.id,
    sender,
    senderName,
    [{ name: `Cartão ${id}`, phones: [blockedPhone, freePhone] }],
    id,
  )

  await signIn(page, agent, userPassword)
  await openQueued(page, senderName, sender)
  const cardEl = page.getByTestId('contact-card')
  await expect(cardEl).toBeVisible()
  await page.route(`**/api/sectors/${sector.id}/contacts/*/open-ticket`, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 400))
    await route.continue()
  })
  const before = page.url()

  await cardEl.getByRole('button', { name: 'Conversar', exact: true }).click()
  const list = page.getByRole('list', { name: 'Conversar' })
  await expect(list).toBeVisible()
  const blockedItem = list.getByRole('button', {
    name: `Conversar com ${phoneLabel(blockedPhone)}`,
  })
  await blockedItem.click()
  await expect(blockedItem).toBeDisabled()
  await expect(blockedItem).toHaveAttribute('aria-busy', 'true')
  await expect(page.getByRole('dialog', { name: 'Novo chamado' })).toHaveCount(0)
  await expect(
    page.getByText(`O contato já tem um chamado aberto com ${personName(supervisor)}.`),
  ).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Novo chamado' })).toHaveCount(0)
  expect(page.url()).toBe(before)

  await cardEl.getByRole('button', { name: 'Conversar', exact: true }).click()
  await expect(list).toBeVisible()
  await list.getByRole('button', { name: `Conversar com ${phoneLabel(freePhone)}` }).click()
  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  await expect(sheet).toBeVisible()
  await expect(sheet).toContainText(freeName)
})
