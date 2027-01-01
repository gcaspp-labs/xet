import {
  expect,
  request as apiRequest,
  type APIRequestContext,
  type Locator,
  type Page,
} from '@playwright/test'
import {
  admin,
  closeMenuWithEsc,
  json,
  ok,
  openMenuAndWait,
  openQueued,
  seedContact,
  seedSector,
  signIn,
  test,
  unique,
  userPassword,
} from './fixtures'

type Quote = { messageId: number | null; type: string | null; text: string | null }
type ApiMessage = {
  id: number
  direction: 'inbound' | 'outbound'
  type: string
  body: string | null
  status: string | null
  quote: Quote | null
}

async function connectSector(baseURL: string, sectorId: number) {
  const api = await apiRequest.newContext({ baseURL })
  expect(
    (
      await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } })
    ).ok(),
  ).toBeTruthy()
  expect((await api.post(`/api/sectors/${sectorId}/connection`)).ok()).toBeTruthy()
  await api.dispose()
}

async function phone(request: APIRequestContext, sectorId: number, action: string, data?: object) {
  const response = await request.post(`/api/test/messaging/sectors/${sectorId}/${action}`, {
    data,
  })
  expect(response.ok()).toBeTruthy()
}

const listMessages = async (page: Page, ticketId: number) =>
  json<ApiMessage[]>(await page.request.get(`/api/tickets/${ticketId}/messages`))

const bubbleOf = (scope: Locator, text: string) =>
  scope
    .getByRole('listitem', { name: /^Mensagem (enviada|recebida)$/ })
    .filter({ has: scope.page().locator('p', { hasText: text }) })

async function pressReply(message: Locator) {
  await message.hover()
  const menu = message.getByRole('button', { name: 'Ações da mensagem' })
  if ((await menu.count()) > 0) {
    await menu.click()
    await message.page().getByRole('menuitem', { name: 'Responder', exact: true }).click()
    return
  }
  await message.getByRole('button', { name: 'Responder', exact: true }).click()
}

const first = 'Qual o prazo da nota?'

async function seedCustomer(request: APIRequestContext, baseURL: string, contactName: string) {
  const seed = await seedSector(baseURL)
  await connectSector(baseURL, seed.sector.id)
  await phone(request, seed.sector.id, 'pair')
  const { phone: number, id } = unique()
  const externalId = (suffix: string) => `E2E-QSCREEN-${id}-${suffix}`
  const receive = (suffix: string, data: object) =>
    phone(request, seed.sector.id, 'receive', {
      externalMessageId: externalId(suffix),
      phone: number,
      contactName,
      ...data,
    })
  return { ...seed, receive, externalId, number }
}

async function openAssigned(page: Page, agent: string, contactName: string, phone: string) {
  await signIn(page, agent, userPassword)
  await openQueued(page, contactName, phone)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toBeVisible()
  return page.getByRole('region', { name: 'Conversa', exact: true })
}

const currentTicketId = (page: Page) => Number(new URL(page.url()).pathname.split('/').pop())

test('a citação aparece dentro do balão, nas recebidas e nas enviadas, e continua depois de recarregar, também em chamado encerrado', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  const { agent, supervisor, receive, externalId, number } = await seedCustomer(
    request,
    baseURL!,
    'Clara Cita',
  )
  await receive('1', { body: first })
  await receive('2', {
    body: 'Isso mesmo',
    quote: { externalMessageId: externalId('1'), snippet: { text: first } },
  })
  await receive('3', {
    body: 'E este?',
    quote: {
      externalMessageId: 'ANTES-DO-XET-1',
      snippet: { type: 'document', text: 'contrato.pdf' },
    },
  })
  await receive('4', {
    body: 'E aquele?',
    quote: { externalMessageId: 'ANTES-DO-XET-2', snippet: { type: 'audio' } },
  })
  await receive('5', { body: 'Oi?', quote: { externalMessageId: 'SEM-TRECHO' } })
  await receive('6', {
    type: 'audio',
    media: { data: 'T2dnUw==', mimeType: 'audio/ogg; codecs=opus', durationSeconds: 7 },
  })
  await receive('7', { body: 'Deu pra ouvir?', quote: { externalMessageId: externalId('6') } })

  const conversation = await openAssigned(page, agent, 'Clara Cita', number)
  const ticketId = currentTicketId(page)

  await pressReply(bubbleOf(conversation, first))
  await page.getByRole('textbox', { name: 'Mensagem' }).fill('O prazo é sexta-feira')
  await page.getByRole('textbox', { name: 'Mensagem' }).press('Enter')
  await expect(
    bubbleOf(conversation, 'O prazo é sexta-feira').locator('[data-slot="message-status"]'),
  ).toHaveAttribute('aria-label', 'Enviada')

  const citationOfFirst = { name: `Citação de Cliente: ${first}` }
  const expectScreen = async (scope: Locator) => {
    const known = bubbleOf(scope, 'Isso mesmo').getByRole('button', citationOfFirst)
    await expect(known).toBeVisible()
    await expect(known).toContainText('Cliente')
    await expect(
      bubbleOf(scope, 'O prazo é sexta-feira').getByRole('button', citationOfFirst),
    ).toBeVisible()
    const unknown = bubbleOf(scope, 'E este?').getByRole('group', {
      name: 'Citação do WhatsApp: 📎 contrato.pdf',
    })
    await expect(unknown).toContainText('Trecho do WhatsApp')
    await expect(unknown.getByRole('link')).toHaveCount(0)
    await expect(
      bubbleOf(scope, 'E aquele?').getByRole('group', { name: 'Citação do WhatsApp: 🎤 Áudio' }),
    ).toBeVisible()
    await expect(
      bubbleOf(scope, 'Oi?').getByRole('group', { name: 'Citação: mensagem indisponível' }),
    ).toContainText('Mensagem indisponível')
    const media = bubbleOf(scope, 'Deu pra ouvir?').getByRole('button', {
      name: 'Citação de Cliente: 🎤 Áudio (0:07)',
    })
    await expect(media).toBeVisible()
    await expect(media.locator('audio, a, video')).toHaveCount(0)
    await expect(bubbleOf(scope, first).getByRole('button', { name: /^Citação/ })).toHaveCount(0)
  }

  await expectScreen(conversation)
  await page.reload()
  await expectScreen(page.getByRole('region', { name: 'Conversa', exact: true }))

  await bubbleOf(conversation, 'Isso mesmo').getByRole('button', citationOfFirst).click()
  await expect(bubbleOf(conversation, first)).toBeInViewport()
  await expect(page).toHaveURL(new RegExp(`/chamados/${ticketId}$`))

  const otherContext = await browser.newContext()
  const other = await otherContext.newPage()
  await signIn(other, supervisor, userPassword)
  await other.goto(`/chamados/${ticketId}`)
  await expectScreen(other.getByRole('region', { name: 'Conversa', exact: true }))
  await expect(other.getByRole('button', { name: 'Responder', exact: true })).toHaveCount(0)
  await otherContext.close()

  const cancel = await page.request.post(`/api/tickets/${ticketId}/cancel`, {
    data: { reason: 'Engano.' },
  })
  expect(cancel.ok()).toBeTruthy()
  await page.goto(`/atendimentos/${ticketId}`)
  await expectScreen(page.getByRole('region', { name: 'Conversa', exact: true }))
  await expect(page.getByRole('button', { name: 'Responder', exact: true })).toHaveCount(0)
})

test('o responsável responde citando texto, arquivo e áudio, e cancelar envia sem citação', async ({
  page,
  request,
  baseURL,
}) => {
  const { agent, receive, number } = await seedCustomer(request, baseURL!, 'Clara Cita')
  await receive('1', { body: first })
  const conversation = await openAssigned(page, agent, 'Clara Cita', number)
  const ticketId = currentTicketId(page)
  const received = bubbleOf(conversation, first)
  const input = page.getByRole('textbox', { name: 'Mensagem' })
  const draft = page.getByRole('group', { name: 'Respondendo a Cliente' })
  const target = (await listMessages(page, ticketId))[0].id
  const stored = async (body: string) =>
    (await listMessages(page, ticketId)).find(
      (m) => m.direction === 'outbound' && m.body?.includes(body),
    )

  await pressReply(received)
  await expect(draft).toBeVisible()
  await expect(draft).toContainText('Respondendo a Cliente')
  await expect(draft).toContainText(first)
  await expect(input).toBeFocused()

  await draft.getByRole('button', { name: 'Cancelar citação' }).click()
  await expect(draft).toHaveCount(0)
  await input.fill('Sem citação')
  await input.press('Enter')
  const plain = bubbleOf(conversation, 'Sem citação')
  await expect(plain.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
  )
  await expect(plain.getByRole('button', { name: /^Citação/ })).toHaveCount(0)
  expect((await stored('Sem citação'))?.quote).toBeNull()

  await pressReply(received)
  await input.fill('Respondendo por texto')
  await input.press('Enter')
  const byText = bubbleOf(conversation, 'Respondendo por texto')
  await expect(byText.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
  )
  await expect(draft).toHaveCount(0)
  await expect(byText.getByRole('button', { name: `Citação de Cliente: ${first}` })).toBeVisible()
  expect((await stored('Respondendo por texto'))?.quote).toEqual({
    messageId: target,
    type: 'text',
    text: first,
  })

  await pressReply(byText)
  const own = page.getByRole('group', { name: /^Respondendo a agent \d+$/ })
  await expect(own).toContainText('Respondendo por texto')
  await expect(own).not.toContainText('*')
  await page.getByLabel('Arquivo para enviar').setInputFiles({
    name: 'balancete.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('teste'),
  })
  await page.getByRole('textbox', { name: 'Legenda do arquivo' }).fill('Segue o arquivo')
  await page.getByRole('button', { name: 'Enviar mensagem' }).click()
  const byFile = bubbleOf(conversation, 'Segue o arquivo')
  await expect(byFile.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
  )
  await expect(own).toHaveCount(0)
  await expect(
    byFile.getByRole('button', { name: /^Citação de agent \d+: Respondendo por texto$/ }),
  ).toBeVisible()
  const sentFile = (await listMessages(page, ticketId)).find((m) => m.type === 'document')
  expect(sentFile?.quote?.messageId).toBe((await stored('Respondendo por texto'))?.id)

  await pressReply(received)
  await expect(draft).toBeVisible()
  await page.getByRole('button', { name: 'Gravar áudio' }).click()
  await expect(page.getByRole('status', { name: 'Gravação de áudio' })).toContainText('Gravando')
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: 'Concluir gravação' }).click()
  await expect(page.getByLabel('Áudio gravado')).toBeVisible()
  await expect(draft).toBeVisible()
  await page.getByRole('button', { name: 'Enviar áudio' }).click()
  await expect(draft).toHaveCount(0)
  await expect
    .poll(
      async () =>
        (await listMessages(page, ticketId)).find(
          (m) => m.type === 'audio' && m.direction === 'outbound',
        )?.quote?.messageId,
      { timeout: 15_000 },
    )
    .toBe(target)

  await page.reload()
  const reloaded = page.getByRole('region', { name: 'Conversa', exact: true })
  await expect(
    bubbleOf(reloaded, 'Segue o arquivo').getByRole('button', {
      name: /^Citação de agent \d+: Respondendo por texto$/,
    }),
  ).toBeVisible()
  await expect(
    reloaded
      .getByRole('listitem', { name: 'Mensagem enviada' })
      .filter({ has: page.getByRole('group', { name: 'Áudio' }) })
      .getByRole('button', { name: `Citação de Cliente: ${first}` }),
  ).toBeVisible()
})

test('sem o botão de responder para mensagem com falha ou não suportada; arquivo indisponível mantém', async ({
  page,
  request,
  baseURL,
}) => {
  const { agent, sector, receive, number } = await seedCustomer(request, baseURL!, 'Clara Cita')
  await receive('1', { body: first })
  await receive('2', { type: 'unsupported', body: '' })
  await receive('3', { type: 'media_unavailable', body: 'video-grande.mp4' })
  const conversation = await openAssigned(page, agent, 'Clara Cita', number)
  const reply = (message: Locator) =>
    message.getByRole('button', { name: 'Responder', exact: true })

  await expect(reply(bubbleOf(conversation, first))).toBeAttached()
  await expect(reply(bubbleOf(conversation, 'video-grande.mp4'))).toBeAttached()
  const unsupported = bubbleOf(conversation, 'Tipo de mensagem não suportado')
  await expect(unsupported).toBeVisible()
  await expect(reply(unsupported)).toHaveCount(0)

  await phone(request, sector.id, 'drop')
  const input = page.getByRole('textbox', { name: 'Mensagem' })
  await input.fill('Esta vai falhar')
  await input.press('Enter')
  const failed = bubbleOf(conversation, 'Esta vai falhar')
  await expect(failed.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Falhou',
  )
  await failed.hover()
  await expect(reply(failed)).toHaveCount(0)
})

test('Reenviar de uma resposta citada que falhou repete a mesma citação', async ({
  page,
  request,
  baseURL,
}) => {
  const { agent, sector, receive, number } = await seedCustomer(request, baseURL!, 'Clara Cita')
  await receive('1', { body: first })
  const conversation = await openAssigned(page, agent, 'Clara Cita', number)
  const ticketId = currentTicketId(page)
  const target = (await listMessages(page, ticketId))[0].id

  await phone(request, sector.id, 'drop')
  await pressReply(bubbleOf(conversation, first))
  const input = page.getByRole('textbox', { name: 'Mensagem' })
  await input.fill('Resposta que falha')
  await input.press('Enter')
  const message = bubbleOf(conversation, 'Resposta que falha')
  await expect(message.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Falhou',
  )
  await expect(message.getByRole('button', { name: `Citação de Cliente: ${first}` })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Respondendo a Cliente' })).toHaveCount(0)

  await connectSector(baseURL!, sector.id)
  await message.getByRole('button', { name: 'Reenviar' }).click()
  await expect(message.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
  )
  await expect(message.getByRole('button', { name: `Citação de Cliente: ${first}` })).toBeVisible()
  const sent = (await listMessages(page, ticketId)).filter((m) => m.direction === 'outbound')
  expect(sent).toHaveLength(1)
  expect(sent[0].quote?.messageId).toBe(target)
})

test('trocar de chamado limpa a citação em preparo', async ({ page, request, baseURL }) => {
  const seed = await seedSector(baseURL!)
  await connectSector(baseURL!, seed.sector.id)
  await phone(request, seed.sector.id, 'pair')
  const phones: Record<string, string> = {}
  for (const name of ['Clara Cita', 'Davi Dois']) {
    const contactPhone = unique().phone
    phones[name] = contactPhone
    await phone(request, seed.sector.id, 'receive', {
      externalMessageId: `E2E-QSCREEN-${unique().id}`,
      phone: contactPhone,
      contactName: name,
      body: `Mensagem de ${name}`,
    })
  }
  await signIn(page, seed.agent, userPassword)
  for (const name of ['Clara Cita', 'Davi Dois']) {
    await openQueued(page, name, phones[name])
    await page.getByRole('button', { name: 'Assumir', exact: true }).click()
    await expect(page.getByRole('textbox', { name: 'Mensagem' })).toBeVisible()
  }

  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  const list = page.getByRole('navigation', { name: 'Meus chamados' })
  await list.getByRole('link', { name: /Clara Cita/ }).click()
  await expect(page.getByRole('heading', { name: 'Clara Cita' })).toBeVisible()
  await pressReply(bubbleOf(conversation, 'Mensagem de Clara Cita'))
  await expect(page.getByRole('group', { name: 'Respondendo a Cliente' })).toBeVisible()

  await list.getByRole('link', { name: /Davi Dois/ }).click()
  await expect(page.getByRole('heading', { name: 'Davi Dois' })).toBeVisible()
  await expect(page.getByRole('group', { name: /^Respondendo a/ })).toHaveCount(0)
  await list.getByRole('link', { name: /Clara Cita/ }).click()
  await expect(page.getByRole('heading', { name: 'Clara Cita' })).toBeVisible()
  await expect(page.getByRole('group', { name: /^Respondendo a/ })).toHaveCount(0)
})

test('perder a responsabilidade descarta a citação em preparo: ao reassumir, o campo volta sem citação', async ({
  page,
  request,
  baseURL,
}) => {
  const { agent, supervisor, sector, receive, number } = await seedCustomer(
    request,
    baseURL!,
    'Clara Cita',
  )
  await receive('1', { body: first })
  const conversation = await openAssigned(page, agent, 'Clara Cita', number)
  const ticketId = currentTicketId(page)
  await pressReply(bubbleOf(conversation, first))
  await expect(page.getByRole('group', { name: 'Respondendo a Cliente' })).toBeVisible()

  const login = async (email: string) => {
    const api = await apiRequest.newContext({ baseURL })
    expect(
      (await api.post('/api/auth/login', { data: { email, password: userPassword } })).ok(),
    ).toBeTruthy()
    return api
  }
  const agentApi = await login(agent)
  const supervisorApi = await login(supervisor)
  const people = await json<{ id: number; name: string }[]>(
    await agentApi.get(`/api/sectors/${sector.id}/workload`),
  )
  const idOf = (email: string) =>
    people.find((p) => p.name === email.replace('.', ' ').split('@')[0])!.id

  expect(
    (
      await agentApi.post(`/api/tickets/${ticketId}/transfer`, {
        data: { assigneeId: idOf(supervisor) },
      })
    ).ok(),
  ).toBeTruthy()
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toHaveCount(0)
  await expect(page.getByRole('group', { name: /^Respondendo a/ })).toHaveCount(0)

  expect(
    (
      await supervisorApi.post(`/api/tickets/${ticketId}/transfer`, {
        data: { assigneeId: idOf(agent) },
      })
    ).ok(),
  ).toBeTruthy()
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toBeVisible()
  await expect(page.getByRole('group', { name: /^Respondendo a/ })).toHaveCount(0)
  await agentApi.dispose()
  await supervisorApi.dispose()
})

test('teclado e leitor de tela: responder, citação em preparo, cancelar e citação exibida têm nome', async ({
  page,
  request,
  baseURL,
}) => {
  const { agent, receive, externalId, number } = await seedCustomer(request, baseURL!, 'Clara Cita')
  await receive('1', { body: first })
  await receive('2', {
    body: 'Isso mesmo',
    quote: { externalMessageId: externalId('1'), snippet: { text: first } },
  })
  const conversation = await openAssigned(page, agent, 'Clara Cita', number)
  const message = bubbleOf(conversation, first)

  const trigger = message.getByRole('button', { name: 'Responder', exact: true })
  await trigger.focus()
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Tab')
  await expect(trigger).toBeFocused()
  await expect(trigger).toHaveCSS('opacity', '1')
  await page.keyboard.press('Enter')

  const draft = page.getByRole('group', { name: 'Respondendo a Cliente' })
  await expect(draft).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toBeFocused()
  await draft.getByRole('button', { name: 'Cancelar citação' }).focus()
  await page.keyboard.press('Enter')
  await expect(draft).toHaveCount(0)

  const shown = bubbleOf(conversation, 'Isso mesmo').getByRole('button', {
    name: `Citação de Cliente: ${first}`,
  })
  await shown.focus()
  await expect(shown).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(message).toBeInViewport()
})

const joaoCard = {
  name: 'João Silva',
  organization: 'Prefeitura de Itu',
  phones: [{ phone: '5511988881234', whatsAppId: '5511988881234' }],
}

const contactDialog = (page: Page) => page.getByRole('dialog', { name: 'Enviar contato' })

async function sendContact(page: Page, name: string) {
  await page.getByRole('button', { name: 'Anexar arquivo' }).click()
  await page.getByRole('menuitem', { name: 'Contato', exact: true }).click()
  await expect(contactDialog(page)).toBeVisible()
  await contactDialog(page).getByRole('searchbox', { name: 'Buscar contato' }).fill(name)
  await contactDialog(page)
    .getByRole('row', { name: new RegExp(name) })
    .click()
  await contactDialog(page).getByRole('button', { name: 'Enviar' }).click()
  await expect(contactDialog(page)).toHaveCount(0)
}

const cardBubble = (scope: Locator, direction: string, name: string) =>
  scope
    .getByRole('listitem', { name: direction })
    .filter({ has: scope.page().getByRole('group', { name: new RegExp(`^Contato: ${name}$`) }) })

type SentToProvider = {
  id: string
  kind: string
  type?: string
  to?: string
  body?: string
  card?: { name: string; organization?: string; phones?: string[] }
  quote?: { externalMessageId: string; type?: string; text?: string }
}

const sentToProvider = async (request: APIRequestContext, sectorId: number) =>
  json<SentToProvider[]>(await request.get(`/api/test/messaging/sectors/${sectorId}/sent`))

const cardsSentToProvider = async (request: APIRequestContext, sectorId: number, name: string) =>
  (await sentToProvider(request, sectorId)).filter(
    (item) => item.kind === 'contact' && item.card?.name === name,
  )

test('recarregar depois que o servidor grava o áudio citado, antes da resposta, mostra um único balão e não reenvia', async ({
  page,
  request,
  baseURL,
}) => {
  test.slow()
  const { agent, sector, receive, number } = await seedCustomer(request, baseURL!, 'Clara Cita')
  await receive('1', { body: first })
  const conversation = await openAssigned(page, agent, 'Clara Cita', number)
  const ticketId = currentTicketId(page)

  await pressReply(bubbleOf(conversation, first))
  await page.getByRole('button', { name: 'Gravar áudio' }).click()
  await expect(page.getByRole('status', { name: 'Gravação de áudio' })).toContainText('Gravando')
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: 'Concluir gravação' }).click()
  await expect(page.getByLabel('Áudio gravado')).toBeVisible()

  await phone(request, sector.id, 'hold')
  await page.getByRole('button', { name: 'Enviar áudio' }).click()
  await expect
    .poll(async () =>
      (await listMessages(page, ticketId)).some(
        (message) =>
          message.type === 'audio' &&
          message.direction === 'outbound' &&
          message.status === 'pending',
      ),
    )
    .toBe(true)

  await page.reload()
  const reloaded = page.getByRole('region', { name: 'Conversa', exact: true })
  const audioBubbles = reloaded
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({ has: page.getByRole('group', { name: 'Áudio' }) })
  await expect(
    audioBubbles.filter({
      has: page.locator('[data-slot="message-status"][aria-label="Enviando"]'),
    }),
  ).toHaveCount(1)
  await expect(audioBubbles).toHaveCount(1)
  await expect(audioBubbles.getByRole('button', { name: 'Reenviar' })).toHaveCount(0)
  await expect(
    audioBubbles.getByRole('button', { name: `Citação de Cliente: ${first}` }),
  ).toBeVisible()

  await phone(request, sector.id, 'release')
  await expect(audioBubbles.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
  )
  await expect(audioBubbles).toHaveCount(1)
  expect(
    (await listMessages(page, ticketId)).filter(
      (message) => message.type === 'audio' && message.direction === 'outbound',
    ),
  ).toHaveLength(1)
  expect(
    (await sentToProvider(request, sector.id)).filter(
      (item) => item.kind === 'media' && item.type === 'audio',
    ),
  ).toHaveLength(1)
})

test('Responder num cartão mostra "👤 Nome" na citação em preparo e na resposta, e o cliente citando um cartão também', async ({
  page,
  request,
  baseURL,
}) => {
  const { agent, receive, externalId, number } = await seedCustomer(
    request,
    baseURL!,
    'Clara Cartão',
  )
  await receive('1', { body: 'Segue o contato do setor.' })
  await receive('2', { type: 'contact', contactCards: [joaoCard] })
  await receive('3', {
    body: 'E o outro?',
    quote: { externalMessageId: externalId('2'), snippet: { type: 'contact', text: 'João Silva' } },
  })

  const conversation = await openAssigned(page, agent, 'Clara Cartão', number)
  const ticketId = currentTicketId(page)
  const card = cardBubble(conversation, 'Mensagem recebida', 'João Silva')
  await expect(card).toBeVisible()
  const draft = page.getByRole('group', { name: 'Respondendo a Cliente' })
  const input = page.getByRole('textbox', { name: 'Mensagem' })

  await pressReply(card)
  await expect(draft).toContainText('👤 João Silva')
  await expect(input).toBeFocused()

  await input.fill('Fale com ele')
  await input.press('Enter')
  const reply = bubbleOf(conversation, 'Fale com ele')
  await expect(reply.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
  )
  await expect(draft).toHaveCount(0)
  await expect(
    reply.getByRole('button', { name: 'Citação de Cliente: 👤 João Silva' }),
  ).toBeVisible()
  const sent = (await listMessages(page, ticketId)).find((m) => m.body?.includes('Fale com ele'))
  expect(sent?.quote).toEqual({
    messageId: (await listMessages(page, ticketId)).find((m) => m.type === 'contact')?.id,
    type: 'contact',
    text: 'João Silva',
  })

  await expect(
    bubbleOf(conversation, 'E o outro?').getByRole('button', {
      name: 'Citação de Cliente: 👤 João Silva',
    }),
  ).toBeVisible()

  await page.reload()
  const reloaded = page.getByRole('region', { name: 'Conversa', exact: true })
  await expect(
    bubbleOf(reloaded, 'Fale com ele').getByRole('button', {
      name: 'Citação de Cliente: 👤 João Silva',
    }),
  ).toBeVisible()
  await expect(
    bubbleOf(reloaded, 'E o outro?').getByRole('button', {
      name: 'Citação de Cliente: 👤 João Silva',
    }),
  ).toBeVisible()
})

test('o cartão enviado pela janela vai como resposta citada, a citação sai do campo e Reenviar repete a mesma citação', async ({
  page,
  request,
  baseURL,
}) => {
  const { agent, sector, receive, externalId, number } = await seedCustomer(
    request,
    baseURL!,
    'Clara Cita',
  )
  await receive('1', { body: first })
  const { id } = unique()
  const name = `Rita ${id}`
  await seedContact(baseURL!, sector.id, name, unique().phone)

  const conversation = await openAssigned(page, agent, 'Clara Cita', number)
  const ticketId = currentTicketId(page)
  const target = (await listMessages(page, ticketId))[0].id
  const draft = page.getByRole('group', { name: 'Respondendo a Cliente' })

  await pressReply(bubbleOf(conversation, first))
  await expect(draft).toBeVisible()
  await sendContact(page, name)
  const card = cardBubble(conversation, 'Mensagem enviada', name)
  await expect(card.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
  )
  await expect(draft).toHaveCount(0)
  await expect(card.getByRole('button', { name: `Citação de Cliente: ${first}` })).toBeVisible()
  const contacts = async () =>
    (await listMessages(page, ticketId)).filter((message) => message.type === 'contact')
  expect((await contacts())[0].quote).toEqual({
    messageId: target,
    type: 'text',
    text: first,
  })

  await expect
    .poll(async () => (await cardsSentToProvider(request, sector.id, name)).length)
    .toBe(1)
  expect((await cardsSentToProvider(request, sector.id, name))[0].quote).toMatchObject({
    externalMessageId: externalId('1'),
    type: 'text',
    text: first,
  })

  const other = `Bruno ${id}`
  await seedContact(baseURL!, sector.id, other, unique().phone)
  await phone(request, sector.id, 'drop')
  await pressReply(bubbleOf(conversation, first))
  await sendContact(page, other)
  const failed = cardBubble(conversation, 'Mensagem enviada', other)
  await expect(failed.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Falhou',
  )
  await expect(draft).toHaveCount(0)
  await expect(failed.getByRole('button', { name: `Citação de Cliente: ${first}` })).toBeVisible()
  expect(await cardsSentToProvider(request, sector.id, other)).toHaveLength(0)

  await connectSector(baseURL!, sector.id)
  await failed.getByRole('button', { name: 'Reenviar' }).click()
  await expect(failed.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
  )
  const sent = await contacts()
  expect(sent).toHaveLength(2)
  expect(sent[1].quote?.messageId).toBe(target)
  await expect(page.getByRole('group', { name: new RegExp(`^Contato: ${other}$`) })).toHaveCount(1)

  const resent = await cardsSentToProvider(request, sector.id, other)
  expect(resent).toHaveLength(1)
  expect(resent[0].quote).toMatchObject({
    externalMessageId: externalId('1'),
    type: 'text',
    text: first,
  })
})

test('Responder pelo menu de um cartão enviado mostra "👤 Nome", e o cliente também cita esse cartão', async ({
  page,
  request,
  baseURL,
}) => {
  const { agent, sector, receive, number } = await seedCustomer(request, baseURL!, 'Clara Cita')
  await receive('1', { body: first })
  const { id } = unique()
  const name = `Rita ${id}`
  await seedContact(baseURL!, sector.id, name, unique().phone)

  const conversation = await openAssigned(page, agent, 'Clara Cita', number)
  const ticketId = currentTicketId(page)
  const input = page.getByRole('textbox', { name: 'Mensagem' })
  const draft = page.getByRole('group', { name: /^Respondendo a agent \d+$/ })

  await sendContact(page, name)
  const card = cardBubble(conversation, 'Mensagem enviada', name)
  await expect(card.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
  )
  await expect
    .poll(async () => (await cardsSentToProvider(request, sector.id, name)).length)
    .toBe(1)
  const atProvider = (await cardsSentToProvider(request, sector.id, name))[0]

  await card.hover()
  await expect(card.getByRole('button', { name: 'Responder', exact: true })).toHaveCount(0)
  await card.getByRole('button', { name: 'Ações da mensagem' }).focus()
  await page.keyboard.press('Enter')
  const replyItem = page.getByRole('menuitem', { name: 'Responder', exact: true })
  await expect(replyItem).toBeVisible()
  await replyItem.focus()
  await page.keyboard.press('Enter')
  await expect(draft).toContainText(`👤 ${name}`)
  await expect(input).toBeFocused()

  await input.fill('Falo com ela')
  await input.press('Enter')
  const reply = bubbleOf(conversation, 'Falo com ela')
  await expect(reply.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
  )
  await expect(draft).toHaveCount(0)
  const citation = { name: new RegExp(`^Citação de agent \\d+: 👤 ${name}$`) }
  await expect(reply.getByRole('button', citation)).toBeVisible()
  const sentCard = (await listMessages(page, ticketId)).find(
    (message) => message.type === 'contact',
  )
  expect(
    (await listMessages(page, ticketId)).find((m) => m.body?.includes('Falo com ela'))?.quote,
  ).toEqual({
    messageId: sentCard?.id,
    type: 'contact',
    text: name,
  })

  await receive('2', {
    body: 'Falo com ela também',
    quote: { externalMessageId: atProvider.id, snippet: { type: 'contact', text: name } },
  })
  const fromClient = bubbleOf(conversation, 'Falo com ela também')
  await expect(fromClient.getByRole('button', citation)).toBeVisible()
  await expect(fromClient.getByRole('button', citation)).toContainText(name)
})

test('em janela de 1280px, o cartão enviado cabe na conversa e o mouse alcança o ⋯ e o Reagir', async ({
  page,
  request,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  const { agent, sector, receive, number } = await seedCustomer(request, baseURL!, 'Clara Cita')
  await receive('1', { body: first })
  const { id } = unique()
  const name = `Rita ${id}`
  await seedContact(baseURL!, sector.id, name, unique().phone)

  const conversation = await openAssigned(page, agent, 'Clara Cita', number)
  await sendContact(page, name)
  const card = cardBubble(conversation, 'Mensagem enviada', name)
  await expect(card.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
  )

  const column = (await conversation.boundingBox())!
  await card.hover()
  const menu = card.getByRole('button', { name: 'Ações da mensagem' })
  const react = card.getByRole('button', { name: 'Reagir', exact: true })
  for (const part of [card, menu, react]) {
    const box = (await part.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(column.x)
    expect(box.x + box.width).toBeLessThanOrEqual(column.x + column.width)
  }

  await openMenuAndWait(menu)
  await expect(page.getByRole('menuitem', { name: 'Responder', exact: true })).toBeVisible()
  await closeMenuWithEsc(page)

  await card.hover()
  await react.click()
  const bar = page.getByRole('group', { name: 'Reagir à mensagem' })
  await expect(bar).toBeVisible()
  await bar.getByRole('button', { name: 'Reagir com 👍' }).click()
  await expect(card.getByRole('listitem', { name: /^Setor reagiu com 👍, / })).toBeVisible()
})

test('em janela de 1280px, o cartão recebido cabe na conversa e o mouse alcança o Responder e o Reagir', async ({
  page,
  request,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  const { agent, receive, number } = await seedCustomer(request, baseURL!, 'Clara Recebe')
  await receive('1', { type: 'contact', contactCards: [joaoCard] })

  const conversation = await openAssigned(page, agent, 'Clara Recebe', number)
  const card = cardBubble(conversation, 'Mensagem recebida', 'João Silva')
  await expect(card).toBeVisible()

  const column = (await conversation.boundingBox())!
  await card.hover()
  const reply = card.getByRole('button', { name: 'Responder', exact: true })
  const react = card.getByRole('button', { name: 'Reagir', exact: true })
  for (const part of [card, reply, react]) {
    const box = (await part.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(column.x)
    expect(box.x + box.width).toBeLessThanOrEqual(column.x + column.width)
  }

  await reply.click()
  await expect(page.getByRole('group', { name: 'Respondendo a Cliente' })).toContainText(
    '👤 João Silva',
  )
  await card.hover()
  await react.click()
  await expect(page.getByRole('group', { name: 'Reagir à mensagem' })).toBeVisible()
})

test('cartão enviando ou com falha não oferece reação nem Responder', async ({
  page,
  request,
  baseURL,
}) => {
  test.slow()
  const { agent, sector, receive, number } = await seedCustomer(request, baseURL!, 'Clara Cita')
  await receive('1', { body: first })
  const { id } = unique()
  const sending = `Rita ${id}`
  const failing = `Bruno ${id}`
  const { id: sendingId } = await seedContact(baseURL!, sector.id, sending, unique().phone)
  await seedContact(baseURL!, sector.id, failing, unique().phone)
  const conversation = await openAssigned(page, agent, 'Clara Cita', number)
  const ticketId = currentTicketId(page)
  const noActions = async (message: Locator) => {
    await message.hover()
    await expect(message.getByRole('button', { name: 'Reagir', exact: true })).toHaveCount(0)
    await expect(message.getByRole('button', { name: 'Responder', exact: true })).toHaveCount(0)
    const menu = message.getByRole('button', { name: 'Ações da mensagem' })
    if ((await menu.count()) > 0) {
      await openMenuAndWait(menu)
      await expect(page.getByRole('menuitem', { name: 'Responder', exact: true })).toHaveCount(0)
      await closeMenuWithEsc(page)
      await expect(page).toHaveURL(/\/chamados\/\d+$/)
    }
  }

  await phone(request, sector.id, 'hold')
  const api = await apiRequest.newContext({ baseURL })
  ok(await api.post('/api/auth/login', { data: { email: agent, password: userPassword } }))
  const sendingSend = api.post(`/api/tickets/${ticketId}/messages/contact`, {
    data: { contactId: sendingId, clientRequestId: crypto.randomUUID() },
  })
  const cardStatuses = async () =>
    (await listMessages(page, ticketId))
      .filter((message) => message.type === 'contact')
      .map((message) => message.status)
  await expect.poll(cardStatuses).toEqual(['pending'])

  await page.reload()
  const pending = cardBubble(conversation, 'Mensagem enviada', sending)
  await expect(pending.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviando',
  )
  await noActions(pending)

  await phone(request, sector.id, 'release')
  ok(await sendingSend)
  await api.dispose()
  await expect.poll(cardStatuses).toEqual(['sent'])

  await page.reload()
  const sent = cardBubble(conversation, 'Mensagem enviada', sending)
  await expect(sent.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
  )
  await expect(sent.getByRole('button', { name: 'Reagir', exact: true })).toBeAttached()

  await phone(request, sector.id, 'drop')
  await sendContact(page, failing)
  const failed = cardBubble(conversation, 'Mensagem enviada', failing)
  await expect(failed.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Falhou',
  )
  await noActions(failed)
})
