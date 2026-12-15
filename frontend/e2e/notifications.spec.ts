import {
  expect,
  request as apiRequest,
  type APIRequestContext,
  type Page,
  type Route,
  type WebSocketRoute,
} from '@playwright/test'
import {
  admin,
  login,
  openWhenLive,
  seedSector,
  signIn,
  test,
  trackSocket,
  unique,
  userPassword,
  chooseAction,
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
  const response = await request.post(`/api/test/messaging/sectors/${sectorId}/${action}`, { data })
  expect(response.ok()).toBeTruthy()
}

async function receive(request: APIRequestContext, sectorId: number, contactName: string) {
  const { phone: number } = unique()
  await phone(request, sectorId, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: number,
    contactName,
    body: `Olá, aqui é ${contactName}`,
  })
  return number
}

async function connectedSector(baseURL: string, request: APIRequestContext) {
  const seed = await seedSector(baseURL)
  await connectSector(baseURL, seed.sector.id)
  await phone(request, seed.sector.id, 'pair')
  return seed
}

const bellOf = (page: Page) =>
  page.getByRole('banner').getByRole('button', { name: /^Notificações/ })

test('chamado novo sobe o contador, avisa e aparece no sino sem recarregar', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await connectedSector(baseURL!, request)
  await receive(request, sector.id, 'Ana Antiga')
  await signIn(page, agent, userPassword)
  const bell = bellOf(page)
  await expect(bell).toHaveAccessibleName('Notificações, 1 pendente')

  await receive(request, sector.id, 'Bruno Novo')
  await expect(page.getByText('Chamado recebido: Bruno Novo')).toBeVisible()
  expect(await page.getByText('Chamado recebido: Ana Antiga').count()).toBe(0)
  await expect(bell).toHaveAccessibleName('Notificações, 2 pendentes')

  await bell.click()
  const popover = page.getByRole('dialog')
  await expect(popover.getByText('Bruno Novo', { exact: true })).toBeVisible()
  await expect(popover.getByText('Olá, aqui é Bruno Novo')).toBeVisible()
  await expect(popover.getByText('Ana Antiga', { exact: true })).toBeVisible()

  await page.reload()
  await expect(bellOf(page)).toHaveAccessibleName('Notificações, 2 pendentes')
  await receive(request, sector.id, 'Caio Depois')
  await expect(page.getByText('Chamado recebido: Caio Depois')).toBeVisible()
  expect(await page.getByText('Chamado recebido: Bruno Novo').count()).toBe(0)
  expect(await page.getByText('Chamado recebido: Ana Antiga').count()).toBe(0)
})

test('o botão do sino tem borda visível e o contador continua legível', async ({
  page,
  baseURL,
  request,
}) => {
  const { sector, agent } = await connectedSector(baseURL!, request)
  await signIn(page, agent, userPassword)
  const bell = bellOf(page)
  const style = await bell.evaluate((element) => {
    const { borderTopWidth, borderTopStyle, borderTopColor } = getComputedStyle(element)
    return { borderTopWidth, borderTopStyle, borderTopColor }
  })
  expect(parseFloat(style.borderTopWidth)).toBeGreaterThan(0)
  expect(style.borderTopStyle).toBe('solid')
  const alpha = await page.evaluate((color) => {
    const context = document.createElement('canvas').getContext('2d')!
    context.fillStyle = color
    context.fillRect(0, 0, 1, 1)
    return context.getImageData(0, 0, 1, 1).data[3]
  }, style.borderTopColor)
  expect(alpha).toBeGreaterThan(0)

  await receive(request, sector.id, 'Ana Cliente')
  const count = page.getByTestId('notification-count')
  await expect(count).toHaveText('1')
  const box = (await count.boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.y).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width)
  const onTop = await count.evaluate((element) => {
    const rect = element.getBoundingClientRect()
    const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)
    return hit === element || (hit !== null && element.contains(hit))
  })
  expect(onTop).toBe(true)
})

test('assumir pelo sino não muda a tela e "Abrir chamado" leva à tela Chamados', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await connectedSector(baseURL!, request)
  await receive(request, sector.id, 'Carla Fila')
  await receive(request, sector.id, 'Davi Fila')
  await receive(request, sector.id, 'Eva Fila')
  await signIn(page, agent, userPassword)
  await expect(page.getByRole('heading', { name: 'Chamados' })).toBeVisible()
  const openedAt = page.url()

  await bellOf(page).click()
  const popover = page.getByRole('dialog')
  await popover.getByRole('button', { name: 'Assumir chamado de Carla Fila' }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()
  expect(page.url()).toBe(openedAt)
  await expect(popover.getByText('Carla Fila')).toHaveCount(0)
  await expect(bellOf(page)).toHaveAccessibleName('Notificações, 2 pendentes')

  const openConversation = page.getByRole('link', { name: 'Abrir chamado', exact: true })
  await expect(openConversation).toHaveAttribute('href', /^\/chamados\/\d+$/)
  await openConversation.click()
  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  await expect(
    page.getByRole('region', { name: 'Conversa', exact: true }).getByText('Carla Fila'),
  ).toBeVisible()
  const mine = page.getByRole('navigation', { name: 'Meus chamados' })
  await expect(mine.getByRole('link', { name: /Carla Fila/ })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(page.getByRole('link', { name: 'Chamados', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  )

  await bellOf(page).click()
  await popover.getByRole('link', { name: 'Abrir chamado de Davi Fila' }).click()
  await expect(page.getByRole('heading', { name: 'Davi Fila' })).toBeVisible()
  await expect(popover).toBeHidden()

  const ticketPage = page.url()
  await expect(page.getByText('Chamado assumido')).toHaveCount(0, { timeout: 15_000 })
  await bellOf(page).click()
  await popover.getByRole('button', { name: 'Assumir chamado de Eva Fila' }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()
  expect(page.url()).toBe(ticketPage)
  await page.getByRole('link', { name: 'Abrir chamado', exact: true }).click()
  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  await expect(mine.getByRole('link', { name: /Eva Fila/ })).toHaveAttribute('aria-current', 'page')
})

test('item sai quando outra pessoa assume e volta quando o chamado é devolvido à fila', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  const { sector, agent, supervisor } = await connectedSector(baseURL!, request)
  await receive(request, sector.id, 'Elisa Fila')
  await signIn(page, agent, userPassword)
  await expect(bellOf(page)).toHaveAccessibleName('Notificações, 1 pendente')

  const otherContext = await browser.newContext()
  const other = await otherContext.newPage()
  await signIn(other, supervisor, userPassword)
  await bellOf(other).click()
  await other
    .getByRole('dialog')
    .getByRole('button', { name: 'Assumir chamado de Elisa Fila' })
    .click()
  await expect(other.getByText('Chamado assumido')).toBeVisible()
  await expect(bellOf(page)).toHaveAccessibleName('Notificações')

  const openConversation = other.getByRole('link', { name: 'Abrir chamado', exact: true })
  await expect(openConversation).toHaveAttribute('href', /^\/chamados\/\d+$/)
  await openConversation.click()
  await expect(other).toHaveURL(/\/chamados\/\d+$/)
  await chooseAction(other, 'Devolver à fila')
  const drawer = other.getByRole('dialog', { name: 'Devolver à fila' })
  await drawer.getByRole('button', { name: 'Devolver à fila' }).click()
  await expect(bellOf(page)).toHaveAccessibleName('Notificações, 1 pendente')
  await otherContext.close()
})

test('item sai quando outra pessoa cancela o chamado', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  const { sector, agent, supervisor } = await connectedSector(baseURL!, request)
  const lauro = await receive(request, sector.id, 'Lauro Golpe')
  await signIn(page, agent, userPassword)
  await expect(bellOf(page)).toHaveAccessibleName('Notificações, 1 pendente')

  const otherContext = await browser.newContext()
  const other = await otherContext.newPage()
  await signIn(other, supervisor, userPassword)
  await openQueued(other, 'Lauro Golpe', lauro)
  await chooseAction(other, 'Cancelar chamado')
  const sheet = other.getByRole('dialog', { name: 'Cancelar chamado' })
  await sheet.getByLabel('Motivo').fill('Golpe do falso boleto.')
  await sheet.getByRole('button', { name: 'Cancelar chamado' }).click()
  await expect(other.getByText('Chamado cancelado', { exact: true })).toBeVisible()

  await expect(bellOf(page)).toHaveAccessibleName('Notificações')
  await bellOf(page).click()
  await expect(page.getByRole('dialog').getByText('Lauro Golpe')).toHaveCount(0)
  await expect(page.getByText('Nenhuma notificação.')).toBeVisible()
  await otherContext.close()
})

test('quem perde a disputa pelo sino vê o erro dentro da lista', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  const { sector, agent, supervisor } = await connectedSector(baseURL!, request)
  await receive(request, sector.id, 'Fabio Disputado')
  await signIn(page, agent, userPassword)

  const otherContext = await browser.newContext()
  const other = await otherContext.newPage()
  await other.routeWebSocket(/\/api\/ws$/, () => {})
  await signIn(other, supervisor, userPassword)
  await bellOf(other).click()
  const contested = other
    .getByRole('dialog')
    .getByRole('button', { name: 'Assumir chamado de Fabio Disputado' })
  await expect(contested).toBeVisible()

  await bellOf(page).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Assumir chamado de Fabio Disputado' })
    .click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()

  await contested.click()
  await expect(
    other
      .getByRole('dialog')
      .getByRole('alert')
      .filter({ hasText: 'Este chamado já foi assumido por outro atendente.' }),
  ).toBeVisible()
  await otherContext.close()
})

test('voltar a rede não repete o aviso dos chamados que entraram durante a queda', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await connectedSector(baseURL!, request)
  await trackSocket(page)
  await login(page, agent, userPassword)
  await expect(page).not.toHaveURL(/\/login$/)
  await openWhenLive(page, sector.id, '/chamados')
  await expect(page.getByText('Nenhum chamado esperando.')).toBeVisible()
  await receive(request, sector.id, 'Gabi Antes')
  await expect(page.getByText('Chamado recebido: Gabi Antes')).toBeVisible()
  await expect(page.getByText('Chamado recebido: Gabi Antes')).toBeHidden()

  await page.context().setOffline(true)
  await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false)
  await receive(request, sector.id, 'Hugo Durante')
  await page.context().setOffline(false)
  await expect(bellOf(page)).toHaveAccessibleName('Notificações, 2 pendentes', { timeout: 30_000 })

  await receive(request, sector.id, 'Iara Depois')
  await expect(page.getByText('Chamado recebido: Iara Depois')).toBeVisible()
  expect(await page.getByText('Chamado recebido: Hugo Durante').count()).toBe(0)
})

test('queda real do WebSocket não repete o aviso quando a conexão reabre', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await connectedSector(baseURL!, request)
  const sockets: WebSocketRoute[] = []
  await page.routeWebSocket(/\/api\/ws$/, (ws) => {
    sockets.push(ws)
    ws.connectToServer()
  })
  await signIn(page, agent, userPassword)
  await expect(page.getByText('Nenhum chamado esperando.')).toBeVisible()
  await expect.poll(() => sockets.length).toBeGreaterThan(0)
  const opened = sockets.length

  await sockets[opened - 1].close({ code: 1006 })
  await receive(request, sector.id, 'Lia Durante')
  await expect.poll(() => sockets.length, { timeout: 10_000 }).toBe(opened + 1)
  await expect(bellOf(page)).toHaveAccessibleName('Notificações, 1 pendente', { timeout: 30_000 })

  await receive(request, sector.id, 'Mia Depois')
  await expect(page.getByText('Chamado recebido: Mia Depois')).toBeVisible()
  expect(await page.getByText('Chamado recebido: Lia Durante').count()).toBe(0)
})

test('atendente de outro setor não vê o chamado e não vê número desconectado', async ({
  page,
  request,
  baseURL,
}) => {
  const first = await connectedSector(baseURL!, request)
  const second = await seedSector(baseURL!)
  await receive(request, first.sector.id, 'Ivo Outro Setor')
  await signIn(page, second.agent, userPassword)
  await expect(page.getByRole('heading', { name: 'Chamados' })).toBeVisible()

  await bellOf(page).click()
  await expect(page.getByText('Nenhuma notificação.')).toBeVisible()
  await expect(page.getByText('Ivo Outro Setor')).toHaveCount(0)
})

test('número desconectado deixa o contador em alerta para o supervisor', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  await signIn(page, supervisor, userPassword)
  const count = page.getByTestId('notification-count')
  await expect(count).toHaveAttribute('data-alert', 'true')
  await bellOf(page).click()
  await page.getByRole('link', { name: `Número do setor ${sector.name} desconectado` }).click()
  await expect(page).toHaveURL(new RegExp(`/conexao\\?setor=${sector.id}`))

  await connectSector(baseURL!, sector.id)
  await expect(count).toBeVisible()
  await phone(request, sector.id, 'pair')
  await expect(count).toBeHidden()
})

test('administrador vê o número desconectado, com o contador em alerta', async ({
  page,
  baseURL,
}) => {
  const { sector } = await seedSector(baseURL!)
  await signIn(page, admin.email, admin.password)
  const count = page.getByTestId('notification-count')
  await expect(count).toHaveAttribute('data-alert', 'true')
  await bellOf(page).click()
  await expect(
    page.getByRole('link', { name: `Número do setor ${sector.name} desconectado` }),
  ).toBeVisible()
})

test('administrador não vê os chamados no sino, mas os vê e assume pelo painel', async ({
  page,
  browser,
  request,
  baseURL,
  onlySectors,
}) => {
  const { sector, supervisor } = await connectedSector(baseURL!, request)
  await onlySectors(sector.id)
  await receive(request, sector.id, 'Julia Antiga')
  await signIn(page, admin.email, admin.password)
  const bell = bellOf(page)
  await expect(page.getByRole('button', { name: 'Assumir chamado de Julia Antiga' })).toBeVisible()
  await expect(bell).toHaveAccessibleName('Notificações')
  await expect(page).toHaveTitle('Central de Atendimento')

  const otherContext = await browser.newContext()
  const other = await otherContext.newPage()
  await signIn(other, supervisor, userPassword)
  await expect(bellOf(other)).toHaveAccessibleName('Notificações, 1 pendente')

  await receive(request, sector.id, 'Kleber Novo')
  await expect(other.getByText('Chamado recebido: Kleber Novo')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Assumir chamado de Kleber Novo' })).toBeVisible()
  expect(await page.getByText('Chamado recebido: Kleber Novo').count()).toBe(0)
  await expect(page.getByTestId('notification-count')).toBeHidden()
  await expect(bell).toHaveAccessibleName('Notificações')
  await expect(page).toHaveTitle('Central de Atendimento')

  await bell.click()
  const popover = page.getByRole('dialog')
  await expect(popover.getByText('Nenhuma notificação.')).toBeVisible()
  await expect(popover.getByText('Kleber Novo')).toHaveCount(0)
  await page.keyboard.press('Escape')

  await expect(bellOf(other)).toHaveAccessibleName('Notificações, 2 pendentes')
  await bellOf(other).click()
  const otherItem = other
    .getByRole('dialog')
    .getByRole('listitem')
    .filter({ hasText: 'Kleber Novo' })
  await expect(otherItem).toBeVisible()
  await expect(otherItem).not.toContainText(sector.name)
  await other.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Assumir chamado de Kleber Novo' }).click()
  await expect(page.getByRole('button', { name: 'Encerrar' })).toBeVisible()
  await expect(bellOf(other)).toHaveAccessibleName('Notificações, 1 pendente')
  await otherContext.close()
})

test('administrador só conta o número desconectado, no sino e no título da aba', async ({
  page,
  request,
  baseURL,
  onlySectors,
}) => {
  const connected = await connectedSector(baseURL!, request)
  const { sector: down } = await seedSector(baseURL!)
  await onlySectors(connected.sector.id, down.id)
  await receive(request, connected.sector.id, 'Lucas Fila')
  await signIn(page, admin.email, admin.password)
  const bell = bellOf(page)
  const count = page.getByTestId('notification-count')
  await expect(count).toHaveText('1')
  await expect(count).toHaveAttribute('data-alert', 'true')
  await expect(bell).toHaveAccessibleName('Notificações, 1 pendente')
  await expect(page).toHaveTitle('(1) Central de Atendimento')

  await bell.click()
  const popover = page.getByRole('dialog')
  await expect(popover.getByRole('listitem')).toHaveCount(1)
  await expect(
    popover.getByRole('link', { name: `Número do setor ${down.name} desconectado` }),
  ).toBeVisible()
  await expect(popover.getByText('Lucas Fila')).toHaveCount(0)
  await page.keyboard.press('Escape')

  await connectSector(baseURL!, down.id)
  await phone(request, down.id, 'pair')
  await expect(count).toBeHidden()
  await expect(bell).toHaveAccessibleName('Notificações')
  await expect(page).toHaveTitle('Central de Atendimento')
})

test('exclusão para todos esconde o conteúdo também na prévia do sino', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await connectedSector(baseURL!, request)
  await receive(request, sector.id, 'Nina Sino')
  await signIn(page, agent, userPassword)
  const bell = bellOf(page)
  await expect(bell).toHaveAccessibleName('Notificações, 1 pendente')

  await bell.click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Assumir chamado de Nina Sino' })
    .click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()
  await page.getByRole('link', { name: 'Abrir chamado', exact: true }).click()
  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  await expect(page.getByRole('dialog')).toHaveCount(0)

  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  const composer = page.getByRole('textbox', { name: 'Mensagem' })
  await composer.fill('Segue o boleto de outubro')
  await expect(composer).toHaveValue('Segue o boleto de outubro')
  await composer.press('Enter')
  const bubble = conversation.getByRole('listitem', { name: 'Mensagem enviada' }).last()
  await expect(bubble).toContainText('Segue o boleto de outubro')
  await expect(bubble.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
  )

  await bubble.hover()
  await bubble.getByRole('button', { name: 'Ações da mensagem' }).click()
  await expect(page.getByRole('menu')).toBeVisible()
  await page.getByRole('menuitem', { name: 'Excluir', exact: true }).click()
  await page
    .getByRole('dialog', { name: 'Excluir mensagem' })
    .getByRole('button', { name: 'Excluir para todos' })
    .click()
  await expect(bubble).toContainText('Mensagem excluída no XET')

  await chooseAction(page, 'Devolver à fila')
  await page
    .getByRole('dialog', { name: 'Devolver à fila' })
    .getByRole('button', { name: 'Devolver à fila' })
    .click()
  await expect(page.getByText('Chamado devolvido à fila')).toBeVisible()
  await expect(page).toHaveURL(/\/chamados$/)
  await expect(bell).toHaveAccessibleName('Notificações, 1 pendente')

  await bell.click()
  const item = page.getByRole('dialog').getByRole('listitem').filter({ hasText: 'Nina Sino' })
  await expect(item).toContainText('Mensagem excluída no XET')
  await expect(item).not.toContainText('Segue o boleto de outubro')
})

test('o sino cabe na largura do celular', async ({ page, request, baseURL }) => {
  const { sector, agent } = await connectedSector(baseURL!, request)
  await receive(request, sector.id, 'Lia Celular')
  await page.setViewportSize({ width: 375, height: 667 })
  await signIn(page, agent, userPassword)
  await bellOf(page).click()
  const popover = page.getByRole('dialog')
  await expect(
    popover.getByRole('button', { name: 'Assumir chamado de Lia Celular' }),
  ).toBeVisible()
  const box = (await popover.boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(375)
})

function failedLegacyRow(sector: { id: number; name: string }, queued: boolean) {
  return {
    id: 5,
    protocol: '2026-000005',
    closureType: 'resolved',
    channel: 'whatsapp',
    closedAt: '2026-12-08T12:00:00-03:00',
    subject: 'Assunto Regina',
    contact: {
      id: 5,
      name: 'Regina Erro',
      phone: '55119999900005',
      registered: true,
      photoVersion: null,
    },
    organizationName: 'Prefeitura de Itu',
    municipalityName: 'Itu',
    sector,
    assignee: null,
    transferredTo: null,
    mergedInto: null,
    modules: ['Folha'],
    match: null,
    legacyLaunch: {
      state: queued ? 'queued' : 'failed',
      legacyNumber: null,
      launchedAt: null,
      errorReason: queued ? null : 'Módulo não configurado: Social sem Sistema no legado',
      markedBy: null,
      markedAt: null,
      canRetry: !queued,
    },
  }
}

test('atendente vê os lançamentos com erro no legado no sino e resolve sem recarregar', async ({
  page,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const state = { failed: 2, queued: false }

  await page.route(/\/api\/legacy-launch\/failed-count$/, (route) =>
    route.fulfill({ json: { failed: state.failed } }),
  )
  await page.route(/\/api\/closed-tickets(\?.*)?$/, (route) =>
    route.fulfill({
      json: { items: [failedLegacyRow(sector, state.queued)], total: 1, page: 1, pageSize: 20 },
    }),
  )
  await page.route(/\/api\/legacy-launch\/\d+\/retry$/, (route) => {
    state.failed = 0
    state.queued = true
    return route.fulfill({ status: 204, body: '' })
  })

  await signIn(page, agent, userPassword)
  const bell = bellOf(page)
  const count = page.getByTestId('notification-count')
  await expect(bell).toHaveAccessibleName('Notificações, 1 pendente')
  await expect(count).toHaveText('1')
  await expect(count).toHaveAttribute('data-alert', 'true')
  await expect(page).toHaveTitle('(1) Central de Atendimento')

  await bell.click()
  const item = page
    .getByRole('dialog')
    .getByRole('link', { name: /2 lançamentos com erro no legado/ })
  await expect(item).toBeVisible()
  await item.click()

  await expect(page).toHaveURL(/\/atendimentos\?status-legado=failed$/)
  await expect(page.getByText('Status no legado: Erro')).toBeVisible()
  await expect(
    page.getByRole('table').getByRole('button', { name: 'Status no legado', exact: true }),
  ).toHaveAttribute('data-filtered', 'true')
  const row = page.getByRole('table').locator('tbody').getByRole('row')
  await expect(row).toContainText('Regina Erro')
  await row.getByRole('button', { name: 'Ações do status no legado' }).click()
  await page.getByRole('menuitem', { name: 'Tentar de novo', exact: true }).click()
  await expect(row).toContainText('Na fila')
  await expect(bellOf(page)).toHaveAccessibleName('Notificações')
  await expect(page.getByTestId('notification-count')).toBeHidden()
  await expect(page).toHaveTitle('Central de Atendimento')
})

test('supervisor e administrador não veem o item de erro no legado', async ({
  page,
  browser,
  baseURL,
}) => {
  const { supervisor } = await seedSector(baseURL!)
  const countRoute = (route: Route) => route.fulfill({ json: { failed: 2 } })

  await page.route(/\/api\/legacy-launch\/failed-count$/, countRoute)
  await signIn(page, supervisor, userPassword)
  await bellOf(page).click()
  await expect(page.getByRole('dialog')).not.toContainText('lançamentos com erro no legado')
  await page.keyboard.press('Escape')

  const adminPage = await browser.newPage()
  await adminPage.route(/\/api\/legacy-launch\/failed-count$/, countRoute)
  await signIn(adminPage, admin.email, admin.password)
  await bellOf(adminPage).click()
  await expect(adminPage.getByRole('dialog')).not.toContainText('lançamentos com erro no legado')
})
