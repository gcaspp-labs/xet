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
  clearSession,
  defaultMunicipality,
  e2eDbContainer,
  login,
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
  page.getByRole('region', { name: 'Fila, pendentes, assuntos e histórico' })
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

test('assumir pela fila abre o chamado e permite consultar assuntos', async ({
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
  await page.getByRole('tab', { name: 'Assuntos' }).click()
  await expect(page.getByRole('searchbox', { name: 'Buscar assuntos e soluções' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Ver chamado' })).toHaveCount(0)
  for (const name of ['Detalhes', 'Notas', 'Falou com']) {
    await expect(page.getByRole('tab', { name })).toHaveCount(0)
  }
  await expect(page.getByRole('tab', { name: 'Histórico' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Chamados', exact: true })).toHaveAttribute(
    'aria-current',
    'page',
  )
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
  await page.getByRole('tab', { name: 'Assuntos' }).click()
  await mine.getByRole('link', { name: /Primeiro cliente/ }).click()
  await expect(page.getByRole('tab', { name: /Fila/ })).toHaveAttribute('aria-selected', 'true')
  await expect(mine.getByRole('link').first()).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('region', { name: 'Conversa', exact: true })).toContainText(
    'Nova atividade',
  )
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  await expect(page.getByText('Selecione um atendimento')).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Assuntos' })).toHaveCount(0)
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

test('a busca de Assuntos é lembrada por chamado e a Fila abre ao trocar', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await seedSubjects(baseURL!, sector.id, {
    Férias: ['Regra de férias do setor'],
    Ponto: ['Regra do ponto eletrônico'],
  })
  for (const name of ['Cliente A', 'Cliente B']) {
    expect(
      (
        await request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
          data: {
            externalMessageId: `E2E-${unique().id}`,
            phone: unique().phone,
            contactName: name,
            body: 'Preciso de ajuda',
          },
        })
      ).ok(),
    ).toBeTruthy()
  }
  await signIn(page, agent, userPassword)
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  const mine = page.getByRole('navigation', { name: 'Meus chamados' })
  const search = page.getByRole('searchbox', { name: 'Buscar assuntos e soluções' })
  const vacation = page.getByText('Regra de férias do setor')
  const timeclock = page.getByText('Regra do ponto eletrônico')
  const fila = page.getByRole('tab', { name: /Fila/ })
  const openSubjects = () => page.getByRole('tab', { name: 'Assuntos' }).click()

  await assumeIn(page, 'Cliente A').click()
  await expect(mine.getByRole('link', { name: /Cliente A/ })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await openSubjects()
  await search.fill('ferias')
  await expect(vacation).toBeVisible()
  await expect(timeclock).toHaveCount(0)

  await fila.click()
  await assumeIn(page, 'Cliente B').click()
  await expect(mine.getByRole('link', { name: /Cliente B/ })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await expect(fila).toHaveAttribute('aria-selected', 'true')
  await openSubjects()
  await expect(search).toHaveValue('')
  await expect(vacation).toBeVisible()
  await expect(timeclock).toBeVisible()
  await search.fill('ponto')
  await expect(timeclock).toBeVisible()
  await expect(vacation).toHaveCount(0)

  await mine.getByRole('link', { name: /Cliente A/ }).click()
  await expect(fila).toHaveAttribute('aria-selected', 'true')
  await openSubjects()
  await expect(search).toHaveValue('ferias')
  await expect(vacation).toBeVisible()
  await expect(timeclock).toHaveCount(0)

  await mine.getByRole('link', { name: /Cliente B/ }).click()
  await expect(fila).toHaveAttribute('aria-selected', 'true')
  await openSubjects()
  await expect(search).toHaveValue('ponto')

  await page.reload()
  await expect(fila).toHaveAttribute('aria-selected', 'true')
  await openSubjects()
  await expect(search).toHaveValue('')
  await search.fill('ponto')
  await mine.getByRole('link', { name: /Cliente A/ }).click()
  await openSubjects()
  await expect(search).toHaveValue('')

  await mine.getByRole('link', { name: /Cliente B/ }).click()
  await openSubjects()
  await expect(search).toHaveValue('ponto')
  await page.getByRole('button', { name: 'Configurações' }).click()
  await page.getByRole('menuitem', { name: 'Sair' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await login(page, agent, userPassword)
  await expect(page).not.toHaveURL(/\/login$/)
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  await mine.getByRole('link', { name: /Cliente B/ }).click()
  await openSubjects()
  await expect(search).toHaveValue('')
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
