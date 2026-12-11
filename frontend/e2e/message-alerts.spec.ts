import {
  expect,
  request as apiRequest,
  type APIRequestContext,
  type Page,
  type WebSocketRoute,
} from '@playwright/test'
import {
  admin,
  openWhenLive,
  seedSector,
  signIn,
  test,
  trackSocket,
  unique,
  userPassword,
} from './fixtures'

declare global {
  interface Window {
    __alerts: {
      notifications: { title: string; body?: string; tag?: string; instance: Notification }[]
      beeps: number
      focuses: number
    }
  }
}

test.use({ channel: 'chromium' })

async function receive(
  request: APIRequestContext,
  sectorId: number,
  phone: string,
  contactName: string,
  body: string,
) {
  const response = await request.post(`/api/test/messaging/sectors/${sectorId}/receive`, {
    data: { externalMessageId: `E2E-${unique().id}`, phone, contactName, body },
  })
  expect(response.ok()).toBeTruthy()
}

async function connectedSector(baseURL: string, request: APIRequestContext) {
  const seed = await seedSector(baseURL)
  const api = await apiRequest.newContext({ baseURL })
  expect(
    (
      await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } })
    ).ok(),
  ).toBeTruthy()
  expect((await api.post(`/api/sectors/${seed.sector.id}/connection`)).ok()).toBeTruthy()
  await api.dispose()
  expect(
    (await request.post(`/api/test/messaging/sectors/${seed.sector.id}/pair`)).ok(),
  ).toBeTruthy()
  return seed
}

async function signInWhenLive(
  page: Page,
  email: string,
  password: string,
  sectorId: number,
  listPath?: string,
) {
  await trackSocket(page)
  await signIn(page, email, password)
  await openWhenLive(page, sectorId, undefined, listPath)
}

async function spyOnAlerts(page: Page) {
  await page.addInitScript(() => {
    window.__alerts = { notifications: [], beeps: 0, focuses: 0 }
    const Real = window.Notification
    class Spy extends Real {
      constructor(title: string, options?: NotificationOptions) {
        super(title, options)
        window.__alerts.notifications.push({
          title,
          body: options?.body,
          tag: options?.tag,
          instance: this,
        })
      }
    }
    window.Notification = Spy
    const start = OscillatorNode.prototype.start
    OscillatorNode.prototype.start = function (when?: number) {
      window.__alerts.beeps++
      start.call(this, when)
    }
    const focus = window.focus
    window.focus = () => {
      window.__alerts.focuses++
      focus.call(window)
    }
    Object.defineProperty(document, 'visibilityState', {
      get: () => (sessionStorage.getItem('test-hidden') ? 'hidden' : 'visible'),
    })
  })
}

async function setHidden(page: Page, hidden: boolean) {
  await page.evaluate((value) => {
    if (value) {
      sessionStorage.setItem('test-hidden', '1')
    } else {
      sessionStorage.removeItem('test-hidden')
    }
    document.dispatchEvent(new Event('visibilitychange'))
  }, hidden)
}

const notified = (page: Page) =>
  page.evaluate(() => window.__alerts.notifications.map((n) => n.body))
const beeps = (page: Page) => page.evaluate(() => window.__alerts.beeps)

async function setOption(page: Page, name: string, checked: boolean) {
  await page.getByRole('button', { name: 'Configurações' }).click()
  const option = page.getByRole('menuitemcheckbox', { name })
  if ((await option.getAttribute('aria-checked')) !== String(checked)) {
    await option.click()
  }
  await expect(option).toHaveAttribute('aria-checked', String(checked))
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toBeHidden()
}

const browserOption = 'Notificação do navegador'
const soundOption = 'Som'

function mineItem(page: Page, contactName: string) {
  return page
    .getByRole('navigation', { name: 'Meus chamados' })
    .getByRole('link')
    .filter({ hasText: contactName })
}

async function assume(page: Page, contactName: string) {
  await page.getByRole('button', { name: `Assumir chamado de ${contactName}` }).click()
  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  await expect(page.getByRole('heading', { name: contactName })).toBeVisible()
  return Number(new URL(page.url()).pathname.split('/').pop())
}

async function backToList(page: Page) {
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  await expect(page).toHaveURL(/\/chamados$/)
}

const readKeys = (page: Page) =>
  page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith('alerts.read.')))

const readCall = (page: Page, ticketId: number) =>
  page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname === `/api/tickets/${ticketId}/read`,
  )

const messageClaims = (page: Page, ticketId: number) =>
  page.evaluate((id) => {
    const prefix = `alerts.claims.message.${id}.`
    return Object.keys(localStorage)
      .filter((key) => key.startsWith(prefix))
      .map((key) => Number(localStorage.getItem(key)))
  }, ticketId)

async function allowSound(page: Page) {
  await page.locator('body').click({ position: { x: 1, y: 1 } })
}

test('mensagem num chamado meu toca o som e, com a aba em segundo plano, notifica só o nome', async ({
  page,
  context,
  request,
  baseURL,
}) => {
  const { sector, agent } = await connectedSector(baseURL!, request)
  const contactName = 'Cliente da mensagem'
  const phone = unique().phone
  await receive(request, sector.id, phone, contactName, 'Primeira mensagem')
  await context.grantPermissions(['notifications'])
  await spyOnAlerts(page)
  await signInWhenLive(page, agent, userPassword, sector.id)
  await setOption(page, soundOption, true)
  await setOption(page, browserOption, true)
  const ticketId = await assume(page, contactName)
  await backToList(page)

  await receive(request, sector.id, phone, contactName, 'Chegou com a aba visível')
  await expect.poll(() => beeps(page)).toBe(1)
  expect(await notified(page)).toEqual([])

  await setHidden(page, true)
  await receive(request, sector.id, phone, contactName, 'Texto sigiloso da mensagem nova')
  await expect.poll(() => notified(page)).toEqual([contactName])
  expect(await beeps(page)).toBe(2)
  const shown = await page.evaluate(() => {
    const { title, body } = window.__alerts.notifications[0]
    return { title, body: body ?? '' }
  })
  expect(shown.title).toBe('Mensagem nova')
  expect(shown.body).toBe(contactName)
  expect(JSON.stringify(shown)).not.toContain('sigiloso')

  await page.evaluate(() =>
    window.__alerts.notifications[0].instance.dispatchEvent(new Event('click')),
  )
  await expect(page).toHaveURL(new RegExp(`/chamados/${ticketId}$`))
  await expect(page.getByRole('heading', { name: contactName })).toBeVisible()
})

test('chamado aberto com a aba visível não toca nem notifica', async ({
  page,
  context,
  request,
  baseURL,
}) => {
  const { sector, agent } = await connectedSector(baseURL!, request)
  const contactName = 'Cliente aberto'
  const phone = unique().phone
  await receive(request, sector.id, phone, contactName, 'Primeira mensagem')
  await context.grantPermissions(['notifications'])
  await spyOnAlerts(page)
  await signInWhenLive(page, agent, userPassword, sector.id)
  await setOption(page, soundOption, true)
  await setOption(page, browserOption, true)
  const ticketId = await assume(page, contactName)

  const read = readCall(page, ticketId)
  await receive(request, sector.id, phone, contactName, 'Chegou agora')
  await read
  await expect(page.getByTestId('unread-count')).toHaveCount(0)
  expect(await beeps(page)).toBe(0)
  expect(await notified(page)).toEqual([])
})

test('opções desligadas não tocam nem notificam', async ({ page, context, request, baseURL }) => {
  const { sector, agent } = await connectedSector(baseURL!, request)
  const contactName = 'Cliente silencioso'
  const phone = unique().phone
  await receive(request, sector.id, phone, contactName, 'Primeira mensagem')
  await context.grantPermissions(['notifications'])
  await spyOnAlerts(page)
  await signInWhenLive(page, agent, userPassword, sector.id)
  await assume(page, contactName)
  await backToList(page)

  await receive(request, sector.id, phone, contactName, 'Chegou desligado')
  await expect(mineItem(page, contactName).getByTestId('unread-count')).toHaveText('1')
  expect(await beeps(page)).toBe(0)
  expect(await notified(page)).toEqual([])

  await setOption(page, soundOption, true)
  await setOption(page, browserOption, true)
  await setHidden(page, true)
  await receive(request, sector.id, phone, contactName, 'Chegou ligado')
  await expect.poll(() => notified(page)).toEqual([contactName])
  expect(await beeps(page)).toBe(1)
})

test('duas abas dão um só som e uma só notificação, e mensagens seguidas alertam duas vezes', async ({
  page,
  context,
  request,
  baseURL,
}) => {
  const { sector, agent } = await connectedSector(baseURL!, request)
  const contactName = 'Cliente em duas abas'
  const phone = unique().phone
  await receive(request, sector.id, phone, contactName, 'Primeira mensagem')
  await context.grantPermissions(['notifications'])
  await context.addInitScript(() => {
    localStorage.setItem('alerts.browser', 'on')
    localStorage.setItem('alerts.sound', 'on')
  })
  await spyOnAlerts(page)
  await trackSocket(page)
  await signIn(page, agent, userPassword)
  const other = await context.newPage()
  await spyOnAlerts(other)
  await trackSocket(other)
  await openWhenLive(page, sector.id, '/chamados')
  await openWhenLive(other, sector.id, '/chamados')
  await assume(page, contactName)
  await backToList(page)
  await allowSound(page)
  await allowSound(other)

  const allNotified = async () => [...(await notified(page)), ...(await notified(other))]
  const allBeeps = async () => (await beeps(page)) + (await beeps(other))

  await setHidden(page, true)
  await setHidden(other, true)

  await receive(request, sector.id, phone, contactName, 'Uma mensagem')
  await expect.poll(allBeeps).toBe(1)
  await expect.poll(async () => (await allNotified()).length).toBe(1)

  await receive(request, sector.id, phone, contactName, 'Outra mensagem')
  await expect.poll(allBeeps).toBe(2)
  await expect.poll(async () => (await allNotified()).length).toBe(2)
  expect(await allNotified()).toEqual([contactName, contactName])
})

test('mensagem que chega logo depois de ler o chamado ainda alerta', async ({
  page,
  context,
  request,
  baseURL,
}) => {
  const { sector, agent } = await connectedSector(baseURL!, request)
  const contactName = 'Cliente logo depois da leitura'
  const phone = unique().phone
  await receive(request, sector.id, phone, contactName, 'Primeira mensagem')
  await context.grantPermissions(['notifications'])
  await context.addInitScript(() => {
    localStorage.setItem('alerts.browser', 'on')
    localStorage.setItem('alerts.sound', 'on')
  })
  await spyOnAlerts(page)
  await signInWhenLive(page, agent, userPassword, sector.id)
  const ticketId = await assume(page, contactName)
  await backToList(page)
  await allowSound(page)
  await setHidden(page, true)

  await receive(request, sector.id, phone, contactName, 'Mensagem que alerta')
  await expect.poll(() => beeps(page)).toBe(1)
  await expect.poll(() => notified(page)).toEqual([contactName])
  const [firstClaim] = await messageClaims(page, ticketId)
  expect(firstClaim).toBeGreaterThan(0)

  await setHidden(page, false)
  const read = readCall(page, ticketId)
  await mineItem(page, contactName).click()
  await read
  await backToList(page)
  await expect(mineItem(page, contactName).getByTestId('unread-count')).toHaveCount(0)
  expect(await readKeys(page)).toEqual([])
  await setHidden(page, true)

  await receive(request, sector.id, phone, contactName, 'Chegou depois da leitura')
  await expect.poll(() => beeps(page)).toBe(2)
  await expect.poll(async () => (await notified(page)).length).toBe(2)

  const claims = (await messageClaims(page, ticketId)).sort((a, b) => a - b)
  expect(claims).toHaveLength(2)
  expect(claims[0]).toBe(firstClaim)
  expect(claims[1] - claims[0]).toBeLessThan(10_000)
})

test('mensagem depois de uma leitura feita noutro aparelho ainda alerta', async ({
  page,
  context,
  request,
  baseURL,
}) => {
  const { sector, agent } = await connectedSector(baseURL!, request)
  const contactName = 'Cliente lido noutro aparelho'
  const phone = unique().phone
  await receive(request, sector.id, phone, contactName, 'Primeira mensagem')
  await context.grantPermissions(['notifications'])
  await context.addInitScript(() => {
    localStorage.setItem('alerts.browser', 'on')
    localStorage.setItem('alerts.sound', 'on')
  })
  let dropping = false
  let watchedId = 0
  await page.routeWebSocket(/\/api\/ws$/, (ws) => {
    const server = ws.connectToServer()
    server.onMessage((message) => {
      const event = JSON.parse(String(message)) as { type: string; ticketId?: number }
      if (dropping && event.type === 'ticket' && event.ticketId === watchedId) {
        return
      }
      ws.send(message)
    })
  })
  await spyOnAlerts(page)
  await signInWhenLive(page, agent, userPassword, sector.id)
  watchedId = await assume(page, contactName)
  await backToList(page)
  await allowSound(page)
  await setHidden(page, true)

  await receive(request, sector.id, phone, contactName, 'Mensagem que alerta')
  await expect.poll(() => beeps(page)).toBe(1)
  await expect.poll(() => notified(page)).toEqual([contactName])

  dropping = true
  const api = await apiRequest.newContext({ baseURL })
  expect(
    (await api.post('/api/auth/login', { data: { email: agent, password: userPassword } })).ok(),
  ).toBeTruthy()
  expect((await api.post(`/api/tickets/${watchedId}/read`)).ok()).toBeTruthy()
  await api.dispose()

  dropping = false
  await receive(request, sector.id, phone, contactName, 'Chegou depois da leitura de fora')
  await expect.poll(() => beeps(page)).toBe(2)
  await expect.poll(async () => (await notified(page)).length).toBe(2)
})

test('resposta do atendente entre as recargas não duplica o alerta da mesma mensagem', async ({
  page,
  context,
  request,
  baseURL,
}) => {
  const { sector, agent } = await connectedSector(baseURL!, request)
  const answeredName = 'Cliente que recebe resposta'
  const probeName = 'Cliente da sonda'
  const answeredPhone = unique().phone
  const probePhone = unique().phone
  await receive(request, sector.id, answeredPhone, answeredName, 'Primeira mensagem')
  await receive(request, sector.id, probePhone, probeName, 'Primeira mensagem')
  await context.grantPermissions(['notifications'])
  await context.addInitScript(() => {
    localStorage.setItem('alerts.browser', 'on')
    localStorage.setItem('alerts.sound', 'on')
  })
  await spyOnAlerts(page)
  await trackSocket(page)
  await signIn(page, agent, userPassword)
  const other = await context.newPage()

  let droppingAnswered = false
  let answeredId = 0
  await other.routeWebSocket(/\/api\/ws$/, (ws) => {
    const server = ws.connectToServer()
    server.onMessage((message) => {
      const event = JSON.parse(String(message)) as { type: string; ticketId?: number }
      if (droppingAnswered && event.type === 'ticket' && event.ticketId === answeredId) {
        return
      }
      ws.send(message)
    })
  })
  await spyOnAlerts(other)
  await trackSocket(other)
  await openWhenLive(page, sector.id, '/chamados')
  await openWhenLive(other, sector.id, '/chamados')

  answeredId = await assume(page, answeredName)
  await backToList(page)
  await assume(page, probeName)
  await backToList(page)
  for (const tab of [page, other]) {
    await expect(mineItem(tab, answeredName)).toBeVisible()
    await expect(mineItem(tab, probeName)).toBeVisible()
  }
  await allowSound(page)
  await allowSound(other)
  await setHidden(page, true)
  await setHidden(other, true)

  const allBeeps = async () => (await beeps(page)) + (await beeps(other))
  const allNotified = async () => [...(await notified(page)), ...(await notified(other))]

  droppingAnswered = true
  await receive(request, sector.id, answeredPhone, answeredName, 'Mensagem que alerta')
  await expect.poll(() => beeps(page)).toBe(1)
  expect(await beeps(other)).toBe(0)

  droppingAnswered = false
  const api = await apiRequest.newContext({ baseURL })
  expect(
    (await api.post('/api/auth/login', { data: { email: agent, password: userPassword } })).ok(),
  ).toBeTruthy()
  const sent = await api.post(`/api/tickets/${answeredId}/messages`, {
    data: { clientRequestId: crypto.randomUUID(), body: 'Resposta do atendente' },
  })
  expect(sent.ok()).toBeTruthy()
  await api.dispose()

  await expect
    .poll(async () => (await mineItem(other, answeredName).textContent()) ?? '')
    .toContain('Resposta do atendente')

  await receive(request, sector.id, probePhone, probeName, 'Mensagem da sonda')
  await expect
    .poll(async () => (await allNotified()).filter((body) => body === probeName).length)
    .toBe(1)
  expect(await allBeeps()).toBe(2)
  expect((await allNotified()).sort()).toEqual([answeredName, probeName].sort())
})

test('recarregar e reconectar não alertam das não lidas que já existiam', async ({
  page,
  context,
  request,
  baseURL,
}) => {
  const { sector, agent } = await connectedSector(baseURL!, request)
  const contactName = 'Cliente que espera'
  const phone = unique().phone
  await receive(request, sector.id, phone, contactName, 'Primeira mensagem')
  await context.grantPermissions(['notifications'])
  await context.addInitScript(() => {
    localStorage.setItem('alerts.browser', 'on')
    localStorage.setItem('alerts.sound', 'on')
  })
  await spyOnAlerts(page)
  const sockets: WebSocketRoute[] = []
  await page.routeWebSocket(/\/api\/ws$/, (ws) => {
    sockets.push(ws)
    ws.connectToServer()
  })
  await trackSocket(page)
  await signIn(page, agent, userPassword)
  await openWhenLive(page, sector.id)
  await assume(page, contactName)
  await backToList(page)
  await allowSound(page)
  await setHidden(page, true)

  await receive(request, sector.id, phone, contactName, 'Mensagem que alerta')
  await expect.poll(() => beeps(page)).toBe(1)
  await expect.poll(() => notified(page)).toEqual([contactName])

  await openWhenLive(page, sector.id)
  await expect(mineItem(page, contactName).getByTestId('unread-count')).toHaveText('1')
  await allowSound(page)
  await receive(request, sector.id, phone, contactName, 'Mensagem depois de recarregar')
  await expect.poll(() => beeps(page)).toBe(1)
  await expect.poll(() => notified(page)).toEqual([contactName])

  await expect.poll(() => sockets.length).toBeGreaterThan(0)
  const opened = sockets.length
  const refetched = page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' &&
      new URL(response.url()).pathname === `/api/sectors/${sector.id}/tickets`,
  )
  await sockets[opened - 1].close({ code: 1006 })
  await expect.poll(() => sockets.length, { timeout: 10_000 }).toBe(opened + 1)
  await (await refetched).finished()
  expect(await beeps(page)).toBe(1)
  expect(await notified(page)).toEqual([contactName])

  await receive(request, sector.id, phone, contactName, 'Mensagem depois de reconectar')
  await expect.poll(() => beeps(page)).toBe(2)
  await expect.poll(async () => (await notified(page)).length).toBe(2)
})

test('título da aba soma fila e não lidas, e abrir o chamado baixa o título', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await connectedSector(baseURL!, request)
  const queuedName = 'Cliente na fila'
  const mineName = 'Cliente meu'
  const queuedPhone = unique().phone
  const minePhone = unique().phone
  await receive(request, sector.id, queuedPhone, queuedName, 'Oi')
  await receive(request, sector.id, minePhone, mineName, 'Primeira mensagem')
  await signInWhenLive(page, agent, userPassword, sector.id)
  await expect(page).toHaveTitle('(2) Central de Atendimento')

  const ticketId = await assume(page, mineName)
  await expect(page).toHaveTitle('(1) Central de Atendimento')
  expect(ticketId).toBeGreaterThan(0)
  await backToList(page)

  await receive(request, sector.id, minePhone, mineName, 'Mensagem nova')
  await expect(page).toHaveTitle('(2) Central de Atendimento')

  const read = readCall(page, ticketId)
  await mineItem(page, mineName).click()
  await read
  await expect(page).toHaveTitle('(1) Central de Atendimento')
})

test('administrador responsável vê o contador, sem som, notificação nem soma no título', async ({
  page,
  context,
  request,
  baseURL,
  onlySectors,
}) => {
  const { sector } = await connectedSector(baseURL!, request)
  const contactName = 'Cliente do administrador'
  const phone = unique().phone
  await receive(request, sector.id, phone, contactName, 'Primeira mensagem')
  await context.grantPermissions(['notifications'])
  await page.addInitScript(() => {
    localStorage.setItem('alerts.browser', 'on')
    localStorage.setItem('alerts.sound', 'on')
  })
  await spyOnAlerts(page)
  await onlySectors(sector.id)
  await signInWhenLive(page, admin.email, admin.password, sector.id, '/api/tickets/queue')
  await expect(page).toHaveTitle('Central de Atendimento')

  await assume(page, contactName)
  await backToList(page)
  await setHidden(page, true)
  await receive(request, sector.id, phone, contactName, 'Texto sigiloso')
  await expect(mineItem(page, contactName).getByTestId('unread-count')).toHaveText('1')
  await page.waitForTimeout(1_500)
  expect(await beeps(page)).toBe(0)
  expect(await notified(page)).toEqual([])
  await expect(page).toHaveTitle('Central de Atendimento')

  await setHidden(page, false)
  await page
    .getByRole('banner')
    .getByRole('button', { name: /^Notificações/ })
    .click()
  const popover = page.getByRole('dialog')
  await expect(popover).toContainText('Nenhuma notificação.')
  await expect(popover.getByText(contactName)).toHaveCount(0)
})
