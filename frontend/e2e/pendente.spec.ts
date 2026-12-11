import { expect, request as apiRequest, type Page } from '@playwright/test'
import {
  admin,
  chooseAction,
  openQueued,
  queuedTicketId,
  recordToasts,
  seedClosedTicket,
  seedPendingWithNewTicket,
  seedSector,
  signIn,
  unique,
  userPassword,
  test,
} from './fixtures'

async function apiAs(baseURL: string, email: string, password = userPassword) {
  const api = await apiRequest.newContext({ baseURL })
  try {
    expect((await api.post('/api/auth/login', { data: { email, password } })).ok()).toBeTruthy()
  } catch (error) {
    await api.dispose()
    throw error
  }
  return api
}

async function connectedSector(baseURL: string) {
  const seed = await seedSector(baseURL)
  const api = await apiAs(baseURL, admin.email, admin.password)
  try {
    expect((await api.post(`/api/sectors/${seed.sector.id}/connection`)).ok()).toBeTruthy()
    expect((await api.post(`/api/test/messaging/sectors/${seed.sector.id}/pair`)).ok()).toBeTruthy()
  } finally {
    await api.dispose()
  }
  return seed
}

async function receive(
  baseURL: string,
  sectorId: number,
  contact: string,
  body = 'Preciso de ajuda com o alvará',
  phone = unique().phone,
) {
  const api = await apiRequest.newContext({ baseURL })
  try {
    expect(
      (
        await api.post(`/api/test/messaging/sectors/${sectorId}/receive`, {
          data: { externalMessageId: `E2E-${unique().id}`, phone, contactName: contact, body },
        })
      ).ok(),
    ).toBeTruthy()
  } finally {
    await api.dispose()
  }
  return phone
}

async function addAgent(baseURL: string, sectorId: number) {
  const api = await apiAs(baseURL, admin.email, admin.password)
  const { id } = unique()
  const email = `agent2.${id}@e2e.test`
  try {
    expect(
      (
        await api.post('/api/users', {
          data: {
            name: `agent2 ${id}`,
            email,
            role: 'agent',
            sectorId,
            password: userPassword,
          },
        })
      ).ok(),
    ).toBeTruthy()
  } finally {
    await api.dispose()
  }
  return email
}

const agentNameOf = (email: string) => {
  const match = /^(agent2?)\.(\d+)@/.exec(email)
  return match ? `${match[1]} ${match[2]}` : email
}

const pendingTab = (page: Page) =>
  page.getByRole('region', { name: 'Fila, pendentes, assuntos e histórico' })

const pendingList = (page: Page) => pendingTab(page).locator('[role="tabpanel"]:visible')

const pendingRow = (page: Page, contact: string) =>
  pendingList(page)
    .getByRole('listitem')
    .filter({ hasText: contact })
    .filter({ has: page.getByRole('button', { name: `Retomar chamado de ${contact}` }) })

async function markPending(page: Page, contact: string, phone: string, reason: string) {
  await openQueued(page, contact, phone)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Encerrar' })).toBeVisible()
  await chooseAction(page, 'Colocar como pendente')
  const dialog = page.getByRole('dialog', { name: 'Colocar como pendente' })
  await dialog.getByLabel('Motivo').fill(reason)
  await dialog.getByRole('button', { name: 'Colocar como pendente' }).click()
  await expect(page.getByText('Chamado marcado como pendente')).toBeVisible()
  await expect(page).toHaveURL(/\/chamados$/)
}

async function protocolOf(page: Page, ticketId: number) {
  const ticket = (await (await page.request.get(`/api/tickets/${ticketId}`)).json()) as {
    protocol: string
  }
  return ticket.protocol
}

declare global {
  interface Window {
    __resumeToastSeenAt: number
    __resumeToastGoneAt: number
  }
}

// O aviso de falha ao retomar é um toast que, sozinho, dura 2,5 s. Medir quanto tempo ele fica
// na tela prova que quem o removeu foi a navegação, e não o tempo padrão do toast.
async function watchResumeToast(page: Page) {
  await page.addInitScript(() => {
    const present = () =>
      [...document.querySelectorAll('[data-sonner-toast]')].some((node) => {
        const box = node.getBoundingClientRect()
        return (
          box.width > 0 &&
          box.height > 0 &&
          node.checkVisibility({ visibilityProperty: true }) &&
          (node.textContent ?? '').includes('Este contato tem o chamado')
        )
      })
    const check = () => {
      const visible = present()
      if (visible && window.__resumeToastSeenAt === 0) window.__resumeToastSeenAt = Date.now()
      if (!visible && window.__resumeToastSeenAt !== 0 && window.__resumeToastGoneAt === 0) {
        window.__resumeToastGoneAt = Date.now()
      }
    }
    new MutationObserver(check).observe(document, { childList: true, subtree: true })
    setInterval(check, 25)
  })
  return {
    reset: () =>
      page.evaluate(() => {
        window.__resumeToastSeenAt = 0
        window.__resumeToastGoneAt = 0
      }),
    read: () =>
      page.evaluate(() => ({
        seenAt: window.__resumeToastSeenAt,
        goneAt: window.__resumeToastGoneAt,
      })),
  }
}

test('o responsável marca como pendente e o chamado sai de Meus chamados para a aba Pendentes', async ({
  page,
  baseURL,
}) => {
  const { sector, agent } = await connectedSector(baseURL!)
  const contact = `Maria ${unique().id}`
  const phone = await receive(baseURL!, sector.id, contact)
  const agentName = agentNameOf(agent)

  await signIn(page, agent, userPassword)
  const ticketId = await queuedTicketId(page, phone)
  const protocol = await protocolOf(page, ticketId)
  const reason = 'Aguardando retorno do desenvolvimento sobre o erro no anexo'

  await markPending(page, contact, phone, reason)

  await expect(page.getByRole('region', { name: 'Conversa', exact: true })).toHaveCount(0)
  await expect(page.getByRole('navigation', { name: 'Meus chamados' })).toHaveCount(0)

  await pendingTab(page)
    .getByRole('tab', { name: /^Pendentes/ })
    .click()
  const row = pendingRow(page, contact)
  await expect(row).toBeVisible()
  await expect(row).toContainText('Não cadastrado')
  await expect(row).toContainText(protocol)
  await expect(row).toContainText(reason)
  await expect(row).toContainText(`por ${agentName}`)
  await expect(row).toContainText('agora')
  await expect(row.getByRole('button', { name: `Retomar chamado de ${contact}` })).toBeVisible()
})

test('sem motivo a janela avisa; cancelar não muda nada, e quem não é o responsável não vê a ação', async ({
  page,
  browser,
  baseURL,
}) => {
  const { sector, agent } = await connectedSector(baseURL!)
  const colleague = await addAgent(baseURL!, sector.id)
  const contact = `Bruno ${unique().id}`
  const phone = await receive(baseURL!, sector.id, contact)

  await signIn(page, agent, userPassword)
  await openQueued(page, contact, phone)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Encerrar' })).toBeVisible()
  const url = page.url()

  await chooseAction(page, 'Colocar como pendente')
  const dialog = page.getByRole('dialog', { name: 'Colocar como pendente' })
  await dialog.getByRole('button', { name: 'Colocar como pendente' }).click()
  await expect(dialog.getByText('Informe o motivo do pendente.')).toBeVisible()
  await expect(dialog.getByLabel('Motivo')).toHaveAttribute('aria-invalid', 'true')

  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  await expect(page.getByRole('button', { name: 'Encerrar' })).toBeVisible()

  const context = await browser.newContext()
  try {
    const other = await context.newPage()
    await signIn(other, colleague, userPassword)
    await other.goto(url)
    await expect(other.getByRole('heading', { name: contact })).toBeVisible()
    await expect(other.getByRole('button', { name: 'Mais ações' })).toHaveCount(0)
    await expect(other.getByRole('button', { name: 'Encerrar' })).toHaveCount(0)
    await expect(other.getByRole('textbox', { name: 'Mensagem' })).toHaveCount(0)
  } finally {
    await context.close()
  }
})

test('outro atendente abre o pendente só leitura e o retoma, e o chamado abre em Meus chamados dele', async ({
  page,
  browser,
  baseURL,
}) => {
  const { sector, agent } = await connectedSector(baseURL!)
  const colleague = await addAgent(baseURL!, sector.id)
  const contact = `Carla ${unique().id}`
  const phone = await receive(baseURL!, sector.id, contact)
  const reason = 'Depende da liberação de acesso ao sistema pelo órgão'

  await signIn(page, agent, userPassword)
  const ticketId = await queuedTicketId(page, phone)
  await markPending(page, contact, phone, reason)

  const context = await browser.newContext()
  try {
    const other = await context.newPage()
    await signIn(other, colleague, userPassword)
    await other.goto(`/chamados/${ticketId}`)
    await expect(other.getByRole('heading', { name: contact })).toBeVisible()

    await expect(other.getByText(`Pendente: ${reason}`)).toBeVisible()
    await expect(
      other.getByText('Somente leitura. Retome o chamado para responder ao contato.'),
    ).toBeVisible()
    await expect(other.getByRole('textbox', { name: 'Mensagem' })).toHaveCount(0)
    await expect(other.getByRole('button', { name: 'Mais ações' })).toHaveCount(0)
    for (const action of ['Encerrar', 'Devolver à fila', 'Transferir', 'Outro setor']) {
      await expect(other.getByRole('button', { name: action, exact: true })).toHaveCount(0)
    }

    await other.getByRole('button', { name: 'Retomar', exact: true }).click()
    await expect(other.getByText('Chamado retomado')).toBeVisible()
    await expect(other.getByRole('textbox', { name: 'Mensagem' })).toBeVisible()
    await expect(
      other.getByRole('navigation', { name: 'Meus chamados' }).getByRole('link', {
        name: new RegExp(contact),
      }),
    ).toBeVisible()
    await expect(other.getByText('Pendente:')).toHaveCount(0)
  } finally {
    await context.close()
  }
})

test('quem não é do setor do pendente não vê o Retomar, mesmo conseguindo abrir o chamado', async ({
  page,
  baseURL,
}) => {
  const pendingSector = await seedSector(baseURL!)
  const outsider = await seedSector(baseURL!)
  const contact = `Helena ${unique().id}`
  const ticketId = 990001
  const now = new Date().toISOString()
  await page.route(`**/api/tickets/${ticketId}`, (route) =>
    route.fulfill({
      json: {
        id: ticketId,
        protocol: '2026-099999',
        status: 'pending',
        channel: 'whatsapp',
        sector: { id: pendingSector.sector.id, name: pendingSector.sector.name },
        arrivedAt: now,
        assignedAt: now,
        startedAt: now,
        endedAt: null,
        closedAt: null,
        subject: null,
        resolution: null,
        contact: { id: 1, name: contact, phone: '5511999999999', registered: true },
        organization: null,
        assignee: { id: 1, name: 'Outro atendente' },
        closedBy: null,
        closureType: null,
        pending: {
          reason: 'Aguardando retorno do órgão',
          by: { id: 1, name: 'Outro atendente' },
          at: now,
        },
        previous: null,
        next: null,
      },
    }),
  )

  await signIn(page, outsider.agent, userPassword)
  await page.goto(`/chamados/${ticketId}`)
  await expect(page.getByRole('heading', { name: contact })).toBeVisible()
  await expect(
    page.getByText('Somente leitura. Retome o chamado para responder ao contato.'),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Retomar', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Mais ações' })).toHaveCount(0)
})

test('retomar com outro chamado do contato aberto mostra o aviso e nada muda', async ({
  page,
  browser,
  baseURL,
}) => {
  const { sector, agent } = await connectedSector(baseURL!)
  const colleague = await addAgent(baseURL!, sector.id)
  const contact = `Diego ${unique().id}`
  const phone = await receive(baseURL!, sector.id, contact)

  await signIn(page, agent, userPassword)
  await markPending(page, contact, phone, 'Cliente vai confirmar o número do protocolo antigo')

  await receive(baseURL!, sector.id, contact, 'Voltei, consegue ver agora?', phone)

  const context = await browser.newContext()
  try {
    const other = await context.newPage()
    await signIn(other, colleague, userPassword)
    const secondId = await queuedTicketId(other, phone)
    await openQueued(other, contact, phone)
    await other.getByRole('button', { name: 'Assumir', exact: true }).click()
    await expect(other.getByRole('button', { name: 'Encerrar' })).toBeVisible()
    const secondProtocol = await protocolOf(other, secondId)
    const colleagueName = agentNameOf(colleague)

    await other.goto('/chamados')
    await pendingTab(other)
      .getByRole('tab', { name: /^Pendentes/ })
      .click()
    const row = pendingRow(other, contact)
    await expect(row).toBeVisible()
    await row.getByRole('button', { name: `Retomar chamado de ${contact}` }).click()
    const notice = other.locator('[data-sonner-toast]', { hasText: 'Este contato tem o chamado' })
    await expect(notice).toContainText(
      `Este contato tem o chamado ${secondProtocol} aberto com ${colleagueName}`,
    )
    await expect(notice).toContainText('Encerre esse chamado ou use Retomar chamado a partir dele.')
    await expect(pendingTab(other).getByRole('alert')).toHaveCount(0)
    await expect(row).toBeVisible()
    await expect(other).toHaveURL(/\/chamados$/)
  } finally {
    await context.close()
  }
})

test('o aviso de falha ao retomar some em cada caminho de navegação e retomar de novo funciona', async ({
  page,
  baseURL,
}) => {
  test.slow()
  const { sector, agent } = await connectedSector(baseURL!)
  const contact = `Helena ${unique().id}`
  const phone = await receive(baseURL!, sector.id, contact)

  const lifetime = await watchResumeToast(page)
  await signIn(page, agent, userPassword)
  const pendingId = await queuedTicketId(page, phone)
  await markPending(page, contact, phone, 'Aguardando o protocolo antigo')

  await receive(baseURL!, sector.id, contact, 'Voltei, consegue ver agora?', phone)
  const queuedId = await queuedTicketId(page, phone)

  const warning = page.locator('[data-sonner-toast]', { hasText: 'Este contato tem o chamado' })
  const pendings = () => pendingTab(page).getByRole('tab', { name: /^Pendentes/ })
  const openPendingFromList = () => page.getByRole('button', { name: contact, exact: true })
  const resumeFromList = () =>
    pendingRow(page, contact)
      .getByRole('button', { name: `Retomar chamado de ${contact}` })
      .click()
  const failFromList = async () => {
    await pendings().click()
    await lifetime.reset()
    await resumeFromList()
    await expect(warning).toHaveCount(1)
  }
  const failFromOpenTicket = async () => {
    await lifetime.reset()
    await page.getByRole('button', { name: 'Retomar', exact: true }).click()
    await expect(warning).toHaveCount(1)
  }
  const expectGoneByNavigation = async () => {
    await expect(warning).toHaveCount(0)
    const { seenAt, goneAt } = await lifetime.read()
    expect(
      seenAt,
      'o aviso de falha ao retomar deveria aparecer no contexto da falha',
    ).toBeGreaterThan(0)
    expect(goneAt, 'o aviso deveria sair da tela').toBeGreaterThan(0)
    expect(
      goneAt - seenAt,
      'o aviso deveria sumir ao navegar, e não pelo tempo padrão do toast',
    ).toBeLessThan(2000)
  }

  // abrir outro chamado
  await failFromList()
  await openPendingFromList().click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${pendingId}$`))
  await expectGoneByNavigation()

  // Esc
  await failFromOpenTicket()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/chamados$/)
  await expectGoneByNavigation()

  // voltar do navegador
  await pendings().click()
  await openPendingFromList().click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${pendingId}$`))
  await failFromOpenTicket()
  await page.goBack()
  await expect(page).toHaveURL(/\/chamados$/)
  await expectGoneByNavigation()

  // avançar do navegador, abrindo outro chamado de novo
  await failFromList()
  await page.goForward()
  await expect(page).toHaveURL(new RegExp(`/chamados/${pendingId}$`))
  await expectGoneByNavigation()

  // sair para Atendimentos
  await failFromOpenTicket()
  await page.getByRole('link', { name: 'Atendimentos', exact: true }).click()
  await expect(page).toHaveURL(/\/atendimentos$/)
  await expectGoneByNavigation()

  // sair para o Dashboard
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  await expect(page).toHaveURL(/\/chamados$/)
  await failFromList()
  await page.getByRole('link', { name: 'Dashboard', exact: true }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expectGoneByNavigation()

  // depois de tudo, retomar de novo funciona
  expect(
    (await page.request.post(`/api/tickets/${queuedId}/cancel`, { data: { reason: '' } })).ok(),
  ).toBeTruthy()
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  await expect(page).toHaveURL(/\/chamados$/)
  await pendings().click()
  await lifetime.reset()
  await resumeFromList()
  await expect(page.getByText('Chamado retomado')).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/chamados/${pendingId}$`))
  await expect(page.getByRole('button', { name: 'Encerrar', exact: true })).toBeVisible()
})

test('o erro ao retomar o pendente aberto aparece uma vez só', async ({
  page,
  browser,
  baseURL,
}) => {
  const { sector, agent } = await connectedSector(baseURL!)
  const colleague = await addAgent(baseURL!, sector.id)
  const contact = `Gabi ${unique().id}`
  const phone = await receive(baseURL!, sector.id, contact)

  await signIn(page, agent, userPassword)
  const pendingId = await queuedTicketId(page, phone)
  await markPending(page, contact, phone, 'Aguardando o número do protocolo antigo')

  await receive(baseURL!, sector.id, contact, 'Voltei, consegue ver agora?', phone)
  const context = await browser.newContext()
  try {
    const other = await context.newPage()
    const toasts = await recordToasts(other)
    await signIn(other, colleague, userPassword)
    const secondId = await queuedTicketId(other, phone)
    const secondProtocol = await protocolOf(other, secondId)
    await openQueued(other, contact, phone)
    await other.getByRole('button', { name: 'Assumir', exact: true }).click()
    await expect(other.getByRole('button', { name: 'Encerrar' })).toBeVisible()

    await other.goto('/chamados')
    await pendingTab(other)
      .getByRole('tab', { name: /^Pendentes/ })
      .click()
    await pendingRow(other, contact).getByRole('button', { name: contact, exact: true }).click()
    await expect(other).toHaveURL(new RegExp(`/chamados/${pendingId}$`))
    await other.getByRole('button', { name: 'Retomar', exact: true }).click()

    await expect(other.getByText(/Este contato tem o chamado/)).toHaveCount(1)
    await expect(
      other.locator('[data-sonner-toast]', {
        hasText: `Este contato tem o chamado ${secondProtocol} aberto`,
      }),
    ).toBeVisible()
    await expect(other.getByRole('alert')).toHaveCount(0)
    await expect
      .poll(
        async () =>
          (await toasts()).filter((text) => text.includes('Este contato tem o chamado')).length,
      )
      .toBe(1)
    await expect(other.getByText('Somente leitura. Retome o chamado')).toBeVisible()
    await expect(other.getByRole('textbox', { name: 'Mensagem' })).toHaveCount(0)
  } finally {
    await context.close()
  }
})

test('a aba Pendentes se atualiza sozinha para o setor, e o administrador vê o setor na linha', async ({
  page,
  browser,
  baseURL,
}) => {
  const { sector, agent } = await connectedSector(baseURL!)
  const colleague = await addAgent(baseURL!, sector.id)
  const contact = `Elisa ${unique().id}`
  const phone = await receive(baseURL!, sector.id, contact)
  const reason = 'Aguardando a nota fiscal do serviço para responder'

  await signIn(page, agent, userPassword)
  await openQueued(page, contact, phone)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Encerrar' })).toBeVisible()

  const colleagueContext = await browser.newContext()
  try {
    const other = await colleagueContext.newPage()
    await signIn(other, colleague, userPassword)
    await pendingTab(other)
      .getByRole('tab', { name: /^Pendentes/ })
      .click()
    await expect(pendingRow(other, contact)).toHaveCount(0)

    const adminContext = await browser.newContext()
    try {
      const adminPage = await adminContext.newPage()
      await signIn(adminPage, admin.email, admin.password)
      await pendingTab(adminPage)
        .getByRole('tab', { name: /^Pendentes/ })
        .click()
      await expect(pendingRow(adminPage, contact)).toHaveCount(0)

      const adminPending = adminPage.waitForResponse(async (response) => {
        if (
          response.request().method() !== 'GET' ||
          new URL(response.url()).pathname !== '/api/tickets/pending'
        ) {
          return false
        }
        const pending = (await response.json().catch(() => [])) as {
          contact: { name: string }
        }[]
        return pending.some((ticket) => ticket.contact.name === contact)
      })

      await chooseAction(page, 'Colocar como pendente')
      const dialog = page.getByRole('dialog', { name: 'Colocar como pendente' })
      await dialog.getByLabel('Motivo').fill(reason)
      await dialog.getByRole('button', { name: 'Colocar como pendente' }).click()
      await expect(page).toHaveURL(/\/chamados$/)
      await pendingTab(page)
        .getByRole('tab', { name: /^Pendentes/ })
        .click()

      await adminPending
      await expect(pendingRow(other, contact)).toBeVisible()
      const adminRow = pendingRow(adminPage, contact)
      await expect(adminRow).toBeVisible()
      await expect(adminRow).toContainText(sector.name)

      await pendingRow(other, contact)
        .getByRole('button', { name: `Retomar chamado de ${contact}` })
        .click()
      await expect(other.getByText('Chamado retomado')).toBeVisible()
      await expect(pendingRow(page, contact)).toHaveCount(0)
      await expect(pendingRow(adminPage, contact)).toHaveCount(0)
    } finally {
      await adminContext.close()
    }
  } finally {
    await colleagueContext.close()
  }
})

test('a conversa mostra os avisos de pendente com o motivo e de retomada, na ordem do tempo', async ({
  page,
  browser,
  baseURL,
}) => {
  const { sector, agent } = await connectedSector(baseURL!)
  const colleague = await addAgent(baseURL!, sector.id)
  const contact = `Fábio ${unique().id}`
  const phone = await receive(baseURL!, sector.id, contact)
  const reason = 'Aguardando laudo do setor de Infraestrutura'

  await signIn(page, agent, userPassword)
  const ticketId = await queuedTicketId(page, phone)
  await markPending(page, contact, phone, reason)

  const context = await browser.newContext()
  try {
    const other = await context.newPage()
    await signIn(other, colleague, userPassword)
    await other.goto(`/chamados/${ticketId}`)
    await other.getByRole('button', { name: 'Retomar', exact: true }).click()
    await expect(other.getByRole('textbox', { name: 'Mensagem' })).toBeVisible()
  } finally {
    await context.close()
  }

  await page.goto(`/chamados/${ticketId}`)
  const entries = page
    .getByRole('region', { name: 'Conversa', exact: true })
    .getByRole('listitem', { name: 'Registro do chamado' })
  await expect(entries.filter({ hasText: 'colocou o chamado como pendente' })).toBeVisible()
  await expect(entries.filter({ hasText: 'retomou o chamado' })).toBeVisible()
  const texts = await entries.allTextContents()
  const pendingAt = texts.findIndex((text) => text.includes('colocou o chamado como pendente'))
  const resumedAt = texts.findIndex((text) => text.includes('retomou o chamado'))
  expect(pendingAt).toBeGreaterThanOrEqual(0)
  expect(resumedAt).toBeGreaterThan(pendingAt)
  expect(texts[pendingAt]).toContain(`Motivo: ${reason}`)
  expect(texts[pendingAt]).toContain(agentNameOf(agent))
  expect(texts[resumedAt]).toContain(agentNameOf(colleague))
})

test('o link do histórico para um pendente abre o chamado em Chamados', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedTicket(baseURL!)
  const api = await apiAs(baseURL!, admin.email, admin.password)
  let closed: { contact: { name: string; phone: string } }
  try {
    closed = (await (await api.get(`/api/tickets/${seed.ticketId}`)).json()) as {
      contact: { name: string; phone: string }
    }
  } finally {
    await api.dispose()
  }

  await receive(
    baseURL!,
    seed.sector.id,
    closed.contact.name,
    'Continuação do contracheque',
    closed.contact.phone,
  )

  await signIn(page, seed.agent, userPassword)
  await markPending(
    page,
    closed.contact.name,
    closed.contact.phone,
    'Aguardando a correção do contracheque',
  )
  const pendings = (await (
    await page.request.get(`/api/sectors/${seed.sector.id}/pending-tickets`)
  ).json()) as { id: number; protocol: string; pendingAt: string }[]
  const pending = pendings.sort((a, b) => Date.parse(a.pendingAt) - Date.parse(b.pendingAt))[0]
  const protocol = pending.protocol

  await page.goto(`/atendimentos/${seed.ticketId}`)
  await page.getByRole('tab', { name: 'Histórico' }).click()
  await page
    .getByRole('list', { name: 'Chamados do contato' })
    .getByRole('link', { name: protocol, exact: true })
    .click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${pending.id}$`))
  await expect(page.getByRole('heading', { name: closed.contact.name })).toBeVisible()
})

const pendingNotice = (page: Page) =>
  page
    .getByRole('region', { name: 'Conversa', exact: true })
    .locator('[data-slot="alert"]')
    .filter({ hasText: 'Este contato tem' })

test('o chamado novo avisa quantos pendentes o contato tem, e na fila só avisa', async ({
  page,
  baseURL,
}) => {
  const seed = await seedPendingWithNewTicket(baseURL!)
  await signIn(page, seed.agent, userPassword)

  const other = `Outro ${unique().id}`
  const otherPhone = unique().phone
  expect(
    (
      await page.request.post(`/api/test/messaging/sectors/${seed.sector.id}/receive`, {
        data: {
          externalMessageId: `E2E-${unique().id}`,
          phone: otherPhone,
          contactName: other,
          body: 'Bom dia',
        },
      })
    ).ok(),
  ).toBeTruthy()
  await openQueued(page, other, otherPhone, seed.sector.id)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Encerrar' })).toBeVisible()
  await expect(pendingNotice(page)).toHaveCount(0)

  await openQueued(page, seed.contact, seed.phone, seed.sector.id)
  const notice = pendingNotice(page)
  await expect(notice).toHaveCount(1)
  await expect(notice).toContainText('Este contato tem 1 chamado pendente.')
  await expect(notice).toContainText('Assuma o chamado para retomar o pendente.')
  await expect(notice.getByRole('button', { name: 'Retomar chamado' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Encerrar' })).toBeVisible()
  await expect(notice).toContainText('Este contato tem 1 chamado pendente.')
  await notice.getByRole('button', { name: 'Retomar chamado' }).click()
  const dialog = page.getByRole('dialog', { name: 'Retomar chamado' })
  await expect(dialog.getByRole('radio')).toHaveCount(1)
  await expect(dialog).toContainText(await protocolOf(page, seed.pendingId))
  await expect(dialog).toContainText('Aguardando a nota fiscal do serviço')
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(dialog).toBeHidden()

  expect(
    (
      await page.request.post(`/api/tickets/${seed.ticketId}/pending`, {
        data: { reason: 'Depende do órgão' },
      })
    ).ok(),
  ).toBeTruthy()
  expect(
    (
      await page.request.post(`/api/test/messaging/sectors/${seed.sector.id}/receive`, {
        data: {
          externalMessageId: `E2E-${unique().id}`,
          phone: seed.phone,
          contactName: seed.contact,
          body: 'Mais uma dúvida',
        },
      })
    ).ok(),
  ).toBeTruthy()
  await openQueued(page, seed.contact, seed.phone, seed.sector.id)
  await expect(pendingNotice(page)).toContainText('Este contato tem 2 chamados pendentes.')
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Encerrar' })).toBeVisible()
  await pendingNotice(page).getByRole('button', { name: 'Retomar chamado' }).click()
  await expect(dialog.getByRole('radio')).toHaveCount(2)
  await expect(dialog).toContainText('Depende do órgão')
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(dialog).toBeHidden()
})

test('o responsável retoma pelo aviso e o pendente abre com as mensagens do chamado novo', async ({
  page,
  baseURL,
}) => {
  const seed = await seedPendingWithNewTicket(baseURL!)
  await signIn(page, seed.agent, userPassword)
  const agentNameDisplay = agentNameOf(seed.agent)
  const secondProtocol = await protocolOf(page, seed.ticketId)
  const pendingProtocol = await protocolOf(page, seed.pendingId)

  await openQueued(page, seed.contact, seed.phone, seed.sector.id)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Encerrar' })).toBeVisible()
  await pendingNotice(page).getByRole('button', { name: 'Retomar chamado' }).click()

  const dialog = page.getByRole('dialog', { name: 'Retomar chamado' })
  await expect(dialog).toContainText(
    'As mensagens deste chamado passam para o pendente escolhido, que volta para o seu atendimento. Este chamado fica registrado como Mesclado.',
  )
  await expect(dialog).toContainText(pendingProtocol)
  await expect(dialog).toContainText('Aguardando a nota fiscal do serviço')
  await expect(dialog).toContainText(`por ${agentNameDisplay}`)
  await dialog.getByRole('button', { name: 'Retomar chamado' }).click()

  await expect(page.getByText('Chamado retomado')).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.pendingId}$`))
  const conversa = page.getByRole('region', { name: 'Conversa', exact: true })
  await expect(conversa.getByRole('textbox', { name: 'Mensagem' })).toBeVisible()
  await expect(conversa.getByText('Preciso da nota fiscal do serviço')).toBeVisible()
  await expect(conversa.getByText('Voltei com a nota fiscal')).toBeVisible()
  const firstAt = await conversa.getByText('Preciso da nota fiscal do serviço').boundingBox()
  const lastAt = await conversa.getByText('Voltei com a nota fiscal').boundingBox()
  expect(firstAt!.y).toBeLessThan(lastAt!.y)
  const entries = conversa.getByRole('listitem', { name: 'Registro do chamado' })
  await expect(
    entries.filter({ hasText: `retomou este chamado a partir do ${secondProtocol}` }),
  ).toBeVisible()
  await expect(
    entries.filter({ hasText: `retomou este chamado a partir do ${secondProtocol}` }),
  ).toContainText(agentNameDisplay)
  await expect(pendingNotice(page)).toHaveCount(0)

  await page.goto('/chamados')
  await pendingTab(page)
    .getByRole('tab', { name: /^Pendentes/ })
    .click()
  await expect(pendingRow(page, seed.contact)).toHaveCount(0)
  const mine = page.getByRole('navigation', { name: 'Meus chamados' })
  const links = mine.getByRole('link', { name: new RegExp(seed.contact) })
  await expect(links).toHaveCount(1)
  await expect(links).toHaveAttribute('href', `/chamados/${seed.pendingId}`)
})

test('o menu ⋯ também oferece o Retomar chamado, e cancelar a janela não muda nada', async ({
  page,
  baseURL,
}) => {
  const seed = await seedPendingWithNewTicket(baseURL!)
  await signIn(page, seed.agent, userPassword)
  await openQueued(page, seed.contact, seed.phone, seed.sector.id)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Encerrar' })).toBeVisible()

  await page.getByRole('button', { name: 'Mais ações' }).click()
  await expect(page.getByRole('menuitem').first()).toHaveText('Retomar chamado')
  await page.getByRole('menuitem', { name: 'Retomar chamado' }).click()
  const dialog = page.getByRole('dialog', { name: 'Retomar chamado' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(dialog).toBeHidden()

  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.ticketId}$`))
  await expect(page.getByRole('button', { name: 'Encerrar' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mais ações' })).toBeVisible()
  await page.goto('/chamados')
  await pendingTab(page)
    .getByRole('tab', { name: /^Pendentes/ })
    .click()
  await expect(pendingRow(page, seed.contact)).toBeVisible()
})

test('quem não é o responsável vê o aviso com o número e sem a ação', async ({
  page,
  browser,
  baseURL,
}) => {
  const seed = await seedPendingWithNewTicket(baseURL!)
  const colleague = await addAgent(baseURL!, seed.sector.id)
  await signIn(page, seed.agent, userPassword)
  await openQueued(page, seed.contact, seed.phone, seed.sector.id)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Encerrar' })).toBeVisible()
  const url = page.url()

  const context = await browser.newContext()
  try {
    const other = await context.newPage()
    await signIn(other, colleague, userPassword)
    await other.goto(url)
    await expect(other.getByRole('heading', { name: seed.contact })).toBeVisible()
    const notice = pendingNotice(other)
    await expect(notice).toContainText('Este contato tem 1 chamado pendente.')
    await expect(notice).toContainText('Só quem atende este chamado pode retomar o pendente.')
    await expect(notice.getByRole('button', { name: 'Retomar chamado' })).toHaveCount(0)
    await expect(other.getByRole('button', { name: 'Mais ações' })).toHaveCount(0)
  } finally {
    await context.close()
  }
})

test('erro ao retomar com a janela aberta: o servidor recusa, a janela avisa e o chamado se atualiza', async ({
  page,
  baseURL,
}) => {
  const seed = await seedPendingWithNewTicket(baseURL!)
  await signIn(page, seed.agent, userPassword)
  await openQueued(page, seed.contact, seed.phone, seed.sector.id)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Encerrar' })).toBeVisible()
  await pendingNotice(page).getByRole('button', { name: 'Retomar chamado' }).click()
  const dialog = page.getByRole('dialog', { name: 'Retomar chamado' })
  await expect(dialog.getByRole('radio')).toHaveCount(1)

  const api = await apiAs(baseURL!, seed.supervisor)
  try {
    expect((await api.post(`/api/tickets/${seed.ticketId}/return`)).ok()).toBeTruthy()
  } finally {
    await api.dispose()
  }

  await dialog.getByRole('button', { name: 'Retomar chamado' }).click()
  await expect(dialog).toContainText(
    'Este chamado está na fila. Assuma o chamado antes de retomar um pendente.',
  )
  await expect(dialog).toBeVisible()
  await expect(page.getByText('Chamado retomado')).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('button', { name: 'Assumir', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Encerrar' })).toHaveCount(0)

  const pending = (await (await page.request.get(`/api/tickets/${seed.pendingId}`)).json()) as {
    status: string
  }
  expect(pending.status).toBe('pending')
  await page.goto('/chamados')
  await pendingTab(page)
    .getByRole('tab', { name: /^Pendentes/ })
    .click()
  await expect(pendingRow(page, seed.contact)).toBeVisible()
})

test('a retomada pelo chamado novo tira o pendente da aba Pendentes de quem só assiste', async ({
  page,
  browser,
  baseURL,
}) => {
  const seed = await seedPendingWithNewTicket(baseURL!)
  const colleague = await addAgent(baseURL!, seed.sector.id)
  await signIn(page, seed.agent, userPassword)

  const context = await browser.newContext()
  try {
    const other = await context.newPage()
    await signIn(other, colleague, userPassword)
    await other.goto('/chamados')
    await pendingTab(other)
      .getByRole('tab', { name: /^Pendentes/ })
      .click()
    await expect(pendingRow(other, seed.contact)).toBeVisible()

    await openQueued(page, seed.contact, seed.phone, seed.sector.id)
    await page.getByRole('button', { name: 'Assumir', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Encerrar' })).toBeVisible()
    await pendingNotice(page).getByRole('button', { name: 'Retomar chamado' }).click()
    await page
      .getByRole('dialog', { name: 'Retomar chamado' })
      .getByRole('button', { name: 'Retomar chamado' })
      .click()
    await expect(page).toHaveURL(new RegExp(`/chamados/${seed.pendingId}$`))

    await expect(pendingRow(other, seed.contact)).toHaveCount(0)
    await expect(other).toHaveURL(/\/chamados$/)
  } finally {
    await context.close()
  }

  await page.goto('/chamados')
  await expect(
    page
      .getByRole('navigation', { name: 'Meus chamados' })
      .getByRole('link', { name: new RegExp(seed.contact) }),
  ).toHaveAttribute('href', `/chamados/${seed.pendingId}`)
})
