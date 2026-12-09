import { randomUUID } from 'node:crypto'
import {
  expect,
  type APIRequestContext,
  type Browser,
  type Page,
  request as apiRequest,
  test,
} from '@playwright/test'
import {
  admin,
  json,
  ok,
  seedDirectory,
  seedSector,
  signIn,
  unique,
  userPassword,
} from './fixtures'

type Ticket = { id: number }
type SentMessage = { id: number }

async function apiAs(baseURL: string, email: string) {
  const api = await apiRequest.newContext({ baseURL })
  ok(await api.post('/api/auth/login', { data: { email, password: userPassword } }))
  return api
}

async function phone(request: APIRequestContext, sectorId: number, action: string, data?: object) {
  ok(await request.post(`/api/test/messaging/sectors/${sectorId}/${action}`, { data }))
}

const requestId = () => randomUUID()

async function seedAssignedTicket(baseURL: string, request: APIRequestContext) {
  const { sector, agent } = await seedSector(baseURL)
  const { id, phone: number } = unique()
  const contactName = `Nina ${id}`
  const [organization] = await seedDirectory(
    baseURL,
    [{ name: `Prefeitura ${id}` }],
    [{ name: contactName, phone: number, organization: 0, sector: sector.id }],
  )

  const admins = await apiRequest.newContext({ baseURL })
  ok(
    await admins.post('/api/auth/login', {
      data: { email: admin.email, password: admin.password },
    }),
  )
  ok(await admins.post(`/api/sectors/${sector.id}/connection`))
  const module = await json<{ id: number }>(
    await admins.post(`/api/sectors/${sector.id}/modules`, { data: { name: `Boleto ${id}` } }),
  )
  await admins.dispose()

  await phone(request, sector.id, 'pair')
  const externalMessageId = `E2E-294-${id}`
  await phone(request, sector.id, 'receive', {
    externalMessageId,
    phone: number,
    contactName,
    body: 'Preciso do boleto de setembro',
  })

  const api = await apiAs(baseURL, agent)
  const [ticket] = await json<Ticket[]>(await api.get(`/api/sectors/${sector.id}/tickets`))
  ok(await api.post(`/api/tickets/${ticket.id}/assign`))
  const close = () =>
    api.post(`/api/tickets/${ticket.id}/close`, {
      data: {
        subject: 'Boleto',
        resolution: 'Boleto enviado.',
        moduleIds: [module.id],
        organizationId: organization.id,
      },
    })
  return {
    ticketId: ticket.id,
    agent,
    sector,
    contactName,
    contactPhone: number,
    externalMessageId,
    api,
    close,
  }
}

async function seedClosedChanges(baseURL: string, request: APIRequestContext) {
  const { ticketId, agent, sector, contactName, contactPhone, externalMessageId, api, close } =
    await seedAssignedTicket(baseURL, request)

  const sent = await json<SentMessage>(
    await api.post(`/api/tickets/${ticketId}/messages`, {
      data: { clientRequestId: requestId(), body: 'Segue o boleto de setembro' },
    }),
  )
  ok(
    await api.post(`/api/messages/${sent.id}/edit`, {
      data: { clientRequestId: requestId(), body: 'Segue o boleto de outubro' },
    }),
  )
  ok(
    await api.post(`/api/messages/${sent.id}/delete`, {
      data: { clientRequestId: requestId(), scope: 'local' },
    }),
  )

  await phone(request, sector.id, 'edit', {
    targetExternalMessageId: externalMessageId,
    phone: contactPhone,
    body: 'Preciso do boleto de outubro',
  })
  await phone(request, sector.id, 'revoke', {
    targetExternalMessageId: externalMessageId,
    phone: contactPhone,
  })

  ok(await close())
  await api.dispose()
  return { ticketId, agent, sector, contactName }
}

async function seedClosedForLiveChange(baseURL: string, request: APIRequestContext) {
  const { ticketId, agent, sector, contactPhone, externalMessageId, api, close } =
    await seedAssignedTicket(baseURL, request)
  await phone(request, sector.id, 'edit', {
    targetExternalMessageId: externalMessageId,
    phone: contactPhone,
    body: 'Preciso do boleto de outubro',
  })
  ok(await close())
  await api.dispose()
  return { ticketId, agent, sector, contactPhone, externalMessageId }
}

const changesDialog = (page: Page) =>
  page.getByRole('dialog', { name: 'Versões e exclusão da mensagem' })

function countChangeRequests(page: Page) {
  const calls: string[] = []
  page.on('request', (req) => {
    if (req.method() === 'POST' && /\/api\/messages\/\d+\/(edit|delete|retry)$/.test(req.url())) {
      calls.push(req.url())
    }
  })
  return calls
}

test('o atendimento encerrado mostra versões e exclusões só para leitura, por teclado e em todos os temas', async ({
  page,
  request,
  baseURL,
}) => {
  const { ticketId, agent } = await seedClosedChanges(baseURL!, request)
  await signIn(page, agent, userPassword)
  await page.goto(`/atendimentos/${ticketId}`)

  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  await expect(conversation).toBeVisible()
  await expect(conversation).toContainText('Só leitura.')

  const sent = conversation.getByRole('listitem', { name: 'Mensagem enviada' })
  await expect(sent).toContainText('Segue o boleto de outubro')
  await expect(sent).toContainText('Editada')
  await expect(sent).toContainText('Excluída')
  const received = conversation.getByRole('listitem', { name: 'Mensagem recebida' })
  await expect(received).toContainText('Preciso do boleto de outubro')
  await expect(received).toContainText('Editada')
  await expect(received).toContainText('Excluída')

  await expect(page.getByRole('textbox', { name: 'Mensagem', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Ações da mensagem' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Reenviar' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Responder' })).toHaveCount(0)
  const calls = countChangeRequests(page)

  const sentTrigger = sent.getByRole('button', { name: 'Ver versões e exclusão' })
  const receivedTrigger = received.getByRole('button', { name: 'Ver versões e exclusão' })
  await expect(sentTrigger).toBeVisible()
  await expect(receivedTrigger).toBeVisible()
  const first = sentTrigger
  await first.focus()
  await expect(first).toBeFocused()
  await page.keyboard.press('Enter')
  let dialog = changesDialog(page)
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('Somente leitura.')
  await expect(dialog.getByTestId('message-version')).toHaveCount(2)
  await expect(dialog.getByTestId('message-version').first()).toContainText('Original')
  await expect(dialog.getByTestId('message-version').first()).toContainText(
    'Segue o boleto de setembro',
  )
  await expect(dialog.getByTestId('message-version').last()).toContainText('Editada')
  await expect(dialog.getByTestId('message-version').last()).toContainText('Atual')
  await expect(dialog.getByTestId('message-version').last()).toContainText('pelo XET')
  await expect(dialog.getByTestId('message-deletion')).toContainText('Excluída')
  await expect(dialog.getByTestId('message-deletion')).toContainText('Para mim (oculta no XET)')
  await expect(
    dialog.getByRole('button', { name: /Editar|Excluir|Reenviar|Restaurar/ }),
  ).toHaveCount(0)

  await page.keyboard.press('Tab')
  expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(first).toBeFocused()

  await receivedTrigger.click()
  dialog = changesDialog(page)
  await expect(dialog.getByTestId('message-version')).toHaveCount(2)
  await expect(dialog.getByTestId('message-version').first()).toContainText(
    'Preciso do boleto de setembro',
  )
  await expect(dialog.getByTestId('message-version').last()).toContainText(
    'Preciso do boleto de outubro',
  )
  await expect(dialog.getByTestId('message-version').last()).toContainText('pelo cliente')
  await expect(dialog.getByTestId('message-deletion')).toContainText(
    'Para todos (também no WhatsApp)',
  )
  await expect(dialog.getByTestId('message-deletion')).toContainText('pelo cliente')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)

  await page.reload()
  await expect(sent).toContainText('Segue o boleto de outubro')
  await expect(received).toContainText('Preciso do boleto de outubro')
  await sent.getByRole('button', { name: 'Ver versões e exclusão' }).click()
  await expect(changesDialog(page).getByTestId('message-version')).toHaveCount(2)
  await page.keyboard.press('Escape')

  expect(calls).toEqual([])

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
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
    if (contrast) {
      await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high')
    } else {
      await expect(page.locator('html')).not.toHaveAttribute('data-contrast')
    }
    await sent.getByRole('button', { name: 'Ver versões e exclusão' }).click()
    const layer = changesDialog(page)
    await expect(layer).toBeVisible()
    await expect(layer.getByTestId('message-deletion')).toContainText('Excluída')
    await page.keyboard.press('Escape')
    await expect(layer).toHaveCount(0)
  }
})

async function openClosedInAnotherSession(browser: Browser, email: string, ticketId: number) {
  const context = await browser.newContext()
  const page = await context.newPage()
  await signIn(page, email, userPassword)
  await page.goto(`/atendimentos/${ticketId}`)
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  await expect(conversation).toBeVisible()
  return { context, page, conversation }
}

const receivedItem = (page: Page) => page.locator('li[aria-label="Mensagem recebida"]')

test('a alteração externa chega sem recarregar à ficha e às versões abertas nas duas sessões', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  const { ticketId, agent, sector, contactPhone, externalMessageId } =
    await seedClosedForLiveChange(baseURL!, request)
  await signIn(page, agent, userPassword)
  await page.goto(`/atendimentos/${ticketId}`)

  let dialog = page.getByRole('dialog', { name: /Versões/ })
  await receivedItem(page).getByRole('button', { name: 'Ver versões', exact: true }).click()
  await expect(dialog.getByTestId('message-version')).toHaveCount(2)
  await expect(dialog.getByTestId('message-version').last()).toContainText('Atual')

  const other = await openClosedInAnotherSession(browser, agent, ticketId)
  const otherDialog = other.page.getByRole('dialog', { name: /Versões/ })
  await other.conversation
    .getByRole('listitem', { name: 'Mensagem recebida' })
    .getByRole('button', { name: 'Ver versões', exact: true })
    .click()
  await expect(otherDialog.getByTestId('message-version')).toHaveCount(2)

  await phone(request, sector.id, 'edit', {
    targetExternalMessageId: externalMessageId,
    phone: contactPhone,
    body: 'Preciso do boleto de novembro',
  })
  for (const view of [page, other.page]) {
    const layer = view.getByRole('dialog', { name: /Versões/ })
    await expect(layer.getByTestId('message-version')).toHaveCount(3)
    await expect(layer.getByTestId('message-version').last()).toContainText(
      'Preciso do boleto de novembro',
    )
    await expect(layer.getByTestId('message-version').last()).toContainText('Atual')
    await expect(layer.getByTestId('message-version').filter({ hasText: 'Atual' })).toHaveCount(1)
    await expect(receivedItem(view)).toContainText('Preciso do boleto de novembro')
    await expect(receivedItem(view)).toContainText('Editada')
  }

  await phone(request, sector.id, 'revoke', {
    targetExternalMessageId: externalMessageId,
    phone: contactPhone,
  })
  for (const view of [page, other.page]) {
    const layer = view.getByRole('dialog', { name: /Versões/ })
    await expect(layer.getByTestId('message-deletion')).toContainText(
      'Para todos (também no WhatsApp)',
    )
    await expect(layer.getByTestId('message-deletion')).toContainText('pelo cliente')
    await expect(receivedItem(view)).toContainText('Preciso do boleto de novembro')
    await expect(receivedItem(view)).toContainText('Excluída')
  }

  await page.keyboard.press('Escape')
  await page.reload()
  await expect(receivedItem(page)).toContainText('Preciso do boleto de novembro')
  await expect(receivedItem(page)).toContainText('Excluída')
  dialog = changesDialog(page)
  await receivedItem(page).getByRole('button', { name: 'Ver versões e exclusão' }).click()
  await expect(dialog).toBeVisible()
  await expect(dialog.getByTestId('message-version')).toHaveCount(3)
  await expect(dialog.getByTestId('message-deletion')).toContainText(
    'Para todos (também no WhatsApp)',
  )
  await other.context.close()
})

test('quem não é do setor do atendimento não lê as versões nem o conteúdo preservado', async ({
  page,
  request,
  baseURL,
}) => {
  const { ticketId } = await seedClosedChanges(baseURL!, request)
  const other = await seedSector(baseURL!)
  await signIn(page, other.agent, userPassword)
  await page.goto(`/atendimentos/${ticketId}`)
  await expect(page.getByRole('alert')).toContainText('Você não tem acesso a este setor.')
  await expect(page.getByRole('region', { name: 'Conversa', exact: true })).toHaveCount(0)
  await expect(page.getByText('Segue o boleto de outubro')).toHaveCount(0)
  await expect(page.getByText('Preciso do boleto de setembro')).toHaveCount(0)
})
