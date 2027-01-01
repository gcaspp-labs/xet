import { expect, request as apiRequest, type APIRequestContext, type Page } from '@playwright/test'
import {
  admin,
  agentDisplayName,
  chooseAction,
  seedSector,
  signIn,
  test,
  unique,
  userPassword,
  openQueued,
} from './fixtures'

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

function storedMediaKeys(page: Page) {
  return page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const request = indexedDB.open('xet-outbox', 1)
        request.onerror = () => resolve([])
        request.onsuccess = () => {
          const db = request.result
          if (!db.objectStoreNames.contains('media')) {
            db.close()
            resolve([])
            return
          }
          const keys = db.transaction('media', 'readonly').objectStore('media').getAllKeys()
          keys.onsuccess = () => {
            db.close()
            resolve(keys.result.map(String))
          }
          keys.onerror = () => {
            db.close()
            resolve([])
          }
        }
      }),
  )
}

async function seedColleague(baseURL: string, sectorId: number) {
  const api = await apiRequest.newContext({ baseURL })
  expect(
    (
      await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } })
    ).ok(),
  ).toBeTruthy()
  const { id } = unique()
  const name = `Colega ${id}`
  const email = `colega.${id}@e2e.test`
  const created = await api.post('/api/users', {
    data: { name, email, role: 'agent', sectorId, password: userPassword },
  })
  expect(created.ok()).toBeTruthy()
  await api.dispose()
  return { email, name }
}

test('responsável conversa com o cliente pelo painel e outro atendente é bloqueado', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  const { sector, agent, supervisor } = await seedSector(baseURL!)
  const agentName = agentDisplayName(agent)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { phone: number } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: number,
    contactName: 'Maria Cliente',
    body: '*Cliente:*\nBom dia, preciso do balancete',
  })

  await signIn(page, agent, userPassword)
  await openQueued(page, 'Maria Cliente', number)
  await expect(page.getByRole('heading', { name: 'Maria Cliente' })).toBeVisible()
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  const received = conversation.getByRole('listitem', { name: 'Mensagem recebida' })
  await expect(received).toContainText('Cliente:')
  await expect(received.locator('strong')).toHaveText('Cliente:')
  await expect(conversation).toContainText('Chamado na fila. Assuma o chamado para responder.')
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()

  const otherContext = await browser.newContext()
  const other = await otherContext.newPage()
  await signIn(other, supervisor, userPassword)
  await other.goto(page.url())
  const otherConversation = other.getByRole('region', { name: 'Conversa', exact: true })
  await expect(otherConversation).toContainText(/Chamado com agent \d+\. Peça a transferência/)
  await expect(other.getByRole('textbox', { name: 'Mensagem' })).toHaveCount(0)

  const sending = page.waitForRequest(
    (req) => req.url().endsWith('/messages') && req.method() === 'POST',
  )
  await page.getByRole('textbox', { name: 'Mensagem' }).fill('Segue o balancete em anexo.')
  await page.getByRole('textbox', { name: 'Mensagem' }).press('Enter')
  const { clientRequestId } = (await sending).postDataJSON() as { clientRequestId: string }
  const sent = conversation
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({ hasText: 'Segue o balancete em anexo.' })
  await expect(sent.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
  )
  await expect(sent.getByText(agentName, { exact: true })).toHaveCount(0)
  await expect(sent.locator('strong')).toHaveText(/agent \d+:/)
  await expect(sent.locator('p.whitespace-pre-wrap')).toHaveText(
    /agent \d+:\nSegue o balancete em anexo\./,
  )
  await expect(sent.locator('p.whitespace-pre-wrap')).not.toContainText('*')
  const preview = page
    .getByRole('navigation', { name: 'Meus chamados' })
    .getByRole('link', { name: /Maria Cliente/ })
  await expect(preview).toContainText('Segue o balancete em anexo.')
  await expect(preview).not.toContainText('*')
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toHaveValue('')
  await expect(otherConversation).toContainText('Segue o balancete em anexo.')

  await phone(request, sector.id, 'status', {
    status: 'read',
    externalMessageIds: [`fake-msg-${clientRequestId}`],
  })
  await expect(sent.locator('[data-slot="message-status"]')).toHaveAttribute('aria-label', 'Lida')

  await page.getByLabel('Arquivo para enviar').setInputFiles({
    name: 'balancete.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7 balancete'),
  })
  await page.getByRole('textbox', { name: 'Legenda do arquivo' }).fill('Balancete de outubro')
  await page.getByRole('button', { name: 'Enviar mensagem' }).click()
  const file = conversation
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({ hasText: 'balancete.pdf' })
  await expect(file.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
  )
  await expect(file.getByText(agentName, { exact: true })).toHaveCount(0)
  await expect(file.locator('strong')).toHaveText(/agent \d+:/)
  await expect(file.locator('p.whitespace-pre-wrap')).toHaveText(/agent \d+:\nBalancete de outubro/)
  await expect(file.locator('p.whitespace-pre-wrap')).not.toContainText('*')
  await page.reload()
  await expect(sent.locator('strong')).toHaveText(/agent \d+:/)
  await expect(file.locator('strong')).toHaveText(/agent \d+:/)
  await expect(received).toContainText('Cliente:')
  await expect(received.locator('strong')).toHaveText('Cliente:')
  await expect(file.getByRole('link', { name: 'Visualizar balancete.pdf' })).toHaveAttribute(
    'href',
    /^\/api\/media\/\d+$/,
  )
  await expect(file.getByRole('link', { name: 'Baixar balancete.pdf' })).toHaveAttribute(
    'href',
    /^\/api\/media\/\d+\?download=1$/,
  )

  const ticketId = page.url().split('/').pop()
  const blocked = await other.request.post(`/api/tickets/${ticketId}/messages`, {
    data: { clientRequestId: crypto.randomUUID(), body: 'Resposta indevida' },
  })
  expect(blocked.status()).toBe(403)
  await expect(conversation).not.toContainText('Resposta indevida')

  for (const screen of [page, other]) {
    await expect(screen.getByRole('tab', { name: 'Notas' })).toHaveCount(0)
    await expect(screen.getByLabel('Falou com')).toHaveCount(0)
    await expect(screen.getByText('Falou com')).toHaveCount(0)
  }
  expect((await page.request.get(`/api/tickets/${ticketId}/notes`)).status()).toBe(404)
  expect(
    (
      await page.request.put(`/api/tickets/${ticketId}/spoke-with`, {
        data: { spokeWith: 'Maria' },
      })
    ).status(),
  ).toBe(404)

  const list = page.getByRole('navigation', { name: 'Meus chamados' })
  await expect(list.getByRole('link', { name: /Maria Cliente/ })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: unique().phone,
    contactName: 'Pedro Cliente',
    body: 'Boa tarde',
  })
  const queue = page.getByRole('region', { name: 'Fila, pendentes, em atendimento e histórico' })
  await expect(queue).toContainText('Pedro Cliente')
  await expect(queue).toContainText('Boa tarde')
  await queue.getByRole('button', { name: 'Assumir chamado de Pedro Cliente' }).click()
  await expect(page.getByRole('heading', { name: 'Pedro Cliente' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Conversa', exact: true })).toContainText(
    'Boa tarde',
  )
  await otherContext.close()
})

test('assumir pelo botão do chamado na fila mostra o novo responsável', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { phone: caio } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: caio,
    contactName: 'Caio Aberto',
    body: 'Olá',
  })
  await signIn(page, agent, userPassword)
  await openQueued(page, 'Caio Aberto', caio)
  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  await expect(conversation).toContainText('Chamado na fila. Assuma o chamado para responder.')
  const openedAt = page.url()

  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()
  expect(page.url()).toBe(openedAt)
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toBeVisible()
  await expect(
    page.getByRole('navigation', { name: 'Meus chamados' }).getByRole('link', {
      name: /Caio Aberto/,
    }),
  ).toBeVisible()
})

test('mensagem que falhou é reenviada pelo responsável', async ({ page, request, baseURL }) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { phone: joao } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: joao,
    contactName: 'João Cliente',
    body: 'Olá',
  })
  await signIn(page, agent, userPassword)
  await openQueued(page, 'João Cliente', joao)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()

  await phone(request, sector.id, 'drop')
  await page.getByRole('textbox', { name: 'Mensagem' }).fill('Bom dia')
  await page.getByRole('button', { name: 'Enviar mensagem' }).click()
  const message = page
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({ hasText: 'Bom dia' })
  await expect(message.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Falhou',
  )
  const retry = message.getByRole('button', { name: 'Reenviar' })
  await expect(retry).toHaveAccessibleName('Reenviar. Número do setor desconectado.')
  await retry.hover()
  await expect(page.getByText('Número do setor desconectado. Toque para reenviar.')).toBeVisible()

  await connectSector(baseURL!, sector.id)
  await message.getByRole('button', { name: 'Reenviar' }).click()
  await expect(message.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
  )
  await expect(message.locator('[data-slot="message-status"]')).not.toHaveAttribute(
    'aria-label',
    'Falhou',
  )
  await expect(page.getByRole('listitem', { name: 'Mensagem enviada' })).toHaveCount(1)
})

test('três Enteres seguidos mostram três balões Enviando, na ordem e com identificadores próprios', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const contactName = `Nina Fila ${unique().id}`
  const { phone: nina } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: nina,
    contactName,
    body: 'Olá',
  })

  await signIn(page, agent, userPassword)
  await assume(page, contactName, nina)
  const field = page.getByRole('textbox', { name: 'Mensagem' })
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  const requests: { clientRequestId: string; body: string }[] = []
  await page.route('**/api/tickets/*/messages', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue()
      return
    }
    requests.push(route.request().postDataJSON() as { clientRequestId: string; body: string })
    await new Promise((resolve) => setTimeout(resolve, 1200))
    await route.continue()
  })

  await field.fill('Primeira da fila')
  await field.press('Enter')
  await expect(field).toHaveValue('')
  await field.fill('Segunda da fila')
  await field.press('Enter')
  await expect(field).toHaveValue('')
  await field.fill('Terceira da fila')
  await field.press('Enter')
  await expect(field).toHaveValue('')

  const sent = ['Primeira da fila', 'Segunda da fila', 'Terceira da fila'].map((text) =>
    conversation.getByRole('listitem', { name: 'Mensagem enviada' }).filter({ hasText: text }),
  )
  for (const message of sent) {
    await expect(message.locator('[data-slot="message-status"]')).toHaveAttribute(
      'aria-label',
      'Enviando',
    )
    await expect(message).toBeVisible()
  }

  for (const message of sent) {
    await expect(message.locator('[data-slot="message-status"]')).toHaveAttribute(
      'aria-label',
      'Enviada',
      { timeout: 15000 },
    )
  }
  await expect.poll(() => requests.length).toBe(3)
  expect(requests.map((request) => request.body)).toEqual([
    'Primeira da fila',
    'Segunda da fila',
    'Terceira da fila',
  ])
  expect(new Set(requests.map((request) => request.clientRequestId)).size).toBe(3)
})

test('o balão em envio já tem o apelido e continua o mesmo nó, sem mudar de tamanho, na confirmação', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const contactName = `Vera Envio ${unique().id}`
  const { phone: vera } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: vera,
    contactName,
    body: 'Olá',
  })

  await signIn(page, agent, userPassword)
  await assume(page, contactName, vera)
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/tickets/*/messages', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue()
      return
    }
    await gate
    await route.continue()
  })

  await page.getByRole('textbox', { name: 'Mensagem' }).fill('Bom dia, pessoal')
  await page.getByRole('textbox', { name: 'Mensagem' }).press('Enter')
  const bubble = conversation
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({ hasText: 'Bom dia, pessoal' })
  const box = bubble.locator('[data-slot="message-bubble"]')
  await expect(box).toHaveAttribute('data-state', 'sending')
  await expect(box).toHaveClass(/border-primary/)
  await expect(box).toHaveClass(/bg-primary/)
  await expect(box).toHaveClass(/text-primary-foreground/)
  await expect(bubble.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviando',
  )
  await expect(bubble.locator('[data-slot="message-status"]')).toHaveClass(
    /text-primary-foreground/,
  )
  await expect(bubble.locator('strong').first()).toHaveText(`${agentDisplayName(agent)}:`)
  const sendingClass = await box.getAttribute('class')
  const sendingStatusClass = await bubble
    .locator('[data-slot="message-status"]')
    .getAttribute('class')
  const before = await box.boundingBox()
  await box.evaluate((element) => element.setAttribute('data-e2e', 'pinned'))

  release()
  await expect(box).toHaveAttribute('data-state', 'sent', { timeout: 15000 })
  await expect(box).toHaveClass(/border-primary/)
  await expect(box).toHaveClass(/bg-primary/)
  await expect(box).toHaveClass(/text-primary-foreground/)
  await expect(box).toHaveAttribute('data-e2e', 'pinned')
  expect(await box.getAttribute('class')).toBe(sendingClass)
  expect(await bubble.locator('[data-slot="message-status"]').getAttribute('class')).toBe(
    sendingStatusClass,
  )
  await expect(bubble.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
  )
  await expect(bubble.locator('strong').first()).toHaveText(`${agentDisplayName(agent)}:`)
  const after = await box.boundingBox()
  expect(after?.width).toBe(before?.width)
  expect(after?.height).toBe(before?.height)
  await expect(
    conversation.getByRole('listitem', { name: 'Mensagem enviada' }).filter({
      hasText: 'Bom dia, pessoal',
    }),
  ).toHaveCount(1)
})

test('o motivo do Reenviar aparece no tooltip ao passar o mouse, no foco de teclado e no toque', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const contactName = `Tina Dica ${unique().id}`
  const { phone: tina } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: tina,
    contactName,
    body: 'Olá',
  })

  const failPost = async (target: Page) => {
    await target.route('**/api/tickets/*/messages', async (route) => {
      if (route.request().method() !== 'POST') {
        await route.continue()
        return
      }
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Não foi possível enviar agora.' }),
      })
    })
  }
  const reason = 'Não foi possível enviar agora. Toque para reenviar.'

  await signIn(page, agent, userPassword)
  await assume(page, contactName, tina)
  await failPost(page)
  await page.getByRole('textbox', { name: 'Mensagem' }).fill('Falha com dica')
  await page.getByRole('textbox', { name: 'Mensagem' }).press('Enter')
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  const bubble = conversation
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({ hasText: 'Falha com dica' })
  await expect(bubble.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Falhou',
  )
  const failedBox = bubble.locator('[data-slot="message-bubble"]')
  await expect(failedBox).toHaveAttribute('data-state', 'failed')
  await expect(failedBox).toHaveClass(/border-danger/)
  await expect(failedBox).toHaveClass(/bg-danger-soft/)
  const retry = bubble.getByRole('button', { name: 'Reenviar' })
  await expect(retry).toHaveAccessibleName('Reenviar. Não foi possível enviar agora.')

  await retry.hover()
  await expect(page.getByText(reason)).toBeVisible()
  await page.mouse.move(0, 0)
  await expect(page.getByText(reason)).toHaveCount(0)
  await retry.focus()
  await expect(page.getByText(reason)).toBeVisible()
  await page.keyboard.press('Escape')
  const ticketUrl = page.url()

  const touchContext = await browser.newContext({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  })
  const touchPage = await touchContext.newPage()
  await signIn(touchPage, agent, userPassword)
  await touchPage.goto(ticketUrl)
  const touchConversation = touchPage.getByRole('region', { name: 'Conversa', exact: true })
  await expect(touchConversation).toBeVisible()
  await failPost(touchPage)
  await touchPage.getByRole('textbox', { name: 'Mensagem' }).fill('Falha no toque')
  await touchPage.getByRole('textbox', { name: 'Mensagem' }).press('Enter')
  const touchBubble = touchConversation
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({ hasText: 'Falha no toque' })
  await expect(touchBubble.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Falhou',
  )
  await touchBubble.getByRole('button', { name: 'Reenviar' }).tap()
  await expect(touchPage.getByText(reason)).toBeVisible()
  await touchContext.close()
})

test('quem só pode ler vê o motivo da falha no ícone, sem a ação de reenviar', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const colleague = await seedColleague(baseURL!, sector.id)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const contactName = `Rita Leitura ${unique().id}`
  const { phone: rita } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: rita,
    contactName,
    body: 'Olá',
  })

  await signIn(page, agent, userPassword)
  await assume(page, contactName, rita)
  await phone(request, sector.id, 'drop')
  await page.getByRole('textbox', { name: 'Mensagem' }).fill('Falha para quem só lê')
  await page.getByRole('button', { name: 'Enviar mensagem' }).click()
  await expect(
    page
      .getByRole('listitem', { name: 'Mensagem enviada' })
      .filter({
        hasText: 'Falha para quem só lê',
      })
      .locator('[data-slot="message-status"]'),
  ).toHaveAttribute('aria-label', 'Falhou')
  const ticketUrl = page.url()

  const readerContext = await browser.newContext()
  const readerPage = await readerContext.newPage()
  await signIn(readerPage, colleague.email, userPassword)
  await readerPage.goto(ticketUrl)
  const conversation = readerPage.getByRole('region', { name: 'Conversa', exact: true })
  const bubble = conversation
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({ hasText: 'Falha para quem só lê' })
  await expect(bubble.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Falhou. Número do setor desconectado.',
  )
  const failedBox = bubble.locator('[data-slot="message-bubble"]')
  await expect(failedBox).toHaveAttribute('data-state', 'failed')
  await expect(failedBox).toHaveClass(/border-danger/)
  await expect(failedBox).toHaveClass(/bg-danger-soft/)
  await expect(bubble.getByRole('button', { name: 'Reenviar' })).toHaveCount(0)
  const icon = bubble.getByRole('img', { name: 'Falhou. Número do setor desconectado.' })
  await expect(icon).toBeVisible()

  await icon.hover()
  await expect(readerPage.getByText('Número do setor desconectado.')).toBeVisible()
  await readerPage.mouse.move(0, 0)
  await expect(readerPage.getByText('Número do setor desconectado.')).toHaveCount(0)
  await icon.focus()
  await expect(readerPage.getByText('Número do setor desconectado.')).toBeVisible()
  await readerPage.keyboard.press('Escape')
  await readerContext.close()
})

test('envio que falha fica no balão, volta ao recarregar e reenvia o mesmo identificador', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const contactName = `Oto Falha ${unique().id}`
  const { phone: oto } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: oto,
    contactName,
    body: 'Olá',
  })

  await signIn(page, agent, userPassword)
  await assume(page, contactName, oto)
  const field = page.getByRole('textbox', { name: 'Mensagem' })
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  const ids: string[] = []
  let failNext = true
  await page.route('**/api/tickets/*/messages', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue()
      return
    }
    const { clientRequestId } = route.request().postDataJSON() as { clientRequestId: string }
    ids.push(clientRequestId)
    if (failNext) {
      failNext = false
      await new Promise((resolve) => setTimeout(resolve, 300))
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Não foi possível enviar agora.' }),
      })
      return
    }
    await route.continue()
  })

  await field.fill('Texto que não saiu')
  await field.press('Enter')
  await expect(field).toHaveValue('')
  const message = conversation
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({ hasText: 'Texto que não saiu' })
  await expect(message.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Falhou',
  )
  await expect(message.getByRole('button', { name: 'Reenviar' })).toHaveAccessibleName(
    'Reenviar. Não foi possível enviar agora.',
  )
  await expect(message.getByRole('button', { name: 'Reenviar' })).toBeVisible()

  await page.reload()
  await expect(message.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Falhou',
  )
  await expect(message.getByRole('button', { name: 'Reenviar' })).toBeVisible()
  await expect(field).toHaveValue('')

  await message.getByRole('button', { name: 'Reenviar' }).click()
  await expect(message.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
    { timeout: 15000 },
  )
  await expect.poll(() => ids.length).toBe(2)
  expect(ids[0]).toBe(ids[1])
  await expect(
    conversation.getByRole('listitem', { name: 'Mensagem enviada' }).filter({
      hasText: 'Texto que não saiu',
    }),
  ).toHaveCount(1)
})

test('envio interrompido ao recarregar volta como falha e reenvia o mesmo identificador', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const contactName = `Quim Interrompido ${unique().id}`
  const { phone: quim } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: quim,
    contactName,
    body: 'Olá',
  })

  await signIn(page, agent, userPassword)
  await assume(page, contactName, quim)
  const field = page.getByRole('textbox', { name: 'Mensagem' })
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  const ids: string[] = []
  await page.route('**/api/tickets/*/messages', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue()
      return
    }
    ids.push((route.request().postDataJSON() as { clientRequestId: string }).clientRequestId)
    await new Promise((resolve) => setTimeout(resolve, 3000))
    await route.continue()
  })

  await field.fill('Envio interrompido')
  await field.press('Enter')
  const message = conversation
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({ hasText: 'Envio interrompido' })
  await expect(message.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviando',
  )
  await page.reload()

  await expect(message.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Falhou',
  )
  await expect(message.getByRole('button', { name: 'Reenviar' })).toBeVisible()
  await expect(field).toHaveValue('')

  await message.getByRole('button', { name: 'Reenviar' }).click()
  await expect(message.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
    { timeout: 15000 },
  )
  await expect.poll(() => ids.length).toBe(2)
  expect(ids[0]).toBe(ids[1])
  await expect(
    conversation.getByRole('listitem', { name: 'Mensagem enviada' }).filter({
      hasText: 'Envio interrompido',
    }),
  ).toHaveCount(1)
})

test('dois envios iguais depois da recarga: o confirmado reconcilia e o não confirmado mantém o Reenviar', async ({
  page,
  request,
  baseURL,
}) => {
  test.slow()
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const contactName = `Nina Igual ${unique().id}`
  const { phone: nina } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: nina,
    contactName,
    body: 'Olá',
  })
  await signIn(page, agent, userPassword)
  await assume(page, contactName, nina)
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  const field = page.getByRole('textbox', { name: 'Mensagem' })
  const ticketId = Number(new URL(page.url()).pathname.split('/').pop())
  const sent = async () =>
    (
      (await (await page.request.get(`/api/tickets/${ticketId}/messages`)).json()) as {
        direction: string
        type: string
        body: string | null
      }[]
    ).filter(
      (message) =>
        message.direction === 'outbound' &&
        message.type === 'text' &&
        message.body?.includes('Mesmo texto'),
    )
  const providerSent = async () =>
    (
      (await (await page.request.get(`/api/test/messaging/sectors/${sector.id}/sent`)).json()) as {
        kind: string
        body?: string
      }[]
    ).filter((item) => item.kind === 'text' && item.body?.includes('Mesmo texto'))

  await phone(request, sector.id, 'hold')
  await field.fill('Mesmo texto')
  await field.press('Enter')
  await field.fill('Mesmo texto')
  await field.press('Enter')
  await expect.poll(async () => (await sent()).length).toBe(1)
  await expect(
    conversation.getByRole('listitem', { name: 'Mensagem enviada' }).filter({
      hasText: 'Mesmo texto',
    }),
  ).toHaveCount(2)
  await expect
    .poll(() =>
      page.evaluate(() => {
        const items: { body: string; status: string }[] = []
        for (const key of Object.keys(localStorage)) {
          if (!key.startsWith('message-outbox.')) continue
          items.push(...JSON.parse(localStorage.getItem(key) ?? '[]'))
        }
        return items.some((item) => item.body === 'Mesmo texto' && item.status === 'sending')
      }),
    )
    .toBe(true)

  await page.reload()
  const bubbles = conversation
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({ hasText: 'Mesmo texto' })
  await expect(
    bubbles.filter({
      has: page.locator('[data-slot="message-status"][aria-label="Enviando"]'),
    }),
  ).toHaveCount(1)
  await expect(bubbles).toHaveCount(2)
  const failed = bubbles.filter({
    has: page.locator('[data-slot="message-status"][aria-label="Falhou"]'),
  })
  await expect(failed).toHaveCount(1)

  await phone(request, sector.id, 'release')
  await expect(
    bubbles.filter({
      has: page.locator('[data-slot="message-status"][aria-label="Enviada"]'),
    }),
  ).toHaveCount(1)
  await expect.poll(async () => (await providerSent()).length).toBe(1)

  await failed.getByRole('button', { name: 'Reenviar' }).click()
  await expect(bubbles).toHaveCount(2)
  await expect(
    bubbles.filter({
      has: page.locator('[data-slot="message-status"][aria-label="Enviada"]'),
    }),
  ).toHaveCount(2)
  await expect.poll(async () => (await providerSent()).length).toBe(2)
  await expect.poll(async () => (await sent()).length).toBe(2)
})

test('resposta legada sem clientRequestId ainda mostra um único balão depois da confirmação', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const contactName = `Lia Legado ${unique().id}`
  const { phone: lia } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: lia,
    contactName,
    body: 'Olá',
  })
  await signIn(page, agent, userPassword)
  await assume(page, contactName, lia)
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  await page.route('**/api/tickets/*/messages', async (route) => {
    if (route.request().method() !== 'GET') {
      await route.continue()
      return
    }
    const response = await route.fetch()
    const messages = (await response.json()) as { clientRequestId?: string | null }[]
    for (const message of messages) delete message.clientRequestId
    await route.fulfill({ response, json: messages })
  })
  const input = page.getByRole('textbox', { name: 'Mensagem' })
  const sending = page.waitForRequest(
    (req) => req.url().endsWith('/messages') && req.method() === 'POST',
  )
  await input.fill('Resposta legada')
  await input.press('Enter')
  const { clientRequestId } = (await sending).postDataJSON() as { clientRequestId: string }
  const message = conversation
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({ hasText: 'Resposta legada' })
  await expect(message.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
  )
  await phone(request, sector.id, 'status', {
    status: 'delivered',
    externalMessageIds: [`fake-msg-${clientRequestId}`],
  })
  await expect(
    message.locator('[data-slot="message-status"][aria-label="Entregue"]').first(),
  ).toBeVisible()
  await expect(message).toHaveCount(1)
  await page.reload()
  const reloaded = page.getByRole('region', { name: 'Conversa', exact: true })
  await expect(
    reloaded
      .getByRole('listitem', { name: 'Mensagem enviada' })
      .filter({ hasText: 'Resposta legada' }),
  ).toHaveCount(1)
})

test('arquivo que espera a vez na fila sobrevive ao recarregar e reenvia o mesmo identificador', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const contactName = `Rita Anexo ${unique().id}`
  const { phone: rita } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: rita,
    contactName,
    body: 'Olá',
  })

  await signIn(page, agent, userPassword)
  await assume(page, contactName, rita)
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  const ids: string[] = []
  let hold = true
  await page.route('**/api/tickets/*/messages', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue()
      return
    }
    const contentType = route.request().headers()['content-type'] ?? ''
    ids.push(
      contentType.includes('application/json')
        ? (route.request().postDataJSON() as { clientRequestId: string }).clientRequestId
        : (route
            .request()
            .postData()
            ?.match(/name="clientRequestId"\r?\n\r?\n([^\r\n]+)/)?.[1] ?? ''),
    )
    if (hold) await new Promise((resolve) => setTimeout(resolve, 5000))
    await route.continue()
  })

  await page.getByRole('textbox', { name: 'Mensagem' }).fill('Texto que segura a fila')
  await page.getByRole('textbox', { name: 'Mensagem' }).press('Enter')
  await expect(
    conversation
      .getByRole('listitem', { name: 'Mensagem enviada' })
      .filter({ hasText: 'Texto que segura a fila' })
      .locator('[data-slot="message-status"]'),
  ).toHaveAttribute('aria-label', 'Enviando')

  const fileName = `anexo-fila-${unique().id}.pdf`
  await page.getByLabel('Arquivo para enviar').setInputFiles({
    name: fileName,
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7 anexo na fila'),
  })
  await page.getByRole('textbox', { name: 'Legenda do arquivo' }).fill('Anexo na fila')
  await page.getByRole('button', { name: 'Enviar mensagem' }).click()
  const queued = conversation
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({ hasText: fileName })
  await expect(queued.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviando',
  )
  expect(ids).toHaveLength(1)

  const stored = await page.evaluate(() => {
    const out: { requestId: string; kind: string; fileName?: string; status: string }[] = []
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith('message-outbox.')) continue
      out.push(...JSON.parse(localStorage.getItem(key) ?? '[]'))
    }
    return out
  })
  const storedFile = stored.find((item) => item.fileName === fileName)
  expect(storedFile?.kind).toBe('file')
  expect(storedFile?.status).toBe('sending')
  const requestId = storedFile!.requestId

  await expect
    .poll(async () => (await storedMediaKeys(page)).some((key) => key.endsWith(`.${requestId}`)))
    .toBe(true)

  hold = false
  await page.reload()

  await expect(queued.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Falhou',
  )
  await expect(queued.getByRole('button', { name: 'Reenviar' })).toBeVisible()
  await expect(queued.getByRole('button', { name: 'Reenviar' })).not.toHaveAccessibleName(
    /arquivo guardado não está mais disponível/,
  )

  await queued.getByRole('button', { name: 'Reenviar' }).click()
  await expect(queued.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
    { timeout: 15000 },
  )
  await expect.poll(() => ids.length).toBe(2)
  expect(ids[1]).toBe(requestId)
  await expect(
    conversation.getByRole('listitem', { name: 'Mensagem enviada' }).filter({ hasText: fileName }),
  ).toHaveCount(1)
})

test('excluir para mim o balão que falhou apaga o registro local sem chamar o servidor', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const contactName = `Pia Falha ${unique().id}`
  const { phone: pia } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: pia,
    contactName,
    body: 'Olá',
  })

  await signIn(page, agent, userPassword)
  await assume(page, contactName, pia)
  const field = page.getByRole('textbox', { name: 'Mensagem' })
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  let posts = 0
  await page.route('**/api/tickets/*/messages', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue()
      return
    }
    posts += 1
    await route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'Não foi possível enviar agora.' }),
    })
  })

  await field.fill('Registro que não chegou')
  await field.press('Enter')
  const message = conversation
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({ hasText: 'Registro que não chegou' })
  await expect(message.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Falhou',
  )
  await message.getByRole('button', { name: 'Ações da mensagem' }).click()
  await page.getByRole('menuitem', { name: 'Excluir' }).click()
  await page.getByRole('button', { name: 'Excluir para mim' }).click()
  await expect(message).toHaveCount(0)
  expect(posts).toBe(1)
  await page.reload()
  await expect(
    conversation.getByRole('listitem', { name: 'Mensagem enviada' }).filter({
      hasText: 'Registro que não chegou',
    }),
  ).toHaveCount(0)
})

async function assume(page: Page, contactName: string, phone: string) {
  await openQueued(page, contactName, phone)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toBeVisible()
}

test('rascunho da mensagem volta ao recarregar e ao trocar de chamado, e some ao enviar', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { id } = unique()
  const first = `Ana Rascunho ${id}`
  const second = `Bia Rascunho ${id}`
  const phones: Record<string, string> = {}
  for (const contactName of [first, second]) {
    const { phone: contactPhone } = unique()
    phones[contactName] = contactPhone
    await phone(request, sector.id, 'receive', {
      externalMessageId: `E2E-${unique().id}`,
      phone: contactPhone,
      contactName,
      body: 'Olá',
    })
  }

  await signIn(page, agent, userPassword)
  await assume(page, first, phones[first])
  const field = page.getByRole('textbox', { name: 'Mensagem' })
  const typed = 'Segue o balancete de outubro, com a planilha.'
  await field.fill(typed)

  await page.reload()
  await expect(field).toHaveValue(typed)
  expect(
    await field.evaluate((element) => {
      const input = element as HTMLTextAreaElement
      return (
        input.selectionStart === input.value.length && input.selectionEnd === input.value.length
      )
    }),
  ).toBe(true)

  await page.goto('/chamados')
  const queue = page.getByRole('region', { name: 'Fila, pendentes, em atendimento e histórico' })
  await queue.getByRole('button', { name: `Assumir chamado de ${second}` }).click()
  await expect(page.getByRole('heading', { name: second })).toBeVisible()
  await expect(field).toHaveValue('')
  await field.fill('Rascunho da Bia')
  const mine = page.getByRole('navigation', { name: 'Meus chamados' })
  await mine.getByRole('link', { name: new RegExp(first) }).click()
  await expect(page.getByRole('heading', { name: first })).toBeVisible()
  await expect(field).toHaveValue(typed)
  await mine.getByRole('link', { name: new RegExp(second) }).click()
  await expect(page.getByRole('heading', { name: second })).toBeVisible()
  await expect(field).toHaveValue('Rascunho da Bia')

  await field.press('Enter')
  await expect(
    page
      .getByRole('listitem', { name: 'Mensagem enviada' })
      .filter({ hasText: 'Rascunho da Bia' })
      .locator('[data-slot="message-status"]'),
  ).toHaveAttribute('aria-label', 'Enviada')
  await expect(field).toHaveValue('')
  await page.reload()
  await expect(field).toHaveValue('')

  await mine.getByRole('link', { name: new RegExp(first) }).click()
  await expect(field).toHaveValue(typed)
  await field.fill('')
  await page.reload()
  await expect(field).toHaveValue('')
  await mine.getByRole('link', { name: new RegExp(second) }).click()
  await expect(field).toHaveValue('')
})

test('sair da conta apaga os rascunhos do usuário', async ({ page, request, baseURL }) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const contactName = `Carla Rascunho ${unique().id}`
  const { phone: carla } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: carla,
    contactName,
    body: 'Olá',
  })

  await signIn(page, agent, userPassword)
  await assume(page, contactName, carla)
  await page.getByRole('textbox', { name: 'Mensagem' }).fill('Texto que não vai ao cliente')
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((key) => key.startsWith('message-draft.')),
    ),
  ).toHaveLength(1)

  await page.getByRole('button', { name: 'Configurações' }).click()
  await page.getByRole('menuitem', { name: 'Sair' }).click()
  await expect(page).toHaveURL(/\/login$/)
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((key) => key.startsWith('message-draft.')),
    ),
  ).toHaveLength(0)

  await signIn(page, agent, userPassword)
  await page
    .getByRole('navigation', { name: 'Meus chamados' })
    .getByRole('link', { name: contactName })
    .click()
  await expect(page.getByRole('heading', { name: contactName })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toHaveValue('')
})

test('sair da conta apaga os balões com falha do usuário', async ({ page, request, baseURL }) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const contactName = `Nina Falha ${unique().id}`
  const { phone: nina } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: nina,
    contactName,
    body: 'Olá',
  })

  await signIn(page, agent, userPassword)
  await assume(page, contactName, nina)
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  await page.route('**/api/tickets/*/messages', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue()
      return
    }
    await route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'Não foi possível enviar agora.' }),
    })
  })

  const field = page.getByRole('textbox', { name: 'Mensagem' })
  await field.fill('Texto que não saiu')
  await field.press('Enter')
  await expect(
    conversation
      .getByRole('listitem', { name: 'Mensagem enviada' })
      .filter({ hasText: 'Texto que não saiu' })
      .locator('[data-slot="message-status"]'),
  ).toHaveAttribute('aria-label', 'Falhou')

  const fileName = `falha-${unique().id}.pdf`
  await page.getByLabel('Arquivo para enviar').setInputFiles({
    name: fileName,
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7 balão com falha'),
  })
  await page.getByRole('textbox', { name: 'Legenda do arquivo' }).fill('Arquivo que não saiu')
  await page.getByRole('button', { name: 'Enviar mensagem' }).click()
  await expect(
    conversation
      .getByRole('listitem', { name: 'Mensagem enviada' })
      .filter({ hasText: fileName })
      .locator('[data-slot="message-status"]'),
  ).toHaveAttribute('aria-label', 'Falhou')

  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((key) => key.startsWith('message-outbox.')),
    ),
  ).toHaveLength(1)
  await expect.poll(async () => (await storedMediaKeys(page)).length).toBe(1)

  await page.getByRole('button', { name: 'Configurações' }).click()
  await page.getByRole('menuitem', { name: 'Sair' }).click()
  await expect(page).toHaveURL(/\/login$/)
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((key) => key.startsWith('message-outbox.')),
    ),
  ).toHaveLength(0)
  await expect.poll(async () => (await storedMediaKeys(page)).length).toBe(0)

  await signIn(page, agent, userPassword)
  await page
    .getByRole('navigation', { name: 'Meus chamados' })
    .getByRole('link', { name: contactName })
    .click()
  await expect(page.getByRole('heading', { name: contactName })).toBeVisible()
  await expect(
    page
      .getByRole('listitem', { name: 'Mensagem enviada' })
      .filter({ hasText: 'Texto que não saiu' }),
  ).toHaveCount(0)
})

test('transferir o chamado apaga os balões com falha dele', async ({ page, request, baseURL }) => {
  const { sector, agent } = await seedSector(baseURL!)
  const colleague = await seedColleague(baseURL!, sector.id)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const contactName = `Tito Falha ${unique().id}`
  const { phone: tito } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: tito,
    contactName,
    body: 'Olá',
  })

  await signIn(page, agent, userPassword)
  await assume(page, contactName, tito)
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  await page.route('**/api/tickets/*/messages', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue()
      return
    }
    await route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'Não foi possível enviar agora.' }),
    })
  })

  const field = page.getByRole('textbox', { name: 'Mensagem' })
  await field.fill('Transferido sem sair')
  await field.press('Enter')
  await expect(
    conversation
      .getByRole('listitem', { name: 'Mensagem enviada' })
      .filter({ hasText: 'Transferido sem sair' })
      .locator('[data-slot="message-status"]'),
  ).toHaveAttribute('aria-label', 'Falhou')

  const fileName = `transferido-${unique().id}.pdf`
  await page.getByLabel('Arquivo para enviar').setInputFiles({
    name: fileName,
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7 balão transferido'),
  })
  await page.getByRole('textbox', { name: 'Legenda do arquivo' }).fill('Arquivo transferido')
  await page.getByRole('button', { name: 'Enviar mensagem' }).click()
  await expect(
    conversation
      .getByRole('listitem', { name: 'Mensagem enviada' })
      .filter({ hasText: fileName })
      .locator('[data-slot="message-status"]'),
  ).toHaveAttribute('aria-label', 'Falhou')
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((key) => key.startsWith('message-outbox.')),
    ),
  ).toHaveLength(1)
  await expect.poll(async () => (await storedMediaKeys(page)).length).toBe(1)

  await chooseAction(page, 'Transferir')
  const sheet = page.getByRole('dialog', { name: 'Transferir chamado' })
  await sheet.getByRole('combobox', { name: 'Transferir para' }).click()
  await page.getByRole('option', { name: new RegExp(`^${colleague.name} · Atendente`) }).click()
  await sheet.getByRole('button', { name: 'Transferir' }).click()
  await expect(page.getByText('Chamado transferido')).toBeVisible()

  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((key) => key.startsWith('message-outbox.')),
    ),
  ).toHaveLength(0)
  await expect.poll(async () => (await storedMediaKeys(page)).length).toBe(0)
})

test('sem acesso ao armazenamento do navegador, a tela funciona e não há rascunho', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const contactName = `Duda Rascunho ${unique().id}`
  const { phone: duda } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: duda,
    contactName,
    body: 'Olá',
  })

  await page.addInitScript(() => {
    const blocked = () => {
      throw new DOMException('Armazenamento bloqueado', 'SecurityError')
    }
    Storage.prototype.getItem = blocked
    Storage.prototype.setItem = blocked
    Storage.prototype.removeItem = blocked
    Storage.prototype.clear = blocked
  })

  await signIn(page, agent, userPassword)
  await assume(page, contactName, duda)
  const field = page.getByRole('textbox', { name: 'Mensagem' })
  await field.fill('Mensagem sem rascunho')
  await field.press('Enter')
  await expect(
    page
      .getByRole('listitem', { name: 'Mensagem enviada' })
      .filter({ hasText: 'Mensagem sem rascunho' })
      .locator('[data-slot="message-status"]'),
  ).toHaveAttribute('aria-label', 'Enviada')
  await expect(page.getByText('Não foi possível')).toHaveCount(0)

  await page.reload()
  await expect(field).toHaveValue('')
})

test('rascunho do outro chamado continua ao enviar e trocar de chamado em seguida', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { id } = unique()
  const first = `Elis Rascunho ${id}`
  const second = `Fabio Rascunho ${id}`
  const phones: Record<string, string> = {}
  for (const contactName of [first, second]) {
    const { phone: contactPhone } = unique()
    phones[contactName] = contactPhone
    await phone(request, sector.id, 'receive', {
      externalMessageId: `E2E-${unique().id}`,
      phone: contactPhone,
      contactName,
      body: 'Olá',
    })
  }

  await signIn(page, agent, userPassword)
  const field = page.getByRole('textbox', { name: 'Mensagem' })
  const mine = page.getByRole('navigation', { name: 'Meus chamados' })
  const open = async (contactName: string) => {
    await mine.getByRole('link', { name: new RegExp(contactName) }).click()
    await expect(page.getByRole('heading', { name: contactName })).toBeVisible()
  }

  await assume(page, first, phones[first])
  await field.fill('Rascunho da Elis')
  await page.goto('/chamados')
  const queue = page.getByRole('region', { name: 'Fila, pendentes, em atendimento e histórico' })
  await queue.getByRole('button', { name: `Assumir chamado de ${second}` }).click()
  await expect(page.getByRole('heading', { name: second })).toBeVisible()
  await field.fill('Rascunho do Fabio')

  await page.route('**/api/tickets/*/messages', async (route) => {
    if (route.request().method() === 'POST') {
      await new Promise((resolve) => setTimeout(resolve, 1500))
    }
    await route.continue()
  })
  await open(first)
  await expect(field).toHaveValue('Rascunho da Elis')
  const sent = page.waitForResponse(
    (response) => response.request().method() === 'POST' && response.url().includes('/messages'),
  )
  await field.press('Enter')
  await open(second)
  await sent

  await expect
    .poll(() =>
      page.evaluate(() =>
        Object.keys(localStorage).filter((key) => key.startsWith('message-draft.')),
      ),
    )
    .toHaveLength(1)
  await expect(field).toHaveValue('Rascunho do Fabio')
  await page.reload()
  await expect(field).toHaveValue('Rascunho do Fabio')
  await open(first)
  await expect(field).toHaveValue('')
})

test('arquivo anexado não passa para o chamado novo ao enviar e trocar em seguida', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { id } = unique()
  const first = `Gil Rascunho ${id}`
  const second = `Hana Rascunho ${id}`
  const phones: Record<string, string> = {}
  for (const contactName of [first, second]) {
    const { phone: contactPhone } = unique()
    phones[contactName] = contactPhone
    await phone(request, sector.id, 'receive', {
      externalMessageId: `E2E-${unique().id}`,
      phone: contactPhone,
      contactName,
      body: 'Olá',
    })
  }

  await signIn(page, agent, userPassword)
  const mine = page.getByRole('navigation', { name: 'Meus chamados' })
  const open = async (contactName: string) => {
    await mine.getByRole('link', { name: new RegExp(contactName) }).click()
    await expect(page.getByRole('heading', { name: contactName })).toBeVisible()
  }
  const fileName = `balancete-${id}.pdf`

  await assume(page, first, phones[first])
  await assume(page, second, phones[second])
  await open(first)
  await page.getByLabel('Arquivo para enviar').setInputFiles({
    name: fileName,
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7 rascunho'),
  })
  await expect(page.getByRole('textbox', { name: 'Legenda do arquivo' })).toBeVisible()

  await page.route('**/api/tickets/*/messages', async (route) => {
    if (route.request().method() === 'POST') {
      await new Promise((resolve) => setTimeout(resolve, 1500))
    }
    await route.continue()
  })
  const sent = page.waitForResponse(
    (response) => response.request().method() === 'POST' && response.url().includes('/messages'),
  )
  await page.getByRole('textbox', { name: 'Legenda do arquivo' }).press('Enter')
  await open(second)
  await sent

  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Legenda do arquivo' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Remover arquivo' })).toHaveCount(0)

  await open(first)
  await expect(
    page.getByRole('listitem', { name: 'Mensagem enviada' }).filter({ hasText: fileName }),
  ).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toHaveValue('')
})

test('sair do chamado antes da confirmação apaga o rascunho enviado', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const contactName = `Iara Rascunho ${unique().id}`
  const { phone: iara } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: iara,
    contactName,
    body: 'Olá',
  })

  await signIn(page, agent, userPassword)
  await assume(page, contactName, iara)
  const field = page.getByRole('textbox', { name: 'Mensagem' })
  await field.fill('Mensagem que sai da tela')

  await page.route('**/api/tickets/*/messages', async (route) => {
    if (route.request().method() === 'POST') {
      await new Promise((resolve) => setTimeout(resolve, 1500))
    }
    await route.continue()
  })
  const sent = page.waitForResponse(
    (response) => response.request().method() === 'POST' && response.url().includes('/messages'),
  )
  await field.press('Enter')
  await page.getByRole('link', { name: 'Atendimentos', exact: true }).click()
  await sent

  await expect
    .poll(() =>
      page.evaluate(() =>
        Object.keys(localStorage).filter((key) => key.startsWith('message-draft.')),
      ),
    )
    .toHaveLength(0)

  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  await page
    .getByRole('navigation', { name: 'Meus chamados' })
    .getByRole('link', { name: new RegExp(contactName) })
    .click()
  await expect(page.getByRole('heading', { name: contactName })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toHaveValue('')
  await page.reload()
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toHaveValue('')
})

test('sair e voltar ao chamado antes da confirmação não traz o texto enviado de volta', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const contactName = `Joana Rascunho ${unique().id}`
  const { phone: joana } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: joana,
    contactName,
    body: 'Olá',
  })

  await signIn(page, agent, userPassword)
  await assume(page, contactName, joana)
  const field = page.getByRole('textbox', { name: 'Mensagem' })
  const mine = page.getByRole('navigation', { name: 'Meus chamados' })
  const drafts = () =>
    page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith('message-draft.')))
  await field.fill('Mensagem que já saiu')

  await page.route('**/api/tickets/*/messages', async (route) => {
    if (route.request().method() === 'POST') {
      await new Promise((resolve) => setTimeout(resolve, 3000))
    }
    await route.continue()
  })
  const sent = page.waitForResponse(
    (response) => response.request().method() === 'POST' && response.url().includes('/messages'),
  )
  await field.press('Enter')
  await expect.poll(drafts).toHaveLength(0)
  await page.getByRole('link', { name: 'Atendimentos', exact: true }).click()
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  await mine.getByRole('link', { name: new RegExp(contactName) }).click()
  await expect(page.getByRole('heading', { name: contactName })).toBeVisible()
  await expect(field).toHaveValue('')
  await sent
  await expect(field).toHaveValue('')
  await page.reload()
  await expect(field).toHaveValue('')
})

test('envio que falha não devolve o texto e o balão fica no chamado', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const contactName = `Kaique Rascunho ${unique().id}`
  const { phone: kaique } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: kaique,
    contactName,
    body: 'Olá',
  })

  await signIn(page, agent, userPassword)
  await assume(page, contactName, kaique)
  const field = page.getByRole('textbox', { name: 'Mensagem' })
  const mine = page.getByRole('navigation', { name: 'Meus chamados' })
  const drafts = () =>
    page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith('message-draft.')))

  await page.route('**/api/tickets/*/messages', async (route) => {
    if (route.request().method() === 'POST') {
      await new Promise((resolve) => setTimeout(resolve, 500))
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Não foi possível enviar agora.' }),
      })
      return
    }
    await route.continue()
  })
  await field.fill('Texto que não saiu')
  await field.press('Enter')
  await expect(field).toHaveValue('')
  const failed = page
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({ hasText: 'Texto que não saiu' })
  await expect(failed.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Falhou',
  )
  await expect(failed.getByRole('button', { name: 'Reenviar' })).toHaveAccessibleName(
    'Reenviar. Não foi possível enviar agora.',
  )
  await expect(failed.getByRole('button', { name: 'Reenviar' })).toBeVisible()
  await expect.poll(drafts).toHaveLength(0)
  await page.getByRole('link', { name: 'Atendimentos', exact: true }).click()
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  await mine.getByRole('link', { name: new RegExp(contactName) }).click()
  await expect(page.getByRole('heading', { name: contactName })).toBeVisible()
  await expect(field).toHaveValue('')
  await expect(failed.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Falhou',
  )
  await expect(failed.getByRole('button', { name: 'Reenviar' })).toBeVisible()
})

test('falha de envio de outro chamado não aparece no chamado aberto', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { id } = unique()
  const first = `Nara Rascunho ${id}`
  const second = `Otavio Rascunho ${id}`
  const phones: Record<string, string> = {}
  for (const contactName of [first, second]) {
    const { phone: contactPhone } = unique()
    phones[contactName] = contactPhone
    await phone(request, sector.id, 'receive', {
      externalMessageId: `E2E-${unique().id}`,
      phone: contactPhone,
      contactName,
      body: 'Olá',
    })
  }

  await signIn(page, agent, userPassword)
  const mine = page.getByRole('navigation', { name: 'Meus chamados' })
  const open = async (contactName: string) => {
    await mine.getByRole('link', { name: new RegExp(contactName) }).click()
    await expect(page.getByRole('heading', { name: contactName })).toBeVisible()
  }
  const field = page.getByRole('textbox', { name: 'Mensagem' })
  const drafts = () =>
    page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith('message-draft.')))

  await assume(page, first, phones[first])
  await assume(page, second, phones[second])
  await open(first)
  await field.fill('Mensagem do chamado que falha')

  await page.route('**/api/tickets/*/messages', async (route) => {
    if (route.request().method() === 'POST') {
      await new Promise((resolve) => setTimeout(resolve, 1000))
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Não foi possível enviar agora.' }),
      })
      return
    }
    await route.continue()
  })
  const failedResponse = page.waitForResponse(
    (response) => response.request().method() === 'POST' && response.url().includes('/messages'),
  )
  await field.press('Enter')
  await open(second)
  await failedResponse

  await expect.poll(drafts).toHaveLength(0)
  await expect(
    page
      .getByRole('listitem', { name: 'Mensagem enviada' })
      .filter({ has: page.locator('[data-slot="message-status"][aria-label^="Falhou"]') }),
  ).toHaveCount(0)
  await expect(field).toHaveValue('')

  await open(first)
  const failed = page
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({ hasText: 'Mensagem do chamado que falha' })
  await expect(failed.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Falhou',
  )
  await expect(failed.getByRole('button', { name: 'Reenviar' })).toHaveAccessibleName(
    'Reenviar. Não foi possível enviar agora.',
  )
  await expect(failed.getByRole('button', { name: 'Reenviar' })).toBeVisible()
  await expect(field).toHaveValue('')
})

test('gravação de áudio em andamento não passa para o chamado novo', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { id } = unique()
  const first = `Lara Rascunho ${id}`
  const second = `Murilo Rascunho ${id}`
  const phones: Record<string, string> = {}
  for (const contactName of [first, second]) {
    const { phone: contactPhone } = unique()
    phones[contactName] = contactPhone
    await phone(request, sector.id, 'receive', {
      externalMessageId: `E2E-${unique().id}`,
      phone: contactPhone,
      contactName,
      body: 'Olá',
    })
  }

  await signIn(page, agent, userPassword)
  const mine = page.getByRole('navigation', { name: 'Meus chamados' })
  const open = async (contactName: string) => {
    await mine.getByRole('link', { name: new RegExp(contactName) }).click()
    await expect(page.getByRole('heading', { name: contactName })).toBeVisible()
  }
  await assume(page, first, phones[first])
  await assume(page, second, phones[second])
  await open(first)
  await page.getByRole('button', { name: 'Gravar áudio' }).click()
  await expect(page.getByRole('status', { name: 'Gravação de áudio' })).toContainText('Gravando')

  await open(second)
  await expect(page.getByRole('status', { name: 'Gravação de áudio' })).toHaveCount(0)
  await expect(page.getByLabel('Áudio gravado')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Gravar áudio' })).toBeVisible()

  await page.getByRole('button', { name: 'Gravar áudio' }).click()
  await page.waitForTimeout(1200)
  await page.getByRole('button', { name: 'Concluir gravação' }).click()
  await expect(page.getByLabel('Áudio gravado')).toBeVisible()
  await page.getByRole('button', { name: 'Descartar áudio' }).click()
  await expect(page.getByLabel('Áudio gravado')).toHaveCount(0)
})
