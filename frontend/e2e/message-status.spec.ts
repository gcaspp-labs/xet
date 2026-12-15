import { randomUUID } from 'node:crypto'
import {
  expect,
  request as apiRequest,
  type APIRequestContext,
  type Locator,
  type Page,
  type Route,
} from '@playwright/test'
import {
  admin,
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

const png =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
const webp = 'UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA='
const failureReason = 'Número do setor desconectado.'

const conversationOf = (page: Page) => page.getByRole('region', { name: 'Conversa', exact: true })
const outboundOf = (page: Page) =>
  conversationOf(page).getByRole('listitem', { name: 'Mensagem enviada' })
const statusMark = (bubble: Locator) => bubble.locator('[data-slot="message-status"]')
const bubbleOf = (page: Page, label: string) =>
  outboundOf(page).filter({
    has: page.locator(`[data-slot="message-status"][aria-label="${label}"]`),
  })

async function connectSector(baseURL: string, sectorId: number) {
  const api = await apiRequest.newContext({ baseURL })
  ok(await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } }))
  ok(await api.post(`/api/sectors/${sectorId}/connection`))
  await api.dispose()
}

async function phone(request: APIRequestContext, sectorId: number, action: string, data?: object) {
  ok(
    await request.post(`/api/test/messaging/sectors/${sectorId}/${action}`, {
      data,
    }),
  )
}

async function apiAs(baseURL: string, email: string) {
  const api = await apiRequest.newContext({ baseURL })
  ok(await api.post('/api/auth/login', { data: { email, password: userPassword } }))
  return api
}

async function sendText(page: Page, body: string) {
  const sent = page.waitForRequest(
    (req) => req.url().endsWith('/messages') && req.method() === 'POST',
  )
  await page.getByRole('textbox', { name: 'Mensagem' }).fill(body)
  await page.getByRole('textbox', { name: 'Mensagem' }).press('Enter')
  const { clientRequestId } = (await sent).postDataJSON() as { clientRequestId: string }
  return clientRequestId
}

async function assume(page: Page, contactName: string, contactPhone: string) {
  await openQueued(page, contactName, contactPhone)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toBeVisible()
}

async function openOwnTicket(page: Page, request: APIRequestContext, baseURL: string) {
  const { sector, agent } = await seedSector(baseURL)
  await connectSector(baseURL, sector.id)
  await phone(request, sector.id, 'pair')
  const { id, phone: contactPhone } = unique()
  const contactName = `Clara Status ${id}`
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-STATUS-${id}`,
    phone: contactPhone,
    contactName,
    body: 'Olá',
  })
  await signIn(page, agent, userPassword)
  await assume(page, contactName, contactPhone)
  return { sector, agent, contactName, contactPhone }
}

test('situação de entrega aparece como ícone ao lado da hora, com nome acessível e tooltip, nos cinco estados', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  const { sector, agent } = await openOwnTicket(page, request, baseURL!)

  const received = conversationOf(page).getByRole('listitem', { name: 'Mensagem recebida' })
  await expect(received).toHaveCount(1)
  await expect(statusMark(received)).toHaveCount(0)
  const receivedTime = received.locator('span.mono-num.caption')
  await expect(receivedTime).toBeVisible()
  const receivedBox = await received.locator('[data-slot="message-bubble"]').boundingBox()
  const timeBox = await receivedTime.boundingBox()
  expect(receivedBox).not.toBeNull()
  expect(timeBox).not.toBeNull()
  const timeRightGap = receivedBox!.x + receivedBox!.width - (timeBox!.x + timeBox!.width)
  expect(timeRightGap).toBeGreaterThan(0)
  expect(timeRightGap).toBeLessThan(20)

  const body = 'Pode deixar, já verifico.'
  await phone(request, sector.id, 'drop')
  await sendText(page, body)
  await expect(bubbleOf(page, 'Falhou')).toHaveCount(1)

  await connectSector(baseURL!, sector.id)
  await sendText(page, body)
  await expect(bubbleOf(page, 'Enviada')).toHaveCount(1)

  const deliveredId = await sendText(page, body)
  await expect(bubbleOf(page, 'Enviada')).toHaveCount(2)
  await phone(request, sector.id, 'status', {
    status: 'delivered',
    externalMessageIds: [`fake-msg-${deliveredId}`],
  })
  await expect(bubbleOf(page, 'Entregue')).toHaveCount(1)

  const readId = await sendText(page, body)
  await expect(bubbleOf(page, 'Enviada')).toHaveCount(2)
  await phone(request, sector.id, 'status', {
    status: 'read',
    externalMessageIds: [`fake-msg-${readId}`],
  })
  await expect(bubbleOf(page, 'Lida')).toHaveCount(1)

  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const holdPost = async (route: Route) => {
    if (route.request().method() !== 'POST') {
      await route.continue()
      return
    }
    await gate
    await route.continue()
  }
  await page.route('**/api/tickets/*/messages', holdPost)
  await page.getByRole('textbox', { name: 'Mensagem' }).fill(body)
  await page.getByRole('textbox', { name: 'Mensagem' }).press('Enter')
  await expect(bubbleOf(page, 'Enviando')).toHaveCount(1)

  const expected = [
    { label: 'Enviando', icon: 'lucide-clock', tone: /text-primary-foreground\/70/ },
    { label: 'Enviada', icon: 'lucide-check', tone: /text-primary-foreground\/70/ },
    { label: 'Entregue', icon: 'lucide-check-check', tone: /text-primary-foreground\/70/ },
    { label: 'Lida', icon: 'lucide-check-check', tone: /text-success-soft/ },
    { label: 'Falhou', icon: 'lucide-circle-alert', tone: /text-danger/ },
  ]
  const boxes: { label: string; width: number; height: number; markRightGap: number }[] = []

  for (const { label, icon, tone } of expected) {
    const bubble = bubbleOf(page, label)
    await expect(bubble).toHaveCount(1)
    const mark = statusMark(bubble)
    await expect(mark).toHaveAttribute('role', 'img')
    await expect(mark).toHaveAttribute('data-slot', 'message-status')
    await expect(mark).toHaveAttribute('aria-label', label)
    await expect(mark).toHaveClass(tone)
    await expect(mark).toHaveClass(
      label === 'Falhou' ? /outline-focus/ : /outline-primary-foreground/,
    )
    await expect(mark).toHaveAttribute('tabindex', '0')
    const svg = mark.locator('svg')
    await expect(svg).toHaveClass(new RegExp(`\\b${icon}\\b`))
    await expect(svg).toHaveAttribute('stroke-width', '1.7')
    const markBox = await mark.boundingBox()
    expect(markBox).not.toBeNull()
    expect(markBox!.width).toBeGreaterThanOrEqual(14.5)
    expect(markBox!.width).toBeLessThanOrEqual(15.5)
    expect(markBox!.height).toBeGreaterThanOrEqual(14.5)
    expect(markBox!.height).toBeLessThanOrEqual(15.5)
    for (const text of ['Enviando', 'Enviada', 'Entregue', 'Lida', 'Falhou']) {
      await expect(bubble).not.toContainText(text)
    }
    const bubbleBox = await bubble.locator('[data-slot="message-bubble"]').boundingBox()
    expect(bubbleBox).not.toBeNull()
    boxes.push({
      label,
      width: bubbleBox!.width,
      height: bubbleBox!.height,
      markRightGap: bubbleBox!.x + bubbleBox!.width - (markBox!.x + markBox!.width),
    })
  }

  const first = boxes[0]
  for (const box of boxes) {
    expect(Math.abs(box.width - first.width)).toBeLessThanOrEqual(1)
    expect(Math.abs(box.height - first.height)).toBeLessThanOrEqual(1)
    expect(Math.abs(box.markRightGap - first.markRightGap)).toBeLessThanOrEqual(1)
    expect(box.markRightGap).toBeGreaterThan(0)
    expect(box.markRightGap).toBeLessThan(20)
  }

  const failedBubble = bubbleOf(page, 'Falhou')
  await expect(failedBubble.locator('[data-slot="message-bubble"]')).toHaveAttribute(
    'data-state',
    'failed',
  )
  await expect(failedBubble.locator('[data-slot="message-bubble"]')).toHaveClass(/border-danger/)
  await expect(failedBubble.locator('[data-slot="message-bubble"]')).toHaveClass(/bg-danger-soft/)
  const retry = failedBubble.getByRole('button', { name: 'Reenviar' })
  await expect(retry).toHaveAccessibleName(`Reenviar. ${failureReason}`)
  await retry.hover()
  await expect(page.getByText(`${failureReason} Toque para reenviar.`)).toBeVisible()
  await page.mouse.move(0, 0)

  for (const { label } of expected) {
    const mark = statusMark(bubbleOf(page, label))
    await mark.hover()
    await expect(page.getByText(label, { exact: true })).toBeVisible()
    await page.mouse.move(0, 0)
    await expect(page.getByText(label, { exact: true })).toHaveCount(0)
  }

  const lidaMark = statusMark(bubbleOf(page, 'Lida'))
  await lidaMark.focus()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Shift+Tab')
  await expect(lidaMark).toBeFocused()
  await expect(page.getByText('Lida', { exact: true })).toBeVisible()
  const outline = await lidaMark.evaluate((element) => {
    const style = getComputedStyle(element)
    return {
      width: style.outlineWidth,
      offset: style.outlineOffset,
      style: style.outlineStyle,
    }
  })
  expect(outline.width).toBe('2px')
  expect(outline.offset).toBe('2px')
  expect(outline.style).toBe('solid')
  await page.keyboard.press('Escape')

  const ticketUrl = page.url()
  release()
  await page.unroute('**/api/tickets/*/messages', holdPost)
  await expect(bubbleOf(page, 'Enviando')).toHaveCount(0)

  const touchContext = await browser.newContext({
    hasTouch: true,
    viewport: { width: 390, height: 844 },
  })
  const touchPage = await touchContext.newPage()
  await signIn(touchPage, agent, userPassword)
  await touchPage.goto(ticketUrl)
  const touchEntregue = touchPage
    .getByRole('region', { name: 'Conversa', exact: true })
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({
      has: touchPage.locator('[data-slot="message-status"][aria-label="Entregue"]'),
    })
  await expect(touchEntregue).toHaveCount(1)
  await statusMark(touchEntregue).tap()
  await expect(touchPage.getByText('Entregue', { exact: true })).toBeVisible()
  await expect(touchPage.getByText('Entregue', { exact: true })).toHaveCount(0, {
    timeout: 5000,
  })
  await touchContext.close()

  for (const { theme, contrast } of [
    { theme: 'light', contrast: '' },
    { theme: 'dark', contrast: '' },
    { theme: 'light', contrast: 'high' },
    { theme: 'dark', contrast: 'high' },
  ]) {
    await page.evaluate(
      ({ theme, contrast }) => {
        localStorage.setItem('theme', theme)
        if (contrast) localStorage.setItem('contrast', contrast)
        else localStorage.removeItem('contrast')
      },
      { theme, contrast },
    )
    await page.reload()
    await expect(outboundOf(page)).toHaveCount(5)
    const colorOf = (label: string) =>
      statusMark(bubbleOf(page, label).first()).evaluate(
        (element) => getComputedStyle(element).color,
      )
    const sentColor = await colorOf('Enviada')
    const deliveredColor = await colorOf('Entregue')
    const readColor = await colorOf('Lida')
    const failedColor = await colorOf('Falhou')
    for (const color of [sentColor, deliveredColor, readColor, failedColor]) {
      expect(color).not.toBe('rgba(0, 0, 0, 0)')
      expect(color).not.toBe('transparent')
    }
    expect(deliveredColor).toBe(sentColor)
    expect(readColor).not.toBe(sentColor)
    expect(failedColor).not.toBe(sentColor)
    await expect(statusMark(bubbleOf(page, 'Lida').first())).toBeVisible()
    await expect(statusMark(bubbleOf(page, 'Falhou').first())).toBeVisible()
  }
})

test('falha mostra o alerta com o motivo no nome acessível e no tooltip, com e sem Reenviar', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  const { sector } = await openOwnTicket(page, request, baseURL!)

  await phone(request, sector.id, 'drop')
  await sendText(page, 'Mensagem que falhou')
  const failed = outboundOf(page).filter({ hasText: 'Mensagem que falhou' })
  await expect(statusMark(failed)).toHaveAttribute('aria-label', 'Falhou')
  const failedBubble = failed.locator('[data-slot="message-bubble"]')
  await expect(failedBubble).toHaveClass(/border-danger/)
  await expect(failedBubble).toHaveClass(/bg-danger-soft/)
  await expect(failed).not.toContainText(failureReason)
  const mark = statusMark(failed)
  await expect(mark).toHaveClass(/text-danger/)
  await expect(mark).toHaveClass(/outline-focus/)
  await expect(mark.locator('svg')).toHaveClass(/\blucide-circle-alert\b/)
  await mark.hover()
  await expect(page.getByText('Falhou', { exact: true })).toBeVisible()
  await page.mouse.move(0, 0)
  const retry = failed.getByRole('button', { name: 'Reenviar' })
  await expect(retry).toBeVisible()
  await expect(retry).toHaveAccessibleName(`Reenviar. ${failureReason}`)
  await retry.hover()
  await expect(page.getByText(`${failureReason} Toque para reenviar.`)).toBeVisible()
  await page.mouse.move(0, 0)

  const ticketUrl = page.url()
  const admins = await apiRequest.newContext({ baseURL })
  ok(
    await admins.post('/api/auth/login', {
      data: { email: admin.email, password: admin.password },
    }),
  )
  const { id } = unique()
  const colleagueEmail = `leitor.${id}@e2e.test`
  ok(
    await admins.post('/api/users', {
      data: {
        name: `Leitor ${id}`,
        email: colleagueEmail,
        role: 'agent',
        sectorId: sector.id,
        password: userPassword,
      },
    }),
  )
  await admins.dispose()

  const readerContext = await browser.newContext()
  const readerPage = await readerContext.newPage()
  await signIn(readerPage, colleagueEmail, userPassword)
  await readerPage.goto(ticketUrl)
  const readerConversation = conversationOf(readerPage)
  const readerBubble = readerConversation
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({ hasText: 'Mensagem que falhou' })
  await expect(readerBubble.getByRole('button', { name: 'Reenviar' })).toHaveCount(0)
  await expect(readerBubble).not.toContainText(failureReason)
  const readerIcon = statusMark(readerBubble)
  await expect(readerIcon).toHaveAttribute('role', 'img')
  await expect(readerIcon).toHaveAttribute('aria-label', `Falhou. ${failureReason}`)
  await expect(readerIcon).toHaveClass(/text-danger/)
  await expect(readerIcon).toHaveClass(/outline-focus/)
  await expect(readerIcon.locator('svg')).toHaveClass(/\blucide-circle-alert\b/)
  await readerIcon.hover()
  await expect(readerPage.getByText(failureReason)).toBeVisible()
  await readerPage.mouse.move(0, 0)
  await expect(readerPage.getByText(failureReason)).toHaveCount(0)
  await readerIcon.focus()
  await readerPage.keyboard.press('Tab')
  await readerPage.keyboard.press('Shift+Tab')
  await expect(readerIcon).toBeFocused()
  await expect(readerPage.getByText(failureReason)).toBeVisible()
  await readerPage.keyboard.press('Escape')
  await readerContext.close()
})

test('ficha só de leitura de Atendimentos usa o mesmo balão, ícones e alerta sem Reenviar', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const { id, phone: contactPhone } = unique()
  const contactName = `Nina ${id}`
  const [organization] = await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name: contactName, phone: contactPhone, organization: 0, sector: sector.id }],
  )
  const admins = await apiRequest.newContext({ baseURL })
  ok(
    await admins.post('/api/auth/login', {
      data: { email: admin.email, password: admin.password },
    }),
  )
  ok(await admins.post(`/api/sectors/${sector.id}/connection`))
  ok(await admins.post(`/api/test/messaging/sectors/${sector.id}/pair`))
  const module = await json<{ id: number }>(
    await admins.post(`/api/sectors/${sector.id}/modules`, { data: { name: `Folha ${id}` } }),
  )
  await admins.dispose()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-ATD-${id}`,
    phone: contactPhone,
    contactName,
    body: 'Mensagem recebida',
  })

  const api = await apiAs(baseURL!, agent)
  const [ticket] = await json<{ id: number }[]>(await api.get(`/api/sectors/${sector.id}/tickets`))
  ok(await api.post(`/api/tickets/${ticket.id}/assign`))

  const readRequest = randomUUID()
  ok(
    await api.post(`/api/tickets/${ticket.id}/messages`, {
      data: { clientRequestId: readRequest, body: 'Mensagem lida' },
    }),
  )
  await phone(request, sector.id, 'status', {
    status: 'read',
    externalMessageIds: [`fake-msg-${readRequest}`],
  })

  const changesRequest = randomUUID()
  const changesMessage = await json<{ id: number }>(
    await api.post(`/api/tickets/${ticket.id}/messages`, {
      data: { clientRequestId: changesRequest, body: 'Mensagem editada' },
    }),
  )
  ok(
    await api.post(`/api/messages/${changesMessage.id}/edit`, {
      data: { clientRequestId: randomUUID(), body: 'Mensagem editada de novo' },
    }),
  )
  ok(
    await api.post(`/api/messages/${changesMessage.id}/delete`, {
      data: { clientRequestId: randomUUID(), scope: 'local' },
    }),
  )

  await phone(request, sector.id, 'drop')
  const failedRequest = randomUUID()
  const failedMessage = await json<{ id: number; status: string; failureReason: string }>(
    await api.post(`/api/tickets/${ticket.id}/messages`, {
      data: { clientRequestId: failedRequest, body: 'Mensagem que falhou' },
    }),
  )
  expect(failedMessage.status).toBe('failed')
  expect(failedMessage.failureReason).toBe(failureReason)
  ok(
    await api.post(`/api/tickets/${ticket.id}/close`, {
      data: {
        subject: 'Contracheque',
        resolution: 'Enviada a segunda via.',
        moduleIds: [module.id],
        organizationId: organization.id,
      },
    }),
  )
  await api.dispose()

  await signIn(page, agent, userPassword)
  await page.goto(`/atendimentos/${ticket.id}`)
  const conversation = conversationOf(page)
  await expect(conversation).toContainText('Só leitura.')

  const received = conversation.getByRole('listitem', { name: 'Mensagem recebida' })
  await expect(received).toHaveCount(1)
  await expect(statusMark(received)).toHaveCount(0)
  const receivedTime = received.locator('span.mono-num.caption')
  await expect(receivedTime).toBeVisible()
  const receivedBox = await received.locator('[data-slot="message-bubble"]').boundingBox()
  const timeBox = await receivedTime.boundingBox()
  expect(receivedBox).not.toBeNull()
  expect(timeBox).not.toBeNull()
  const timeRightGap = receivedBox!.x + receivedBox!.width - (timeBox!.x + timeBox!.width)
  expect(timeRightGap).toBeGreaterThan(0)
  expect(timeRightGap).toBeLessThan(20)

  const lida = outboundOf(page).filter({ hasText: 'Mensagem lida' })
  await expect(lida.locator('[data-slot="message-bubble"]')).toHaveClass(/border-primary/)
  await expect(lida.locator('[data-slot="message-bubble"]')).toHaveClass(/bg-primary/)
  await expect(statusMark(lida)).toHaveAttribute('aria-label', 'Lida')
  await expect(statusMark(lida)).toHaveClass(/text-success-soft/)
  await expect(statusMark(lida).locator('svg')).toHaveClass(/\blucide-check-check\b/)
  await statusMark(lida).hover()
  await expect(page.getByText('Lida', { exact: true })).toBeVisible()
  await page.mouse.move(0, 0)

  const edited = outboundOf(page).filter({ hasText: 'Mensagem editada de novo' })
  await expect(statusMark(edited)).toHaveAttribute('aria-label', 'Enviada')
  await expect(edited).toContainText('· Editada')
  await expect(edited).toContainText('· Excluída')
  await expect(edited.getByRole('button', { name: 'Ver versões e exclusão' })).toBeVisible()

  const failed = outboundOf(page).filter({ hasText: 'Mensagem que falhou' })
  await expect(failed.getByRole('button', { name: 'Reenviar' })).toHaveCount(0)
  await expect(failed).not.toContainText(failureReason)
  await expect(failed.locator('[data-slot="message-bubble"]')).toHaveAttribute(
    'data-state',
    'failed',
  )
  await expect(failed.locator('[data-slot="message-bubble"]')).toHaveClass(/border-danger/)
  await expect(failed.locator('[data-slot="message-bubble"]')).toHaveClass(/bg-danger-soft/)
  const failedIcon = statusMark(failed)
  await expect(failedIcon).toHaveAttribute('role', 'img')
  await expect(failedIcon).toHaveAttribute('aria-label', `Falhou. ${failureReason}`)
  await expect(failedIcon).toHaveClass(/text-danger/)
  await expect(failedIcon).toHaveClass(/outline-focus/)
  await expect(failedIcon.locator('svg')).toHaveClass(/\blucide-circle-alert\b/)
  await failedIcon.hover()
  await expect(page.getByText(failureReason)).toBeVisible()
  await page.mouse.move(0, 0)
  await expect(page.getByText(failureReason)).toHaveCount(0)
  await failedIcon.focus()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Shift+Tab')
  await expect(failedIcon).toBeFocused()
  await expect(page.getByText(failureReason)).toBeVisible()
  await page.keyboard.press('Escape')

  for (const { theme, contrast } of [
    { theme: 'light', contrast: '' },
    { theme: 'dark', contrast: '' },
    { theme: 'light', contrast: 'high' },
    { theme: 'dark', contrast: 'high' },
  ]) {
    await page.evaluate(
      ({ theme, contrast }) => {
        localStorage.setItem('theme', theme)
        if (contrast) localStorage.setItem('contrast', contrast)
        else localStorage.removeItem('contrast')
      },
      { theme, contrast },
    )
    await page.reload()
    await expect(conversation).toBeVisible()
    const colorOf = (label: string) =>
      statusMark(
        outboundOf(page)
          .filter({
            has: page.locator(`[data-slot="message-status"][aria-label="${label}"]`),
          })
          .first(),
      ).evaluate((element) => getComputedStyle(element).color)
    const sentColor = await colorOf('Enviada')
    const readColor = await colorOf('Lida')
    const failedColor = await colorOf(`Falhou. ${failureReason}`)
    for (const color of [sentColor, readColor, failedColor]) {
      expect(color).not.toBe('rgba(0, 0, 0, 0)')
      expect(color).not.toBe('transparent')
    }
    expect(readColor).not.toBe(sentColor)
    expect(failedColor).not.toBe(sentColor)
    await expect(
      statusMark(outboundOf(page).filter({ hasText: 'Mensagem lida' }).first()),
    ).toBeVisible()
    await expect(
      statusMark(outboundOf(page).filter({ hasText: 'Mensagem que falhou' }).first()),
    ).toBeVisible()
  }
})

test('os ícones de situação valem para texto, imagem, vídeo, documento, áudio, citação, cartão de contato e figurinha', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, contactName, contactPhone } = await openOwnTicket(page, request, baseURL!)
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-STATUS-STICKER-${unique().id}`,
    phone: contactPhone,
    contactName,
    type: 'sticker',
    media: { data: webp, mimeType: 'image/webp' },
  })
  const { id } = unique()
  const cardName = `Aline ${id}`
  await seedContact(baseURL!, sector.id, cardName, `551199${id.slice(-6)}`)

  const sent = outboundOf(page)
  const expectSent = async (bubble: Locator) => {
    await expect(bubble).toHaveCount(1)
    const mark = statusMark(bubble)
    await expect(mark).toHaveAttribute('aria-label', 'Enviada')
    await expect(mark.locator('svg')).toHaveClass(/\blucide-check\b/)
  }

  const text = sent.filter({ hasText: 'Mensagem de texto' })
  await sendText(page, 'Mensagem de texto')
  await expectSent(text)

  const image = sent.filter({ hasText: 'Foto enviada' })
  await page.getByLabel('Arquivo para enviar').setInputFiles({
    name: 'foto.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  })
  await page.getByRole('textbox', { name: 'Legenda do arquivo' }).fill('Foto enviada')
  await page.getByRole('button', { name: 'Enviar mensagem' }).click()
  await expectSent(image)

  const video = sent.filter({ has: page.locator('video') })
  await page.getByLabel('Arquivo para enviar').setInputFiles({
    name: 'video.mp4',
    mimeType: 'video/mp4',
    buffer: Buffer.from('AAAA'),
  })
  await page.getByRole('button', { name: 'Enviar mensagem' }).click()
  await expectSent(video)

  const document = sent.filter({ hasText: 'contrato.pdf' })
  await page.getByLabel('Arquivo para enviar').setInputFiles({
    name: 'contrato.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7 contrato'),
  })
  await page.getByRole('button', { name: 'Enviar mensagem' }).click()
  await expectSent(document)

  await page.context().grantPermissions(['microphone'])
  const audio = sent.filter({ has: page.getByRole('group', { name: 'Áudio' }) })
  await page.getByRole('button', { name: 'Gravar áudio' }).click()
  await expect(page.getByRole('status', { name: 'Gravação de áudio' })).toBeVisible()
  await page.waitForTimeout(1200)
  await page.getByRole('button', { name: 'Concluir gravação' }).click()
  await page.getByRole('button', { name: 'Enviar áudio' }).click()
  await expect(audio).toHaveCount(1, { timeout: 15_000 })
  await expect(statusMark(audio)).toHaveAttribute('aria-label', /Enviada|Entregue|Lida/, {
    timeout: 15_000,
  })

  const received = conversationOf(page).getByRole('listitem', { name: 'Mensagem recebida' }).first()
  await received.hover()
  await received.getByRole('button', { name: 'Responder', exact: true }).click()
  await expect(page.getByRole('group', { name: 'Respondendo a Cliente' })).toBeVisible()
  const quote = sent.filter({ hasText: 'Resposta citada' })
  await page.getByRole('textbox', { name: 'Mensagem' }).fill('Resposta citada')
  await page.getByRole('textbox', { name: 'Mensagem' }).press('Enter')
  await expectSent(quote)

  const card = sent.filter({ has: page.getByRole('group', { name: `Contato: ${cardName}` }) })
  await page.getByRole('button', { name: 'Anexar arquivo' }).click()
  await page.getByRole('menuitem', { name: 'Contato', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Enviar contato' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('searchbox', { name: 'Buscar contato' }).fill(cardName)
  await dialog.getByRole('row', { name: new RegExp(cardName) }).click()
  await dialog.getByRole('button', { name: 'Enviar' }).click()
  await expect(dialog).toHaveCount(0)
  await expectSent(card)

  const sticker = conversationOf(page)
    .getByRole('listitem', { name: 'Mensagem recebida' })
    .filter({ has: page.getByRole('img', { name: 'Figurinha' }) })
  await expect(sticker).toHaveCount(1)
  await expect(statusMark(sticker)).toHaveCount(0)
  await expect(sticker.locator('span.mono-num.caption')).toBeVisible()
})
