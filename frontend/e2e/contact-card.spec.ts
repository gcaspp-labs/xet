import { expect, request as apiRequest, type APIRequestContext, type Page } from '@playwright/test'
import {
  adminApi,
  json,
  ok,
  openQueued,
  seedContact,
  seedDirectory,
  seedSector,
  signIn,
  test,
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
  page.getByRole('group', { name: `Contato: ${name}`, exact: true })

test('contato recebido aparece como cartão só com o nome, com vários no mesmo balão e a prévia "👤 Nome"', async ({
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

  const queue = page.getByRole('region', { name: 'Fila, pendentes, em atendimento e histórico' })
  await expect(queue).toContainText('👤 Ana Beatriz Nunes')

  await openQueued(page, 'Clara Cliente', sender)
  const received = cardBubble(page, 'Mensagem recebida')
  await expect(received).toHaveCount(1)
  await expect(received).not.toContainText('Tipo de mensagem não suportado')
  await expect(received.getByRole('group', { name: /^Contato:/ })).toHaveCount(3)
  const ana = card(page, 'Ana Beatriz Nunes')
  await expect(ana).toContainText('Ana Beatriz Nunes')
  await expect(ana).not.toContainText('Departamento de Compras')
  await expect(ana).not.toContainText('+55 (19)')
  await expect(ana.getByTestId('contact-avatar')).toHaveAttribute('data-kind', 'initials')
  await expect(ana.getByTestId('contact-avatar')).toContainText('AB')
  const carlos = card(page, 'Carlos Eduardo Lima')
  await expect(carlos).not.toContainText('Secretaria de Administração')
  await expect(carlos).not.toContainText('+55 (19)')
  const fernanda = card(page, 'Fernanda Souza')
  await expect(fernanda).not.toContainText('+55 (19)')
  await expect(fernanda).not.toContainText('—')

  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()
  const mine = page
    .getByRole('navigation', { name: 'Meus chamados' })
    .getByRole('link', { name: /Clara Cliente/ })
  await expect(mine).toContainText('👤 Ana Beatriz Nunes')
})

test('cartão com nome que é só telefone mostra o ícone de pessoa, e copiar com um número copia direto', async ({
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
  const cardPhone = `55119${id.slice(-8)}`
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${id}`,
    phone: sender,
    contactName: 'Clara Cliente',
    type: 'contact',
    contactCards: [
      {
        name: cardPhone,
        organization: null,
        phones: [{ phone: cardPhone, whatsAppId: cardPhone }],
      },
    ],
  })

  await signIn(page, agent, userPassword)
  await openQueued(page, 'Clara Cliente', sender)
  const cardEl = card(page, cardPhone)
  await expect(cardEl).toBeVisible()
  await expect(cardEl.getByTestId('contact-avatar')).toHaveAttribute('data-kind', 'icon')

  const copy = cardEl.getByRole('button', { name: 'Copiar número' })
  await expect(copy).toHaveAttribute('title', 'Copiar número')
  await copy.hover()
  await expect(
    page.locator('[data-slot="tooltip-content"]', { hasText: 'Copiar número' }),
  ).toBeVisible()
  await copy.focus()
  await expect(copy).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Telefone copiado')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`440${cardPhone.slice(2)}`)
})

test('cartão com vários números copia pela lista, pelo teclado, com nome acessível', async ({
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

  const joao = card(page, 'João Silva')
  await expect(joao).toHaveCount(1)
  await expect(joao).not.toContainText('Prefeitura de Itu')
  await expect(joao).not.toContainText('+55 (11) 98888-1234')

  const copy = joao.getByRole('button', { name: 'Copiar número' })
  await copy.focus()
  await expect(copy).toBeFocused()
  await page.keyboard.press('Enter')
  const list = page.getByRole('list', { name: 'Copiar número' })
  await expect(list).toBeVisible()
  const first = list.getByRole('button', { name: 'Copiar +55 (11) 98888-1234' })
  await first.focus()
  await expect(first).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Telefone copiado')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('44011988881234')

  await copy.click()
  await page.getByRole('button', { name: 'Copiar +55 (11) 3333-4444' }).click()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('4401133334444')
})

test('cartão enviado mostra só o nome, sem telefone nem órgão, e a situação de entrega, falha com o número desconectado e reenvia sem duplicar', async ({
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
  await expect(alineCard).toContainText(`Aline ${id}`)
  await expect(alineCard).not.toContainText(aline.organizationName)
  await expect(alineCard).not.toContainText('— Itu')
  await expect(alineCard).not.toContainText('+55 (11)')
  await expect(alineCard.getByRole('button', { name: 'Conversar' })).toBeVisible()
  await expect(alineCard.getByRole('button', { name: 'Salvar contato' })).toHaveCount(0)
  await expect(alineCard.getByRole('button', { name: 'Copiar número' })).toBeVisible()
  const alineBubble = cardBubble(page, 'Mensagem enviada').filter({ has: alineCard })
  await expect(alineBubble.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
  )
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
  await expect(alineBubble.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Lida',
  )

  await phone(request, sector.id, 'drop')
  const failed = await sendCard(baseURL!, agent, ticketId, bruno.id)
  expect(failed.status).toBe('failed')
  const brunoBubble = cardBubble(page, 'Mensagem enviada').filter({
    has: card(page, `Bruno ${id}`),
  })
  await expect(brunoBubble.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Falhou',
  )
  await expect(brunoBubble.getByRole('button', { name: 'Reenviar' })).toHaveAccessibleName(
    'Reenviar. Número do setor desconectado.',
  )

  await connectSector(baseURL!, sector.id)
  await brunoBubble.getByRole('button', { name: 'Reenviar' }).click()
  await expect(brunoBubble.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
  )
  await expect(brunoBubble.locator('[data-slot="message-status"]')).not.toHaveAttribute(
    'aria-label',
    'Falhou',
  )
  await expect(card(page, `Bruno ${id}`)).toHaveCount(1)
  await expect(page.getByRole('listitem', { name: 'Mensagem enviada' })).toHaveCount(2)
})

test('o detalhe de Atendimentos mostra o cartão só com o nome, com o rodapé sem ação', async ({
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
  const joao = card(page, 'João Silva')
  await expect(joao).toBeVisible()
  await expect(joao).not.toContainText('+55 (11) 98888-1234')
  await expect(joao).not.toContainText('Prefeitura de Itu')
  await expect(joao.getByText('Conversar', { exact: true })).toBeVisible()
  await expect(joao.getByText('Salvar contato', { exact: true })).toBeVisible()
  await expect(joao.getByRole('button', { name: 'Conversar' })).toHaveCount(0)
  await expect(joao.getByRole('button', { name: 'Salvar contato' })).toHaveCount(0)
  await expect(joao.getByRole('button', { name: 'Copiar número' })).toBeVisible()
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

test('cartão recebido com número não salvo salva o contato, passa a mostrar o nome do cadastro e deixa de oferecer Salvar contato', async ({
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
  const savedName = `João Salvo ${id}`
  await seedDirectory(baseURL!, [{ name: `Prefeitura ${id}` }], [])
  await receivedCardWith(request, sector.id, sender, `Clara ${id}`, {
    name,
    organization: `Prefeitura ${id}`,
    phones: [{ phone: cardPhone, whatsAppId: cardPhone }],
  })

  await signIn(page, agent, userPassword)
  await openQueued(page, `Clara ${id}`, sender)
  const joao = card(page, name)
  const save = joao.getByRole('button', { name: 'Salvar contato', exact: true })
  await expect(save).toBeVisible()
  await save.focus()
  await expect(save).toBeFocused()
  await page.keyboard.press('Enter')

  const sheet = page.getByRole('dialog', { name: 'Novo contato' })
  await expect(sheet).toBeVisible()
  await expect(sheet.getByLabel('Nome')).toHaveValue(name)
  await expect(sheet.getByLabel('Telefone (WhatsApp)')).toHaveValue(cardPhone)
  await expect(sheet.getByLabel('Órgão')).toHaveValue(`Prefeitura ${id} — Itu`)
  await sheet.getByLabel('Nome').fill(savedName)
  await sheet.getByRole('button', { name: 'Cadastrar contato' }).click()
  await expect(page.getByText('Contato salvo')).toBeVisible()

  const savedCard = card(page, savedName)
  await expect(savedCard).toBeVisible()
  await expect(savedCard).toContainText(savedName)
  await expect(savedCard.getByRole('button', { name: 'Salvar contato' })).toHaveCount(0)
  await expect(savedCard.getByRole('button', { name: 'Conversar' })).toBeVisible()
  const saved = await json<{
    items: { name: string; phone: string | null; registered: boolean }[]
  }>(await page.request.get(`/api/contacts?q=${cardPhone}`))
  expect(saved.items.find((contact) => contact.phone === cardPhone)).toMatchObject({
    name: savedName,
    registered: true,
  })
})

test('Conversar com número não salvo no cartão abre o cadastro e segue para o envio; cancelar não abre nada', async ({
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
  const conversar = joao.getByRole('button', { name: 'Conversar', exact: true })
  await expect(conversar).toBeVisible()

  await conversar.click()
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

  await conversar.click()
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

test('número já salvo no cartão mostra o nome do cadastro e só Conversar, e abre a janela com o contato e o setor atuais', async ({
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
    name: `Nome do Cartão ${id}`,
    organization: saved.organizationName,
    phones: [{ phone: cardPhone, whatsAppId: cardPhone }],
  })

  await signIn(page, agent, userPassword)
  await openQueued(page, `Clara ${id}`, sender)
  const joao = card(page, name)
  await expect(joao).toBeVisible()
  await expect(joao).not.toContainText(`Nome do Cartão ${id}`)
  await expect(joao.getByRole('button', { name: 'Salvar contato' })).toHaveCount(0)
  await joao.getByRole('button', { name: 'Conversar', exact: true }).click()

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
  await expect(joao).toBeVisible()
  await expect(joao).not.toContainText(`Fulano ${id}`)
  const save = joao.getByRole('button', { name: 'Salvar contato', exact: true })
  await expect(save).toBeVisible()
  await save.click()

  const sheet = page.getByRole('dialog', { name: 'Editar contato' })
  await expect(sheet).toBeVisible()
  await expect(sheet.getByLabel('Nome')).toHaveValue(name)
  await expect(sheet.getByLabel('Telefone (WhatsApp)')).toHaveValue(cardPhone)
  await expect(sheet.getByLabel('Órgão')).toHaveValue(`Prefeitura ${id} — Itu`)
  await sheet.getByRole('button', { name: 'Salvar', exact: true }).click()
  await expect(page.getByText('Contato salvo')).toBeVisible()

  await expect(joao.getByRole('button', { name: 'Salvar contato' })).toHaveCount(0)
  const updated = await json<{
    items: { name: string; phone: string | null; registered: boolean }[]
  }>(await page.request.get(`/api/contacts?q=${cardPhone}`))
  expect(updated.items.find((contact) => contact.phone === cardPhone)).toMatchObject({
    name,
    registered: true,
  })
})

test('usuário sem acesso ao setor vê o cartão sem Conversar', async ({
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
  await expect(joao.getByRole('button', { name: 'Salvar contato', exact: true })).toBeVisible()
  await expect(joao.getByRole('button', { name: 'Conversar' })).toHaveCount(0)
})

test('sem permissão de abrir chamado e já salvo, o cartão fica sem rodapé', async ({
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
  await seedContact(baseURL!, origin.sector.id, name, cardPhone)
  await receivedCardWith(request, origin.sector.id, sender, `Clara ${id}`, {
    name: `Nome do Cartão ${id}`,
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
  await expect(joao).toBeVisible()
  await expect(joao.getByText('Conversar', { exact: true })).toHaveCount(0)
  await expect(joao.getByText('Salvar contato', { exact: true })).toHaveCount(0)
  await expect(joao.getByRole('button', { name: /Conversar|Salvar contato/ })).toHaveCount(0)
})

test('cartão com vários números: um cartão só, listas de copiar, Conversar e Salvar, e Salvar some quando todos estão salvos', async ({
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
  const savedPhone = `5519${id.slice(-9)}`
  const otherPhone = `5518${id.slice(-9)}`
  const savedName = `Nome Salvo ${id}`
  const cardName = `Nome do Cartão ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name: savedName, phone: savedPhone, organization: 0, sector: sector.id }],
  )
  await receivedCardWith(request, sector.id, sender, `Clara ${id}`, {
    name: cardName,
    organization: `Prefeitura ${id}`,
    phones: [
      { phone: savedPhone, whatsAppId: savedPhone },
      { phone: otherPhone, whatsAppId: otherPhone },
    ],
  })

  await signIn(page, agent, userPassword)
  await openQueued(page, `Clara ${id}`, sender)
  const cardEl = card(page, savedName)
  await expect(cardEl).toBeVisible()
  await expect(conversation(page).getByTestId('contact-card')).toHaveCount(1)
  await expect(cardEl).not.toContainText(savedPhone)
  await expect(cardEl).not.toContainText(phoneLabel(savedPhone))

  await cardEl.getByRole('button', { name: 'Copiar número' }).click()
  const copyList = page.getByRole('list', { name: 'Copiar número' })
  await expect(copyList).toBeVisible()
  await copyList.getByRole('button', { name: `Copiar ${phoneLabel(savedPhone)}` }).click()
  await expect(page.getByText('Telefone copiado')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    `440${savedPhone.slice(2)}`,
  )

  await cardEl.getByRole('button', { name: 'Conversar', exact: true }).click()
  const conversarList = page.getByRole('list', { name: 'Conversar' })
  await expect(conversarList).toBeVisible()
  await expect(
    conversarList.getByRole('button', { name: `Conversar com ${phoneLabel(savedPhone)}` }),
  ).toContainText('Salvo')
  await conversarList
    .getByRole('button', { name: `Conversar com ${phoneLabel(otherPhone)}` })
    .click()
  let register = page.getByRole('dialog', { name: 'Novo contato' })
  await expect(register).toBeVisible()
  await expect(register.getByLabel('Nome')).toHaveValue(cardName)
  await expect(register.getByLabel('Telefone (WhatsApp)')).toHaveValue(otherPhone)
  await expect(register.getByLabel('Órgão')).toHaveValue(`Prefeitura ${id} — Itu`)
  await register.getByRole('button', { name: 'Cancelar' }).click()
  await expect(register).toBeHidden()
  await expect(page.getByRole('dialog', { name: 'Novo chamado' })).toHaveCount(0)

  await cardEl.getByRole('button', { name: 'Salvar contato', exact: true }).click()
  const salvarList = page.getByRole('list', { name: 'Salvar contato' })
  await expect(salvarList).toBeVisible()
  await expect(
    salvarList.getByRole('button', { name: `Salvar contato ${phoneLabel(savedPhone)}` }),
  ).toHaveCount(0)
  await expect(salvarList).toContainText(phoneLabel(savedPhone))
  await expect(salvarList).toContainText('Salvo')
  await salvarList.getByRole('button', { name: `Salvar contato ${phoneLabel(otherPhone)}` }).click()
  register = page.getByRole('dialog', { name: 'Novo contato' })
  await expect(register).toBeVisible()
  await expect(register.getByLabel('Telefone (WhatsApp)')).toHaveValue(otherPhone)
  await expect(register.getByLabel('Órgão')).toHaveValue(`Prefeitura ${id} — Itu`)
  await register.getByRole('button', { name: 'Cadastrar contato' }).click()
  await expect(page.getByText('Contato salvo')).toBeVisible()

  await expect(cardEl.getByRole('button', { name: 'Salvar contato' })).toHaveCount(0)
  await expect(cardEl.getByRole('button', { name: 'Conversar', exact: true })).toBeVisible()
  await cardEl.getByRole('button', { name: 'Copiar número' }).click()
  await expect(page.getByRole('list', { name: 'Copiar número' })).toBeVisible()
  await expect(
    page
      .getByRole('list', { name: 'Copiar número' })
      .getByRole('button', { name: `Copiar ${phoneLabel(otherPhone)}` }),
  ).toBeVisible()
})

test('no celular o cartão cabe na largura do balão e a lista de números abre dentro da tela', async ({
  page,
  request,
  baseURL,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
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
        name: `João ${id} da Silva`,
        phones: [
          { phone: '5511988881234', whatsAppId: '5511988881234' },
          { phone: '551133334444', whatsAppId: null },
        ],
      }),
    ],
  })

  await signIn(page, agent, userPassword)
  await openQueued(page, 'Clara Cliente', sender)
  const joao = card(page, `João ${id} da Silva`)
  await expect(joao).toBeVisible()
  const column = (await conversation(page).boundingBox())!
  const cardBox = (await joao.boundingBox())!
  expect(cardBox.x).toBeGreaterThanOrEqual(column.x - 1)
  expect(cardBox.x + cardBox.width).toBeLessThanOrEqual(column.x + column.width + 1)

  await joao.getByRole('button', { name: 'Conversar', exact: true }).click()
  const list = page.getByRole('list', { name: 'Conversar' })
  await expect(list).toBeVisible()
  const listBox = (await list.boundingBox())!
  expect(listBox.x).toBeGreaterThanOrEqual(0)
  expect(listBox.x + listBox.width).toBeLessThanOrEqual(390)
})
