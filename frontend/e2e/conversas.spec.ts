import { execFileSync } from 'node:child_process'
import {
  expect,
  request as apiRequest,
  type APIRequestContext,
  type Page,
  type WebSocketRoute,
} from '@playwright/test'
import {
  admin,
  agentDisplayName,
  clearSession,
  defaultMunicipality,
  e2eDbContainer,
  seedDirectory,
  seedSector,
  seedSubjects,
  signIn,
  test,
  unique,
  userPassword,
  chooseAction,
  toggleModules,
} from './fixtures'

async function receiveText(
  request: APIRequestContext,
  sectorId: number,
  message: { phone: string; contactName: string; body: string },
) {
  const response = await request.post(`/api/test/messaging/sectors/${sectorId}/receive`, {
    data: { externalMessageId: `E2E-${unique().id}`, ...message },
  })
  expect(response.ok()).toBeTruthy()
}

const queueOf = (page: Page) =>
  page.getByRole('region', { name: 'Fila, pendentes, em atendimento e histórico' })
const queuedItems = (page: Page, contactName: string) =>
  queueOf(page).getByRole('listitem').filter({ hasText: contactName })

async function holdableRealtime(page: Page) {
  const sockets: WebSocketRoute[] = []
  let gate: Promise<void> | null = null
  let release = () => {}
  await page.routeWebSocket(/\/api\/ws$/, async (ws) => {
    if (gate) await gate
    sockets.push(ws)
    ws.connectToServer()
  })
  return {
    sockets,
    async drop() {
      gate = new Promise<void>((resolve) => (release = resolve))
      await sockets[sockets.length - 1].close({ code: 1006 })
    },
    restore() {
      release()
      gate = null
    },
  }
}

function assumeIn(page: Page, name: string) {
  return page.getByRole('button', { name: `Assumir chamado de ${name}` })
}

type ApiTicket = { id: number; protocol: string; status: string; contact: { name: string } }

async function apiAs(baseURL: string, email: string) {
  const api = await apiRequest.newContext({ baseURL })
  expect(
    (await api.post('/api/auth/login', { data: { email, password: userPassword } })).ok(),
  ).toBeTruthy()
  return api
}

async function receiveAndAssign(
  baseURL: string,
  sectorId: number,
  agentEmail: string,
  contactName: string,
  { body = 'Olá', pending = false }: { body?: string; pending?: boolean } = {},
) {
  const api = await apiAs(baseURL, agentEmail)
  try {
    expect(
      (
        await api.post(`/api/test/messaging/sectors/${sectorId}/receive`, {
          data: {
            externalMessageId: `E2E-${unique().id}`,
            phone: unique().phone,
            contactName,
            body,
          },
        })
      ).ok(),
    ).toBeTruthy()
    const tickets = (await (
      await api.get(`/api/sectors/${sectorId}/tickets`)
    ).json()) as ApiTicket[]
    const ticket = tickets.find(
      (item) => item.status === 'queued' && item.contact.name === contactName,
    )
    expect(ticket).toBeTruthy()
    expect((await api.post(`/api/tickets/${ticket!.id}/assign`)).ok()).toBeTruthy()
    if (pending) {
      expect(
        (
          await api.post(`/api/tickets/${ticket!.id}/pending`, {
            data: { reason: 'Aguardando retorno do órgão' },
          })
        ).ok(),
      ).toBeTruthy()
    }
    return ticket!
  } finally {
    await api.dispose()
  }
}

async function receiveQueued(
  baseURL: string,
  sectorId: number,
  agentEmail: string,
  contactName: string,
) {
  const api = await apiAs(baseURL, agentEmail)
  try {
    expect(
      (
        await api.post(`/api/test/messaging/sectors/${sectorId}/receive`, {
          data: {
            externalMessageId: `E2E-${unique().id}`,
            phone: unique().phone,
            contactName,
            body: 'Olá',
          },
        })
      ).ok(),
    ).toBeTruthy()
  } finally {
    await api.dispose()
  }
}

test('Chamados funciona no menu recolhido e no celular', async ({ page, baseURL }) => {
  const { agent } = await seedSector(baseURL!)
  await signIn(page, agent, userPassword)
  await page.getByRole('button', { name: 'Recolher menu' }).click()
  const link = page.getByRole('link', { name: 'Chamados', exact: true })
  await link.hover()
  await expect(page.locator('[data-slot="tooltip-content"]', { hasText: 'Chamados' })).toBeVisible()
  await link.click()
  await expect(link).toHaveAttribute('aria-current', 'page')
  await page.setViewportSize({ width: 390, height: 800 })
  await page.getByRole('banner').getByRole('button', { name: 'Abrir menu' }).click()
  const mobileLink = page.getByRole('link', { name: 'Chamados', exact: true })
  await expect(mobileLink).toBeVisible()
  await mobileLink.click()
  await expect(page).toHaveURL(/\/chamados$/)
})

test('menu Chamados abre a tela sem chamados', async ({ page, baseURL }) => {
  const { agent } = await seedSector(baseURL!)
  await signIn(page, agent, userPassword)
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  await expect(page).toHaveURL(/\/chamados$/)
  await expect(page.getByText('Sem atendimentos disponíveis')).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Fila' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Chamados', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  )
})

test('assumir pela fila abre o chamado e o painel tem as abas novas, sem Assuntos', async ({
  page,
  request,
  baseURL,
  browser,
}) => {
  const { sector, agent, supervisor } = await seedSector(baseURL!)
  const received = await request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
    data: {
      externalMessageId: `E2E-${unique().id}`,
      phone: unique().phone,
      contactName: 'Cliente da fila com nome bastante comprido',
      body: 'Olá',
    },
  })
  expect(received.ok()).toBeTruthy()
  await signIn(page, agent, userPassword)
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  await page
    .getByRole('button', { name: 'Assumir chamado de Cliente da fila com nome bastante comprido' })
    .click()
  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  const title = page.getByRole('heading', { name: 'Cliente da fila com nome bastante comprido' })
  await expect(title).toBeVisible()
  expect(await title.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  await expect(page.getByRole('region', { name: 'Conversa', exact: true })).toContainText('Olá')
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Assuntos' })).toHaveCount(0)
  await expect(page.getByRole('tab', { name: 'Em atendimento' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Ver chamado' })).toHaveCount(0)
  for (const name of ['Detalhes', 'Notas', 'Falou com']) {
    await expect(page.getByRole('tab', { name })).toHaveCount(0)
  }
  await expect(page.getByRole('tab', { name: 'Histórico' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Chamados', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await page.getByRole('tab', { name: 'Histórico' }).click()
  const other = await request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
    data: {
      externalMessageId: `E2E-${unique().id}`,
      phone: unique().phone,
      contactName: 'Outro cliente',
      body: 'Preciso de ajuda',
    },
  })
  expect(other.ok()).toBeTruthy()
  await expect(page.getByRole('tab', { name: 'Fila, 1 a assumir' })).toContainText('1')
  const otherContext = await browser.newContext()
  const otherPage = await otherContext.newPage()
  await signIn(otherPage, supervisor, userPassword)
  await otherPage.goto(page.url())
  await expect(otherPage.getByRole('tab', { name: 'Assuntos' })).toHaveCount(0)
  await expect(otherPage.getByRole('button', { name: 'Encerrar' })).toHaveCount(0)
  await otherPage.getByRole('link', { name: 'Chamados', exact: true }).click()
  await otherPage.getByRole('button', { name: 'Assumir chamado de Outro cliente' }).click()
  await expect(page.getByRole('tab', { name: 'Fila', exact: true })).toHaveText('Fila')
  await otherContext.close()
  await chooseAction(page, 'Devolver à fila')
  await expect(page.getByRole('dialog', { name: 'Devolver à fila' })).toContainText(
    'mensagens e histórico continuam no chamado.',
  )
  await page
    .getByRole('dialog', { name: 'Devolver à fila' })
    .getByRole('button', { name: 'Devolver à fila' })
    .click()
  await expect(page).toHaveURL(/\/chamados$/)
  await expect(page.getByText('Sem atendimentos disponíveis')).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Fila, 1 a assumir' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
})

test('segunda mensagem de chamado ainda na fila atualiza a prévia nas duas sessões e mantém um só item', async ({
  page,
  request,
  baseURL,
  browser,
}) => {
  const { sector, agent, supervisor } = await seedSector(baseURL!)
  await signIn(page, agent, userPassword)
  const otherContext = await browser.newContext()
  const other = await otherContext.newPage()
  await signIn(other, supervisor, userPassword)
  for (const session of [page, other]) {
    await expect(queueOf(session).getByText('Nenhum chamado esperando.')).toBeVisible()
  }

  const { phone } = unique()
  await receiveText(request, sector.id, { phone, contactName: 'Maria Cliente', body: 'Bom dia' })
  const [ticket] = (await (await page.request.get(`/api/sectors/${sector.id}/tickets`)).json()) as {
    protocol: string
  }[]
  expect(ticket.protocol).toMatch(/^\d{4}-\d{6}$/)
  for (const session of [page, other]) {
    const item = queuedItems(session, 'Maria Cliente')
    await expect(item).toContainText('Bom dia')
    await expect(item).toContainText(ticket.protocol)
    await expect(item).toHaveCount(1)
  }

  await receiveText(request, sector.id, {
    phone,
    contactName: 'Maria Cliente',
    body: 'Preciso de ajuda',
  })
  for (const session of [page, other]) {
    const item = queuedItems(session, 'Maria Cliente')
    await expect(item).toContainText('Preciso de ajuda')
    await expect(item).not.toContainText('Bom dia')
    await expect(item).toContainText(ticket.protocol)
    await expect(item).toHaveCount(1)
    await expect(queueOf(session).getByRole('listitem')).toHaveCount(1)
    await expect(session.getByRole('tab', { name: 'Fila, 1 a assumir' })).toBeVisible()
  }
  await otherContext.close()
})

test('queda do tempo real: o aviso aparece, e ao reconectar some e a fila mostra o chamado recebido na queda', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const realtime = await holdableRealtime(page)
  await signIn(page, agent, userPassword)
  const note = page
    .getByRole('alert')
    .filter({ hasText: 'Atualização em tempo real interrompida.' })
  await expect(queueOf(page).getByText('Nenhum chamado esperando.')).toBeVisible()
  await expect.poll(() => realtime.sockets.length).toBeGreaterThan(0)
  await expect(note).toBeHidden()
  const opened = realtime.sockets.length

  await realtime.drop()
  await expect(note).toBeVisible()
  await receiveText(request, sector.id, {
    phone: unique().phone,
    contactName: 'Contato na queda',
    body: 'Olá',
  })
  await expect(queuedItems(page, 'Contato na queda')).toHaveCount(0)
  await expect(note).toBeVisible()

  realtime.restore()
  await expect.poll(() => realtime.sockets.length, { timeout: 15_000 }).toBeGreaterThan(opened)
  await expect(note).toBeHidden()
  const item = queuedItems(page, 'Contato na queda')
  await expect(item).toHaveCount(1)
  await expect(item).toContainText('Olá')
})

test('lista só atendimentos próprios, ordena pela atividade e permite alternar', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent, supervisor } = await seedSector(baseURL!)
  const receive = async (name: string, phone: string, body: string) => {
    expect(
      (
        await request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
          data: { externalMessageId: `E2E-${unique().id}`, phone, contactName: name, body },
        })
      ).ok(),
    ).toBeTruthy()
  }
  const first = unique().phone
  await receive('Primeiro cliente', first, 'Mensagem inicial')
  await signIn(page, agent, userPassword)
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  await page.getByRole('button', { name: 'Assumir chamado de Primeiro cliente' }).click()
  await receive('Segundo cliente', unique().phone, 'Segunda mensagem')
  await page.getByRole('button', { name: 'Assumir chamado de Segundo cliente' }).click()
  const mine = page.getByRole('navigation', { name: 'Meus chamados' })
  await expect(mine.getByRole('link')).toHaveCount(2)
  await expect(mine.getByRole('link').first()).toContainText('Segundo cliente')
  await expect(mine.getByRole('link').first()).toHaveAttribute('aria-current', 'page')
  await receive('Primeiro cliente', first, 'Nova atividade')
  await expect(mine.getByRole('link').first()).toContainText('Primeiro cliente')
  await expect(mine.getByRole('link').first()).toContainText('Nova atividade')
  await page.getByRole('tab', { name: 'Histórico' }).click()
  await mine.getByRole('link', { name: /Primeiro cliente/ }).click()
  await expect(page.getByRole('tab', { name: /Fila/ })).toHaveAttribute('aria-selected', 'true')
  await expect(mine.getByRole('link').first()).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('region', { name: 'Conversa', exact: true })).toContainText(
    'Nova atividade',
  )
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  await expect(page.getByText('Selecione um atendimento')).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Assuntos' })).toHaveCount(0)
  await expect(page.getByRole('tab', { name: 'Histórico' })).toHaveCount(0)
  await clearSession(page)
  await signIn(page, supervisor, userPassword)
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  await expect(page.getByText('Você não tem atendimentos ativos.')).toBeVisible()
})

test('cancelar na tela Chamados retorna ao estado sem chamado aberto', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  expect(
    (
      await request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
        data: {
          externalMessageId: `E2E-${unique().id}`,
          phone: unique().phone,
          contactName: 'Cliente cancelado',
          body: 'Olá',
        },
      })
    ).ok(),
  ).toBeTruthy()
  await signIn(page, agent, userPassword)
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  await page.getByRole('button', { name: 'Assumir chamado de Cliente cancelado' }).click()
  await chooseAction(page, 'Cancelar chamado')
  const dialog = page.getByRole('dialog', { name: 'Cancelar chamado' })
  await dialog.getByLabel('Motivo').fill('Atendimento iniciado por engano')
  await dialog.getByRole('button', { name: 'Cancelar chamado' }).click()
  await expect(page).toHaveURL(/\/chamados$/)
  await expect(page.getByText('Sem atendimentos disponíveis')).toBeVisible()
})

test('supervisor e administrador assumem na fila dos setores permitidos', async ({
  page,
  request,
  baseURL,
  browser,
}) => {
  const first = await seedSector(baseURL!)
  const second = await seedSector(baseURL!)
  for (const [sector, name] of [
    [first.sector, 'Cliente do setor'],
    [second.sector, 'Cliente de outro setor'],
  ] as const) {
    expect(
      (
        await request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
          data: {
            externalMessageId: `E2E-${unique().id}`,
            phone: unique().phone,
            contactName: name,
            body: 'Olá',
          },
        })
      ).ok(),
    ).toBeTruthy()
  }
  await signIn(page, first.supervisor, userPassword)
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  await expect(
    page.getByRole('button', { name: 'Assumir chamado de Cliente de outro setor' }),
  ).toHaveCount(0)
  await page.getByRole('button', { name: 'Assumir chamado de Cliente do setor' }).click()
  await expect(page.getByRole('navigation', { name: 'Meus chamados' })).toContainText(
    'Cliente do setor',
  )
  const adminContext = await browser.newContext()
  const adminPage = await adminContext.newPage()
  await signIn(adminPage, admin.email, admin.password)
  await adminPage.getByRole('button', { name: 'Assumir chamado de Cliente de outro setor' }).click()
  await expect(adminPage.getByRole('navigation', { name: 'Meus chamados' })).toContainText(
    'Cliente de outro setor',
  )
  await adminContext.close()
})

test('disputa na fila mostra aviso e remove o chamado já assumido', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  const { sector, agent, supervisor } = await seedSector(baseURL!)
  expect(
    (
      await request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
        data: {
          externalMessageId: `E2E-${unique().id}`,
          phone: unique().phone,
          contactName: 'Cliente disputado',
          body: 'Olá',
        },
      })
    ).ok(),
  ).toBeTruthy()
  const context = await browser.newContext()
  const other = await context.newPage()
  await other.routeWebSocket(/\/api\/ws$/, () => {})
  await signIn(other, supervisor, userPassword)
  await other.getByRole('link', { name: 'Chamados', exact: true }).click()
  const contested = other.getByRole('button', { name: 'Assumir chamado de Cliente disputado' })
  await expect(contested).toBeVisible()
  await signIn(page, agent, userPassword)
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  await page.getByRole('button', { name: 'Assumir chamado de Cliente disputado' }).click()
  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  await contested.click()
  await expect(
    other
      .getByRole('alert')
      .filter({ hasText: 'Este chamado já foi assumido por outro atendente.' }),
  ).toBeVisible()
  await expect(contested).toHaveCount(0)
  await context.close()
})

test('o aviso de disputa na fila some ao navegar e assumir de novo funciona', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  const { sector, agent, supervisor } = await seedSector(baseURL!)
  const disputed = { name: `Cliente disputado ${unique().id}`, phone: unique().phone }
  const own = { name: `Cliente próprio ${unique().id}`, phone: unique().phone }
  const later = { name: `Cliente depois ${unique().id}`, phone: unique().phone }
  for (const contact of [disputed, own, later]) {
    await receiveText(request, sector.id, {
      phone: contact.phone,
      contactName: contact.name,
      body: 'Olá',
    })
  }

  const api = await apiRequest.newContext({ baseURL })
  let ownTicketId: number
  try {
    expect(
      (
        await api.post('/api/auth/login', {
          data: { email: supervisor, password: userPassword },
        })
      ).ok(),
    ).toBeTruthy()
    ownTicketId = (
      (await (await api.get(`/api/sectors/${sector.id}/tickets`)).json()) as {
        id: number
        contact: { phone: string }
      }[]
    ).find((ticket) => ticket.contact.phone === own.phone)!.id
    expect((await api.post(`/api/tickets/${ownTicketId}/assign`)).ok()).toBeTruthy()
  } finally {
    await api.dispose()
  }

  const context = await browser.newContext()
  const other = await context.newPage()
  try {
    await other.routeWebSocket(/\/api\/ws$/, () => {})
    await signIn(other, supervisor, userPassword)
    await expect(
      other.getByRole('button', { name: `Assumir chamado de ${disputed.name}` }),
    ).toBeVisible()

    await signIn(page, agent, userPassword)
    await page.getByRole('button', { name: `Assumir chamado de ${disputed.name}` }).click()
    await expect(page.getByRole('button', { name: 'Encerrar', exact: true })).toBeVisible()

    const contested = other.getByRole('button', {
      name: `Assumir chamado de ${disputed.name}`,
    })
    await contested.click()
    const warning = other
      .getByRole('alert')
      .filter({ hasText: 'Este chamado já foi assumido por outro atendente.' })
    await expect(warning).toHaveCount(1)

    const mine = other.getByRole('navigation', { name: 'Meus chamados' })
    await mine.getByRole('link', { name: new RegExp(own.name) }).click()
    await expect(other).toHaveURL(new RegExp(`/chamados/${ownTicketId}$`))
    await expect(warning).toHaveCount(0)

    await other.goBack()
    await expect(other).toHaveURL(/\/chamados$/)
    await expect(warning).toHaveCount(0)

    await other.goForward()
    await expect(other).toHaveURL(new RegExp(`/chamados/${ownTicketId}$`))
    await expect(warning).toHaveCount(0)

    await other.keyboard.press('Escape')
    await expect(other).toHaveURL(/\/chamados$/)
    await expect(warning).toHaveCount(0)

    await other.getByRole('link', { name: 'Atendimentos', exact: true }).click()
    await expect(other).toHaveURL(/\/atendimentos$/)
    await other.getByRole('link', { name: 'Chamados', exact: true }).click()
    await expect(other).toHaveURL(/\/chamados$/)
    await expect(warning).toHaveCount(0)

    await other.getByRole('link', { name: 'Dashboard', exact: true }).click()
    await expect(other).toHaveURL(/\/dashboard$/)
    await other.getByRole('link', { name: 'Chamados', exact: true }).click()
    await expect(other).toHaveURL(/\/chamados$/)
    await expect(warning).toHaveCount(0)

    await other.getByRole('button', { name: `Assumir chamado de ${later.name}` }).click()
    await expect(other).toHaveURL(/\/chamados\/\d+$/)
    await expect(other.getByRole('button', { name: 'Encerrar', exact: true })).toBeVisible()
    await expect(other.getByRole('navigation', { name: 'Meus chamados' })).toContainText(later.name)
  } finally {
    await context.close()
  }
})

for (const action of ['Encerrar', 'Outro setor', 'Transferir'] as const) {
  test(`${action} na tela Chamados volta à lista sem chamado aberto`, async ({
    page,
    request,
    baseURL,
  }) => {
    const origin = await seedSector(baseURL!)
    const destination = await seedSector(baseURL!)
    const api = await apiRequest.newContext({ baseURL })
    expect(
      (
        await api.post('/api/auth/login', {
          data: { email: admin.email, password: admin.password },
        })
      ).ok(),
    ).toBeTruthy()
    for (const sector of [origin.sector, destination.sector]) {
      expect((await api.post(`/api/sectors/${sector.id}/connection`)).ok()).toBeTruthy()
      expect((await api.post(`/api/test/messaging/sectors/${sector.id}/pair`)).ok()).toBeTruthy()
    }
    expect(
      (
        await api.post(`/api/sectors/${origin.sector.id}/modules`, { data: { name: 'Folha' } })
      ).ok(),
    ).toBeTruthy()
    await api.dispose()
    const { id, phone } = unique()
    const contact = `Cliente ${id}`
    await seedDirectory(
      baseURL!,
      [{ name: `Prefeitura ${id}` }],
      [{ name: contact, phone, organization: 0, sector: origin.sector.id }],
    )
    expect(
      (
        await request.post(`/api/test/messaging/sectors/${origin.sector.id}/receive`, {
          data: { externalMessageId: `E2E-${id}`, phone, contactName: contact, body: 'Olá' },
        })
      ).ok(),
    ).toBeTruthy()
    await signIn(page, origin.agent, userPassword)
    await page.getByRole('link', { name: 'Chamados', exact: true }).click()
    await page.getByRole('button', { name: `Assumir chamado de ${contact}` }).click()
    if (action === 'Encerrar') await page.getByRole('button', { name: action, exact: true }).click()
    else await chooseAction(page, action)
    if (action === 'Transferir') {
      const sheet = page.getByRole('dialog', { name: 'Transferir chamado' })
      await sheet.getByRole('combobox', { name: 'Transferir para' }).click()
      await page.getByRole('option', { name: /^supervisor .* · Supervisor/ }).click()
      await sheet.getByRole('button', { name: 'Transferir' }).click()
    } else {
      const sheet = page.getByRole('dialog', {
        name: action === 'Encerrar' ? 'Encerrar chamado' : 'Transferir para outro setor',
      })
      if (action === 'Outro setor') {
        await sheet.getByLabel('Setor de destino').click()
        await page.getByRole('option', { name: destination.sector.name }).click()
        await sheet.getByRole('button', { name: 'Transferir' }).click()
      } else {
        await sheet.getByLabel('Assunto').fill('Folha de março')
        await sheet.getByLabel('Resolução').fill('Solicitação atendida.')
        await toggleModules(page, sheet, ['Folha'])
        await sheet.getByRole('button', { name: 'Encerrar' }).click()
        await sheet.getByRole('button', { name: 'Não adicionar' }).click()
      }
    }
    await expect(page).toHaveURL(/\/chamados$/)
    await expect(page.getByText('Sem atendimentos disponíveis')).toBeVisible()
  })
}

test('fila do administrador ignora setores inativos e preserva os demais perfis', async ({
  page,
  request,
  baseURL,
  browser,
}) => {
  const active = await seedSector(baseURL!)
  const inactive = await seedSector(baseURL!)
  const receive = async (sectorId: number, name: string) =>
    expect(
      (
        await request.post(`/api/test/messaging/sectors/${sectorId}/receive`, {
          data: {
            externalMessageId: `E2E-${unique().id}`,
            phone: unique().phone,
            contactName: name,
            body: 'Olá',
          },
        })
      ).ok(),
    ).toBeTruthy()
  const ownName = `Cliente próprio ${unique().id}`
  const inactiveName = `Cliente do setor inativo ${unique().id}`
  const activeName = `Cliente do setor ativo ${unique().id}`
  await receive(inactive.sector.id, ownName)
  await receive(inactive.sector.id, inactiveName)
  await receive(active.sector.id, activeName)

  await signIn(page, inactive.agent, userPassword)
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  await page.getByRole('button', { name: `Assumir chamado de ${ownName}` }).click()
  await expect(page.getByRole('navigation', { name: 'Meus chamados' })).toContainText(ownName)
  await clearSession(page)

  expect(Number.isSafeInteger(inactive.sector.id)).toBeTruthy()
  execFileSync('docker', [
    'exec',
    e2eDbContainer,
    'psql',
    '-U',
    'xet',
    '-d',
    'xet',
    '-v',
    'ON_ERROR_STOP=1',
    '-c',
    `UPDATE sectors SET active = false WHERE id = ${inactive.sector.id}`,
  ])

  const adminContext = await browser.newContext()
  const adminPage = await adminContext.newPage()
  await signIn(adminPage, admin.email, admin.password)
  await adminPage.getByRole('link', { name: 'Chamados', exact: true }).click()
  await expect(assumeIn(adminPage, activeName)).toBeVisible()
  await expect(assumeIn(adminPage, inactiveName)).toHaveCount(0)
  const queue = adminPage.getByRole('tab', { name: /^Fila/ })
  await expect
    .poll(async () => {
      const shown = await adminPage.getByRole('button', { name: /^Assumir chamado de/ }).count()
      return shown > 0 && (await queue.getAttribute('aria-label')) === `Fila, ${shown} a assumir`
    })
    .toBe(true)

  await clearSession(page)
  await signIn(page, inactive.agent, userPassword)
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  await expect(page.getByRole('navigation', { name: 'Meus chamados' })).toContainText(ownName)
  await expect(assumeIn(page, inactiveName)).toBeVisible()
  await adminContext.close()
})

test('painel de Chamados tem Fila, Pendentes, Em atendimento e Histórico, sem Assuntos', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await seedSubjects(baseURL!, sector.id, { Férias: ['Regra de férias do setor'] })
  await receiveText(request, sector.id, {
    phone: unique().phone,
    contactName: 'Cliente das abas',
    body: 'Olá',
  })
  await signIn(page, agent, userPassword)
  const panel = queueOf(page)
  const tabs = panel.getByRole('tablist')
  await expect(tabs.getByRole('tab')).toHaveCount(3)
  for (const name of ['Fila', 'Pendentes', 'Em atendimento']) {
    await expect(tabs.getByRole('tab', { name: new RegExp(`^${name}`) })).toBeVisible()
  }
  await expect(tabs.getByRole('tab', { name: 'Histórico' })).toHaveCount(0)
  await expect(tabs.getByRole('tab', { name: 'Assuntos' })).toHaveCount(0)
  await tabs.getByRole('tab', { name: 'Em atendimento' }).click()
  await expect(panel.getByText('Nenhum chamado em atendimento.')).toBeVisible()
  await tabs.getByRole('tab', { name: /^Fila/ }).click()

  await panel.getByRole('button', { name: 'Assumir chamado de Cliente das abas' }).click()
  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  await expect(tabs.getByRole('tab')).toHaveCount(4)
  for (const name of ['Fila', 'Pendentes', 'Em atendimento', 'Histórico']) {
    await expect(tabs.getByRole('tab', { name: new RegExp(`^${name}`) })).toBeVisible()
  }
  await expect(tabs.getByRole('tab', { name: 'Assuntos' })).toHaveCount(0)
  const order = await tabs
    .getByRole('tab')
    .evaluateAll((elements) =>
      elements.map(
        (element) =>
          element.getAttribute('aria-label') ?? element.textContent?.replace(/\s+/g, ' ').trim(),
      ),
    )
  expect(order.map((label) => label?.split(',')[0])).toEqual([
    'Fila',
    'Pendentes',
    'Em atendimento',
    'Histórico',
  ])
})

test('Em atendimento segue o seletor Setor do topo para administrador, supervisor e atendente', async ({
  page,
  browser,
  baseURL,
}) => {
  const first = await seedSector(baseURL!)
  const second = await seedSector(baseURL!)
  const { id } = unique()
  const firstContact = `Atendimento Primeiro ${id}`
  const secondContact = `Atendimento Segundo ${id}`
  const firstTicket = await receiveAndAssign(baseURL!, first.sector.id, first.agent, firstContact)
  await receiveAndAssign(baseURL!, second.sector.id, second.agent, secondContact)

  await signIn(page, first.supervisor, userPassword)
  await expect(page.getByRole('combobox', { name: 'Setor', exact: true })).toHaveCount(0)
  let panel = queueOf(page)
  await panel.getByRole('tab', { name: 'Em atendimento' }).click()
  const firstRow = panel
    .getByRole('list', { name: 'Chamados em atendimento' })
    .getByRole('listitem')
    .filter({ hasText: firstContact })
  await expect(firstRow).toContainText(firstTicket.protocol)
  await expect(firstRow).toContainText('Não cadastrado')
  await expect(firstRow).toContainText(agentDisplayName(first.agent))
  await expect(firstRow).toContainText(/há /)
  await expect(panel).not.toContainText(secondContact)
  await clearSession(page)

  await signIn(page, first.agent, userPassword)
  panel = queueOf(page)
  await panel.getByRole('tab', { name: 'Em atendimento' }).click()
  await expect(
    panel
      .getByRole('list', { name: 'Chamados em atendimento' })
      .getByRole('listitem')
      .filter({ hasText: firstContact }),
  ).toContainText('Você')
  await expect(panel).not.toContainText(secondContact)

  const adminContext = await browser.newContext()
  const adminPage = await adminContext.newPage()
  await adminPage.route('**/api/dashboard/tickets**', async (route) => {
    const url = new URL(route.request().url())
    if (!url.searchParams.has('sectorId')) {
      for (const sectorId of [first.sector.id, second.sector.id]) {
        url.searchParams.append('sectorId', String(sectorId))
      }
    }
    await route.continue({ url: url.toString() })
  })
  await signIn(adminPage, admin.email, admin.password)
  const adminPanel = queueOf(adminPage)
  await adminPanel.getByRole('tab', { name: 'Em atendimento' }).click()
  const adminList = adminPanel.getByRole('list', { name: 'Chamados em atendimento' })
  const adminFirst = adminList.getByRole('listitem').filter({ hasText: firstContact })
  const adminSecond = adminList.getByRole('listitem').filter({ hasText: secondContact })
  await expect(adminFirst).toContainText(first.sector.name)
  await expect(adminSecond).toContainText(second.sector.name)
  const picker = adminPage.getByRole('combobox', { name: 'Setor', exact: true })
  await picker.click()
  await adminPage.getByRole('option', { name: first.sector.name, exact: true }).click()
  await expect(adminPage).toHaveURL(new RegExp(`setor=${first.sector.id}`))
  await expect(adminFirst).toBeVisible()
  await expect(adminSecond).toHaveCount(0)
  await expect(adminFirst).not.toContainText(first.sector.name)
  await adminContext.close()
})

test('Em atendimento pagina de 5 em 5 com altura fixa, página local, atualização ao vivo e vazio', async ({
  page,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const { id } = unique()
  await signIn(page, agent, userPassword)
  const panel = queueOf(page)
  const tabs = panel.getByRole('tablist')
  await tabs.getByRole('tab', { name: 'Em atendimento' }).click()
  await expect(panel.getByText('Nenhum chamado em atendimento.')).toBeVisible()
  const emptyHeight = (await panel.boundingBox())!.height
  const urlBefore = page.url()

  const names = Array.from({ length: 6 }, (_, index) => `Atend pag ${id} ${index + 1}`)
  for (const name of names.slice(0, 5)) {
    await receiveAndAssign(baseURL!, sector.id, agent, name)
  }
  const list = panel.getByRole('list', { name: 'Chamados em atendimento' })
  await expect(list.getByRole('listitem')).toHaveCount(5)
  for (const [index, name] of names.slice(0, 5).reverse().entries()) {
    await expect(list.getByRole('listitem').nth(index)).toContainText(name)
  }
  await expect(panel.getByRole('button', { name: 'Próxima' })).toHaveCount(0)
  const fullHeight = (await list.boundingBox())!.height

  await receiveAndAssign(baseURL!, sector.id, agent, names[5])
  await expect(list.getByRole('listitem')).toHaveCount(5)
  await expect(list.getByRole('listitem').first()).toContainText(names[5])
  const next = panel.getByRole('button', { name: 'Próxima' })
  await expect(next).toBeVisible()
  expect(await list.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)

  await next.click()
  await expect(list.getByRole('listitem')).toHaveCount(1)
  await expect(list.getByRole('listitem').first()).toContainText(names[0])
  expect((await list.boundingBox())!.height).toBe(fullHeight)
  expect((await panel.boundingBox())!.height).toBe(emptyHeight)
  expect(page.url()).toBe(urlBefore)
  await expect(page).not.toHaveURL(/pagina/)
  await expect(panel.getByRole('button', { name: 'Anterior' })).toBeVisible()
  await panel.getByRole('button', { name: 'Anterior' }).click()
  await expect(list.getByRole('listitem')).toHaveCount(5)
})

test('clicar em Em atendimento abre a janela de visualizar sem trocar de rota e devolve o foco', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const { id } = unique()
  const otherName = `Outro em atendimento ${id}`
  await receiveAndAssign(baseURL!, sector.id, agent, otherName, {
    body: 'Conversa do outro chamado',
  })
  const currentName = `Chamado aberto ${id}`
  await receiveText(request, sector.id, {
    phone: unique().phone,
    contactName: currentName,
    body: 'Conversa do chamado aberto',
  })
  await signIn(page, agent, userPassword)
  const panel = queueOf(page)
  await panel.getByRole('button', { name: `Assumir chamado de ${currentName}` }).click()
  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  const openUrl = page.url()
  await panel.getByRole('tab', { name: 'Em atendimento' }).click()
  const list = panel.getByRole('list', { name: 'Chamados em atendimento' })
  const trigger = list
    .getByRole('listitem')
    .filter({ hasText: otherName })
    .getByRole('button', { name: otherName })
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: otherName })
  await expect(dialog).toBeVisible()
  await expect(page).toHaveURL(openUrl)
  await expect(dialog).toContainText('Conversa do outro chamado')
  await expect(dialog).toContainText('Em atendimento')
  await expect(dialog.getByRole('status', { name: 'Só leitura' })).toContainText(
    'Em atendimento com',
  )
  await expect(dialog.getByRole('textbox', { name: 'Mensagem' })).toHaveCount(0)
  await expect(dialog.getByRole('button', { name: 'Encerrar', exact: true })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Fechar' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page).toHaveURL(openUrl)
  await expect(trigger).toBeFocused()
  await expect(panel.getByRole('tab', { name: 'Em atendimento' })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(page.getByRole('region', { name: 'Conversa', exact: true })).toContainText(
    'Conversa do chamado aberto',
  )
  await trigger.click()
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await expect(page).toHaveURL(openUrl)
})

test('as quatro abas cabem no painel de 320px e no celular nos três tamanhos de texto', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(120_000)
  const { sector, agent } = await seedSector(baseURL!)
  const { id } = unique()
  const currentName = `Atual painel ${id}`
  const currentTicket = await receiveAndAssign(baseURL!, sector.id, agent, currentName)
  await receiveQueued(baseURL!, sector.id, agent, `Na fila painel ${id}`)
  await receiveAndAssign(baseURL!, sector.id, agent, `Pendente painel ${id}`, { pending: true })
  await signIn(page, agent, userPassword)
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 390, height: 800 },
  ]) {
    await page.setViewportSize(viewport)
    for (const size of ['', 'large', 'larger']) {
      await page.evaluate((value) => {
        if (value) localStorage.setItem('text-size', value)
        else localStorage.removeItem('text-size')
      }, size)
      await page.goto(`/chamados/${currentTicket.id}`)
      if (viewport.width < 1280) {
        await page
          .getByRole('tablist', { name: 'Mostrar' })
          .getByRole('tab', { name: /^Fila/ })
          .click()
      }
      const panel = queueOf(page)
      const tabs = panel.getByRole('tablist')
      await expect(tabs.getByRole('tab')).toHaveCount(4)
      await tabs.getByRole('tab', { name: 'Em atendimento' }).click()
      for (const name of ['Fila', 'Pendentes', 'Em atendimento', 'Histórico']) {
        const tab = tabs.getByRole('tab', { name: new RegExp(`^${name}`) })
        await expect(tab).toBeVisible()
        expect(
          await tab.evaluate((element) => element.scrollWidth <= element.clientWidth),
          `aba ${name} texto ${size || 'padrão'} largura ${viewport.width}`,
        ).toBe(true)
      }
      expect(
        await tabs.evaluate((element) => element.scrollWidth <= element.clientWidth),
        `abas texto ${size || 'padrão'} largura ${viewport.width}`,
      ).toBe(true)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        `página texto ${size || 'padrão'} largura ${viewport.width}`,
      ).toBe(true)
      const list = panel.getByRole('list', { name: 'Chamados em atendimento' })
      await expect(list).toBeVisible()
      expect(await list.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
        true,
      )
      expect(
        await list
          .getByRole('listitem')
          .first()
          .evaluate((element) => element.scrollWidth <= element.clientWidth),
      ).toBe(true)
    }
  }
})

test('o cabeçalho do chamado mostra o órgão do contato e o acompanha no cadastro', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const receive = (message: { phone: string; contactName: string; body: string }) =>
    request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
      data: { externalMessageId: `E2E-${unique().id}`, ...message },
    })
  const heading = (name: string) => page.getByRole('heading', { name, exact: true })

  const registered = unique()
  const organization = `Prefeitura Municipal de São José do Rio Preto ${registered.id}`
  const contact = `Maria Aparecida dos Santos ${registered.id}`
  await seedDirectory(
    baseURL!,
    [{ name: organization }],
    [{ name: contact, phone: registered.phone, organization: 0, sector: sector.id }],
  )
  expect(
    (await receive({ phone: registered.phone, contactName: contact, body: 'Bom dia' })).ok(),
  ).toBeTruthy()

  await signIn(page, agent, userPassword)
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  await page.getByRole('button', { name: `Assumir chamado de ${contact}` }).click()
  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  const fullTitle = `${contact} · ${organization} — ${defaultMunicipality}`
  await expect(heading(fullTitle)).toBeVisible()
  const ticketId = Number(new URL(page.url()).pathname.split('/').pop())
  const detail = (await (await page.request.get(`/api/tickets/${ticketId}`)).json()) as {
    protocol: string
  }
  const header = heading(fullTitle).locator('xpath=ancestor::header')
  await expect(header).not.toContainText('Chamados ·')
  await expect(header.getByRole('button', { name: 'Copiar telefone' })).toBeVisible()
  await expect(header).toContainText(sector.name)
  await expect(header).toContainText(detail.protocol)
  const subtitleBox = (await header.locator('p', { hasText: detail.protocol }).boundingBox())!
  const titleBox = (await heading(fullTitle).boundingBox())!
  expect(subtitleBox.y).toBeGreaterThanOrEqual(titleBox.y + titleBox.height - 1)

  await page.setViewportSize({ width: 390, height: 800 })
  const title = heading(fullTitle)
  await expect(title).toBeVisible()
  expect(await title.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  await expect(page.getByRole('button', { name: 'Encerrar', exact: true })).toBeVisible()
  await page.setViewportSize({ width: 1280, height: 720 })

  const unknown = unique()
  const name = `Bruno ${unknown.id}`
  expect(
    (await receive({ phone: unknown.phone, contactName: name, body: 'Preciso de ajuda' })).ok(),
  ).toBeTruthy()
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  await page.getByRole('button', { name: `Assumir chamado de ${name}` }).click()
  await expect(heading(name)).toBeVisible()
  await page.evaluate(() => {
    ;(window as Window & { __semRecarregar?: boolean }).__semRecarregar = true
  })
  await page
    .getByRole('region', { name: 'Conversa', exact: true })
    .getByRole('button', { name: 'Cadastrar contato' })
    .click()
  const sheet = page.getByRole('dialog', { name: 'Cadastrar contato' })
  await sheet.getByLabel('Órgão').fill(organization)
  await page.getByRole('option', { name: organization }).click()
  await sheet.getByRole('button', { name: 'Cadastrar contato' }).click()
  await expect(page.getByText('Contato salvo')).toBeVisible()
  await expect(heading(`${name} · ${organization} — ${defaultMunicipality}`)).toBeVisible()
  expect(
    await page.evaluate(() => (window as Window & { __semRecarregar?: boolean }).__semRecarregar),
  ).toBe(true)
})
