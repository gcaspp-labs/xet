import {
  expect,
  request as apiRequest,
  test,
  type APIRequestContext,
  type Page,
} from '@playwright/test'
import {
  adminApi,
  json,
  ok,
  openQueued,
  seedContact,
  seedDirectory,
  seedSector,
  signIn,
  unique,
  userPassword,
} from './fixtures'

async function connectSector(baseURL: string, sectorId: number) {
  const api = await adminApi(baseURL)
  ok(await api.post(`/api/sectors/${sectorId}/connection`))
  await api.dispose()
}

async function agentApi(baseURL: string, agent: string) {
  const api = await apiRequest.newContext({ baseURL })
  ok(await api.post('/api/auth/login', { data: { email: agent, password: userPassword } }))
  return api
}

async function phone(request: APIRequestContext, sectorId: number, action: string, data?: object) {
  ok(
    await request.post(`/api/test/messaging/sectors/${sectorId}/${action}`, {
      data,
    }),
  )
}

async function assignTicket(baseURL: string, sectorId: number, agent: string, contact: string) {
  const api = await agentApi(baseURL, agent)
  const tickets = await json<{ id: number; contact: { name: string } }[]>(
    await api.get(`/api/sectors/${sectorId}/tickets`),
  )
  const ticket = tickets.find((item) => item.contact.name === contact)!
  ok(await api.post(`/api/tickets/${ticket.id}/assign`))
  await api.dispose()
  return ticket.id
}

async function sendCard(
  baseURL: string,
  agent: string,
  ticketId: number,
  contactId: number,
  requestId = crypto.randomUUID(),
) {
  const api = await agentApi(baseURL, agent)
  const response = await api.post(`/api/tickets/${ticketId}/messages/contact`, {
    data: { contactId, clientRequestId: requestId },
  })
  if (!response.ok()) {
    throw new Error(`envio do cartão: ${response.status()} ${await response.text()}`)
  }
  const message = (await response.json()) as { id: number; status: string }
  await api.dispose()
  return message
}

const conversation = (page: Page) => page.getByRole('region', { name: 'Conversa', exact: true })

type CardPhone = { phone: string; whatsAppId: string | null }
type ContactCard = { name: string; organization: string | null; phones: CardPhone[] }

const joaoCard = (overrides: Partial<ContactCard> = {}): ContactCard => ({
  name: 'João Silva',
  organization: 'Prefeitura de Itu',
  phones: [{ phone: '5511988881234', whatsAppId: '5511988881234' }],
  ...overrides,
})

const cardBubble = (page: Page, direction: 'Mensagem recebida' | 'Mensagem enviada') =>
  conversation(page)
    .getByRole('listitem', { name: direction })
    .filter({ has: page.getByRole('group', { name: /^Contato:/ }) })

const card = (page: Page, name: string) =>
  page.getByRole('group', { name: new RegExp(`^Contato: ${name},`) })

test('contato recebido aparece como cartão, com vários no mesmo balão e a prévia "👤 Nome"', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { id, phone: sender } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${id}-texto`,
    phone: sender,
    contactName: 'Clara Cliente',
    body: 'Segue o contato do setor.',
  })
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${id}-cartoes`,
    phone: sender,
    contactName: 'Clara Cliente',
    type: 'contact',
    contactCards: [
      {
        name: 'Ana Beatriz Nunes',
        organization: 'Departamento de Compras — Campinas',
        phones: [
          { phone: '5519997774321', whatsAppId: '5519997774321' },
          { phone: '551933334444', whatsAppId: null },
        ],
      },
      {
        name: 'Carlos Eduardo Lima',
        organization: 'Secretaria de Administração — Hortolândia',
        phones: [{ phone: '5519996662211', whatsAppId: '5519996662211' }],
      },
      {
        name: 'Fernanda Souza',
        organization: null,
        phones: [{ phone: '5519985553344', whatsAppId: null }],
      },
    ],
  })

  await signIn(page, agent, userPassword)

  const queue = page.getByRole('region', { name: 'Fila, pendentes, assuntos e histórico' })
  await expect(queue).toContainText('👤 Ana Beatriz Nunes')

  await openQueued(page, 'Clara Cliente', sender)
  const received = cardBubble(page, 'Mensagem recebida')
  await expect(received).toHaveCount(1)
  await expect(received).not.toContainText('Tipo de mensagem não suportado')
  await expect(received.getByRole('group', { name: /^Contato:/ })).toHaveCount(3)
  await expect(card(page, 'Ana Beatriz Nunes')).toContainText('Departamento de Compras — Campinas')
  await expect(card(page, 'Ana Beatriz Nunes')).toContainText('+55 (19) 99777-4321')
  await expect(card(page, 'Ana Beatriz Nunes')).toContainText('+55 (19) 3333-4444')
  await expect(card(page, 'Carlos Eduardo Lima')).toContainText(
    'Secretaria de Administração — Hortolândia',
  )
  await expect(card(page, 'Fernanda Souza')).toContainText('+55 (19) 98555-3344')
  await expect(card(page, 'Fernanda Souza')).not.toContainText('—')

  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()
  const mine = page
    .getByRole('navigation', { name: 'Meus chamados' })
    .getByRole('link', { name: /Clara Cliente/ })
  await expect(mine).toContainText('👤 Ana Beatriz Nunes')
})

test('cartão recebido copia o telefone pelo teclado e tem nome acessível', async ({
  page,
  context,
  request,
  baseURL,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { id, phone: sender } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${id}`,
    phone: sender,
    contactName: 'Clara Cliente',
    type: 'contact',
    contactCards: [
      joaoCard({
        phones: [
          { phone: '5511988881234', whatsAppId: '5511988881234' },
          { phone: '551133334444', whatsAppId: null },
        ],
      }),
    ],
  })

  await signIn(page, agent, userPassword)
  await openQueued(page, 'Clara Cliente', sender)

  const joao = page.getByRole('group', {
    name: 'Contato: João Silva, +55 (11) 98888-1234, +55 (11) 3333-4444',
  })
  await expect(joao).toContainText('Prefeitura de Itu')

  const copy = joao.getByRole('button', { name: 'Copiar telefone +55 (11) 98888-1234' })
  await copy.focus()
  await expect(copy).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Telefone copiado')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('44011988881234')

  await joao.getByRole('button', { name: 'Copiar telefone +55 (11) 3333-4444' }).click()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('4401133334444')
})

test('cartão enviado mostra a situação de entrega, falha com o número desconectado e reenvia sem duplicar', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const { id, phone: sender } = unique()
  const contactName = `Rita ${id}`
  await seedContact(baseURL!, sector.id, contactName, sender)
  const aline = await seedContact(baseURL!, sector.id, `Aline ${id}`, `551199${id.slice(-6)}`)
  const bruno = await seedContact(baseURL!, sector.id, `Bruno ${id}`, `551188${id.slice(-6)}`)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${id}`,
    phone: sender,
    contactName,
    body: 'Bom dia',
  })
  const ticketId = await assignTicket(baseURL!, sector.id, agent, contactName)

  const alineRequest = crypto.randomUUID()
  await sendCard(baseURL!, agent, ticketId, aline.id, alineRequest)
  await signIn(page, agent, userPassword)
  await page.goto(`/chamados/${ticketId}`)
  const alineCard = card(page, `Aline ${id}`)
  await expect(alineCard).toBeVisible()
  await expect(alineCard).toContainText(aline.organizationName)
  await expect(alineCard).toContainText('— Itu')
  const alineBubble = cardBubble(page, 'Mensagem enviada').filter({ has: alineCard })
  await expect(alineBubble).toContainText('Enviada')
  const messages = (await (await page.request.get(`/api/tickets/${ticketId}/messages`)).json()) as {
    direction: string
    body: string | null
    contactCards: ContactCard[] | null
  }[]
  const sent = messages.filter((message) => message.direction === 'outbound')
  expect(sent.map((message) => message.body)).toEqual([null])
  expect(sent[0].contactCards).toEqual([
    {
      name: `Aline ${id}`,
      organization: `${aline.organizationName} — Itu`,
      phones: [{ phone: `551199${id.slice(-6)}`, whatsAppId: null }],
    },
  ])

  await phone(request, sector.id, 'status', {
    status: 'read',
    externalMessageIds: [`fake-msg-${alineRequest}`],
  })
  await expect(alineBubble).toContainText('Lida')

  await phone(request, sector.id, 'drop')
  const failed = await sendCard(baseURL!, agent, ticketId, bruno.id)
  expect(failed.status).toBe('failed')
  const brunoBubble = cardBubble(page, 'Mensagem enviada').filter({
    has: card(page, `Bruno ${id}`),
  })
  await expect(brunoBubble).toContainText('Falhou')
  await expect(brunoBubble.getByRole('button', { name: 'Reenviar' })).toHaveAccessibleName(
    'Reenviar. Número do setor desconectado.',
  )

  await connectSector(baseURL!, sector.id)
  await brunoBubble.getByRole('button', { name: 'Reenviar' }).click()
  await expect(brunoBubble).toContainText('Enviada')
  await expect(brunoBubble).not.toContainText('Falhou')
  await expect(page.getByRole('group', { name: new RegExp(`^Contato: Bruno ${id},`) })).toHaveCount(
    1,
  )
  await expect(page.getByRole('listitem', { name: 'Mensagem enviada' })).toHaveCount(2)
})

test('o detalhe de Atendimentos mostra o cartão, só para leitura', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const { id, phone: sender } = unique()
  const rita = await seedContact(baseURL!, sector.id, `Rita ${id}`, sender)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${id}`,
    phone: sender,
    contactName: `Rita ${id}`,
    type: 'contact',
    contactCards: [joaoCard()],
  })
  const ticketId = await assignTicket(baseURL!, sector.id, agent, `Rita ${id}`)
  const adminContext = await adminApi(baseURL!)
  const module = await json<{ id: number }>(
    await adminContext.post(`/api/sectors/${sector.id}/modules`, { data: { name: 'Sistema' } }),
  )
  await adminContext.dispose()
  const api = await agentApi(baseURL!, agent)
  ok(
    await api.post(`/api/tickets/${ticketId}/close`, {
      data: {
        subject: 'Contracheque',
        resolution: 'Orientei o contato.',
        moduleIds: [module.id],
        organizationId: rita.organizationId,
      },
    }),
  )
  await api.dispose()

  await signIn(page, agent, userPassword)
  await page.goto(`/atendimentos/${ticketId}`)
  await expect(card(page, 'João Silva')).toBeVisible()
  await expect(card(page, 'João Silva')).toContainText('+55 (11) 98888-1234')
  await expect(page.getByRole('status', { name: 'Só leitura' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Reenviar' })).toHaveCount(0)
})

test('integrante do setor que não é o responsável vê o cartão sem as ações de envio', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent, supervisor } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { id, phone: sender } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${id}`,
    phone: sender,
    contactName: 'Clara Cliente',
    type: 'contact',
    contactCards: [joaoCard()],
  })
  const ticketId = await assignTicket(baseURL!, sector.id, agent, 'Clara Cliente')

  await signIn(page, supervisor, userPassword)
  await page.goto(`/chamados/${ticketId}`)
  await expect(card(page, 'João Silva')).toBeVisible()
  await expect(page.getByText(/Chamado com agent \d+\. Peça a transferência/)).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Reenviar' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Ações da mensagem' })).toHaveCount(0)
})

test('contato recebido antes da mudança continua com o aviso de não suportado', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { id, phone: sender } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${id}`,
    phone: sender,
    contactName: 'Clara Cliente',
    type: 'contact',
    contactCards: [
      { name: '   ', organization: 'Prefeitura de Itu', phones: [{ phone: '5511988881234' }] },
    ],
  })

  await signIn(page, agent, userPassword)
  await openQueued(page, 'Clara Cliente', sender)
  const received = conversation(page).getByRole('listitem', { name: 'Mensagem recebida' })
  await expect(received).toHaveCount(1)
  await expect(received).toContainText('Tipo de mensagem não suportado')
  await expect(page.getByRole('group', { name: /^Contato:/ })).toHaveCount(0)
})

function phoneLabel(digits: string) {
  return `+55 (${digits.slice(2, 4)}) ${digits.slice(4, 9)}-${digits.slice(9)}`
}

async function receivedCardWith(
  request: APIRequestContext,
  sectorId: number,
  sender: string,
  senderName: string,
  card: ContactCard,
) {
  const { id } = unique()
  await phone(request, sectorId, 'receive', {
    externalMessageId: `E2E-${id}-${card.phones[0]?.phone}`,
    phone: sender,
    contactName: senderName,
    type: 'contact',
    contactCards: [card],
  })
}

test('cartão recebido com número não salvo salva o contato e deixa de oferecer Salvar contato', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { id, phone: sender } = unique()
  const cardPhone = `5519${id.slice(-9)}`
  const name = `João ${id}`
  await seedDirectory(baseURL!, [{ name: `Prefeitura ${id}` }], [])
  await receivedCardWith(request, sector.id, sender, `Clara ${id}`, {
    name,
    organization: `Prefeitura ${id}`,
    phones: [{ phone: cardPhone, whatsAppId: cardPhone }],
  })

  await signIn(page, agent, userPassword)
  await openQueued(page, `Clara ${id}`, sender)
  const joao = card(page, name)
  const save = joao.getByRole('button', { name: `Salvar contato ${phoneLabel(cardPhone)}` })
  await expect(save).toBeVisible()
  await save.focus()
  await expect(save).toBeFocused()
  await page.keyboard.press('Enter')

  const sheet = page.getByRole('dialog', { name: 'Novo contato' })
  await expect(sheet).toBeVisible()
  await expect(sheet.getByLabel('Nome')).toHaveValue(name)
  await expect(sheet.getByLabel('Telefone (WhatsApp)')).toHaveValue(cardPhone)
  await expect(sheet.getByLabel('Órgão')).toHaveValue(`Prefeitura ${id} — Itu`)
  await sheet.getByRole('button', { name: 'Cadastrar contato' }).click()
  await expect(page.getByText('Contato salvo')).toBeVisible()

  await expect(joao.getByRole('button', { name: /^Salvar contato / })).toHaveCount(0)
  await expect(
    joao.getByRole('button', { name: `Novo chamado para ${phoneLabel(cardPhone)}` }),
  ).toBeVisible()
  const saved = await json<{
    items: { name: string; phone: string | null; registered: boolean }[]
  }>(await page.request.get(`/api/contacts?q=${cardPhone}`))
  expect(saved.items.find((contact) => contact.phone === cardPhone)).toMatchObject({
    name,
    registered: true,
  })
})

test('número não salvo no cartão abre o cadastro em Novo chamado e segue para o envio', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { id, phone: sender } = unique()
  const cardPhone = `5519${id.slice(-9)}`
  const name = `João ${id}`
  await seedDirectory(baseURL!, [{ name: `Prefeitura ${id}` }], [])
  await receivedCardWith(request, sector.id, sender, `Clara ${id}`, {
    name,
    organization: `Prefeitura ${id}`,
    phones: [{ phone: cardPhone, whatsAppId: cardPhone }],
  })

  await signIn(page, agent, userPassword)
  await openQueued(page, `Clara ${id}`, sender)
  const joao = card(page, name)
  const novo = joao.getByRole('button', { name: `Novo chamado para ${phoneLabel(cardPhone)}` })
  await expect(novo).toBeVisible()

  await novo.click()
  let register = page.getByRole('dialog', { name: 'Novo contato' })
  await expect(register).toBeVisible()
  await expect(register.getByLabel('Nome')).toHaveValue(name)
  await expect(register.getByLabel('Telefone (WhatsApp)')).toHaveValue(cardPhone)
  await register.getByRole('button', { name: 'Cancelar' }).click()
  await expect(register).toBeHidden()
  await expect(page.getByRole('dialog', { name: 'Novo chamado' })).toHaveCount(0)
  const before = await json<{ items: unknown[] }>(
    await page.request.get(`/api/contacts?q=${cardPhone}`),
  )
  expect(before.items).toHaveLength(0)

  await novo.click()
  register = page.getByRole('dialog', { name: 'Novo contato' })
  await expect(register).toBeVisible()
  await register.getByRole('button', { name: 'Cadastrar contato' }).click()
  await expect(page.getByText('Contato salvo')).toBeVisible()

  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  await expect(sheet).toBeVisible()
  await expect(sheet.getByRole('combobox', { name: 'Setor' })).toHaveCount(0)
  await expect(sheet).toContainText(name)
  await sheet.getByRole('textbox', { name: 'Mensagem' }).fill('Bom dia, falei com a prefeitura.')
  await sheet.getByRole('button', { name: 'Enviar' }).click()

  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  await expect(page.getByText('Chamado iniciado')).toBeVisible()
  await expect(page.getByRole('heading', { name })).toBeVisible()
  const detail = await page.request.get(`/api/tickets/${page.url().split('/').pop()}`)
  const ticket = (await detail.json()) as { sector: { id: number } }
  expect(ticket.sector.id).toBe(sector.id)
})

test('número já salvo no cartão mostra só Novo chamado e abre a janela com o contato e o setor atuais', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { id, phone: sender } = unique()
  const cardPhone = `5519${id.slice(-9)}`
  const name = `João ${id}`
  const saved = await seedContact(baseURL!, sector.id, name, cardPhone)
  await receivedCardWith(request, sector.id, sender, `Clara ${id}`, {
    name,
    organization: saved.organizationName,
    phones: [{ phone: cardPhone, whatsAppId: cardPhone }],
  })

  await signIn(page, agent, userPassword)
  await openQueued(page, `Clara ${id}`, sender)
  const joao = card(page, name)
  await expect(joao.getByRole('button', { name: /^Salvar contato / })).toHaveCount(0)
  await joao.getByRole('button', { name: `Novo chamado para ${phoneLabel(cardPhone)}` }).click()

  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  await expect(sheet).toBeVisible()
  await expect(sheet.getByRole('combobox', { name: 'Setor' })).toHaveCount(0)
  await expect(sheet).toContainText(name)
  await sheet.getByRole('textbox', { name: 'Mensagem' }).fill('Bom dia, seu chamado foi aberto.')
  await sheet.getByRole('button', { name: 'Enviar' }).click()

  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  await expect(page.getByText('Chamado iniciado')).toBeVisible()
  await expect(page.getByRole('heading', { name })).toBeVisible()
  const detail = await page.request.get(`/api/tickets/${page.url().split('/').pop()}`)
  const ticket = (await detail.json()) as { sector: { id: number } }
  expect(ticket.sector.id).toBe(sector.id)
})

test('contato existente mas não cadastrado com o telefone do cartão abre o cadastro sobre ele, sem conflito', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { id, phone: sender } = unique()
  const cardPhone = `5519${id.slice(-9)}`
  const name = `João ${id}`
  await seedDirectory(baseURL!, [{ name: `Prefeitura ${id}` }], [])
  // Mensagem do próprio número cria o contato não cadastrado que o cartão vai encontrar.
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${id}-existente`,
    phone: cardPhone,
    contactName: `Fulano ${id}`,
    body: 'Bom dia',
  })
  const admin = await adminApi(baseURL!)
  const existing = await json<{
    items: { name: string; phone: string | null; registered: boolean }[]
  }>(await admin.get(`/api/contacts?q=${cardPhone}`))
  await admin.dispose()
  const saved = existing.items.find((contact) => contact.phone === cardPhone)
  expect(saved).toMatchObject({ name: `Fulano ${id}`, registered: false })

  await receivedCardWith(request, sector.id, sender, `Clara ${id}`, {
    name,
    organization: `Prefeitura ${id} — Itu`,
    phones: [{ phone: cardPhone, whatsAppId: cardPhone }],
  })

  await signIn(page, agent, userPassword)
  await openQueued(page, `Clara ${id}`, sender)
  const joao = card(page, name)
  const save = joao.getByRole('button', { name: `Salvar contato ${phoneLabel(cardPhone)}` })
  await expect(save).toBeVisible()
  await save.click()

  const sheet = page.getByRole('dialog', { name: 'Editar contato' })
  await expect(sheet).toBeVisible()
  await expect(sheet.getByLabel('Nome')).toHaveValue(name)
  await expect(sheet.getByLabel('Telefone (WhatsApp)')).toHaveValue(cardPhone)
  await expect(sheet.getByLabel('Órgão')).toHaveValue(`Prefeitura ${id} — Itu`)
  await sheet.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.getByText('Contato salvo')).toBeVisible()

  await expect(joao.getByRole('button', { name: /^Salvar contato / })).toHaveCount(0)
  const updated = await json<{
    items: { name: string; phone: string | null; registered: boolean }[]
  }>(await page.request.get(`/api/contacts?q=${cardPhone}`))
  expect(updated.items.find((contact) => contact.phone === cardPhone)).toMatchObject({
    name,
    registered: true,
  })
})

test('usuário sem acesso ao setor vê o cartão sem Novo chamado', async ({
  page,
  request,
  baseURL,
}) => {
  const origin = await seedSector(baseURL!)
  const other = await seedSector(baseURL!)
  await connectSector(baseURL!, origin.sector.id)
  await phone(request, origin.sector.id, 'pair')
  const { id, phone: sender } = unique()
  const cardPhone = `5519${id.slice(-9)}`
  const name = `João ${id}`
  await receivedCardWith(request, origin.sector.id, sender, `Clara ${id}`, {
    name,
    organization: null,
    phones: [{ phone: cardPhone, whatsAppId: cardPhone }],
  })

  await signIn(page, origin.agent, userPassword)
  await openQueued(page, `Clara ${id}`, sender)
  const me = (await (await page.request.get('/api/auth/me')).json()) as { sectorId: number }
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ json: { ...me, sectorId: other.sector.id } }),
  )
  await page.reload()

  const joao = card(page, name)
  await expect(
    joao.getByRole('button', { name: `Salvar contato ${phoneLabel(cardPhone)}` }),
  ).toBeVisible()
  await expect(joao.getByRole('button', { name: /^Novo chamado para / })).toHaveCount(0)
})
