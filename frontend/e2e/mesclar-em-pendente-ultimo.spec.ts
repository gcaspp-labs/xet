import { expect, request as apiRequest, type Page } from '@playwright/test'
import {
  adminApi,
  json,
  ok,
  seedContact,
  seedPendingWithNewTicket,
  seedSector,
  signIn,
  test,
  unique,
  userPassword,
} from './fixtures'

type ListTicket = {
  id: number
  protocol: string
  status: string
  contact: { name: string }
}

const agentNameOf = (email: string) => {
  const match = /^(agent2?)\.(\d+)@/.exec(email)
  return match ? `${match[1]} ${match[2]}` : email
}

const queueDialogOf = (page: Page) =>
  page.getByRole('dialog', { name: 'Mesclar com o último encerrado ou pendente' })

const mergeDialogOf = (page: Page) =>
  page.getByRole('dialog', { name: 'Mesclar com atendimento encerrado ou pendente' })

async function openActionsMenu(page: Page) {
  await page.getByRole('button', { name: 'Mais ações' }).click()
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  return menu
}

async function seedClosedAndPending(baseURL: string, order: 'pendingNewest' | 'closedNewest') {
  const { sector, agent, supervisor } = await seedSector(baseURL)
  const { id, phone } = unique()
  const contact = `Cliente ${id}`
  const { organizationId } = await seedContact(baseURL, sector.id, contact, phone)
  const admins = await adminApi(baseURL)
  ok(await admins.post(`/api/sectors/${sector.id}/connection`))
  ok(await admins.post(`/api/test/messaging/sectors/${sector.id}/pair`))
  const module = await json<{ id: number; name: string }>(
    await admins.post(`/api/sectors/${sector.id}/modules`, { data: { name: 'Protocolo' } }),
  )
  await admins.dispose()

  const api = await apiRequest.newContext({ baseURL })
  ok(await api.post('/api/auth/login', { data: { email: agent, password: userPassword } }))
  const receive = async (body: string) =>
    ok(
      await api.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
        data: { externalMessageId: `E2E-${unique().id}`, phone, contactName: contact, body },
      }),
    )
  const queued = async () => {
    const tickets = await json<ListTicket[]>(await api.get(`/api/sectors/${sector.id}/tickets`))
    const found = tickets.find(
      (ticket) => ticket.status === 'queued' && ticket.contact.name === contact,
    )
    expect(found).toBeTruthy()
    return found!
  }
  const close = async (subject: string) => {
    const ticket = await queued()
    ok(await api.post(`/api/tickets/${ticket.id}/assign`))
    ok(
      await api.post(`/api/tickets/${ticket.id}/close`, {
        data: {
          subject,
          resolution: 'Resolvido com o contato.',
          moduleIds: [module.id],
          organizationId,
        },
      }),
    )
    return ticket
  }
  const markPending = async (reason: string) => {
    const ticket = await queued()
    ok(await api.post(`/api/tickets/${ticket.id}/assign`))
    ok(await api.post(`/api/tickets/${ticket.id}/pending`, { data: { reason } }))
    return ticket
  }

  let closed: ListTicket
  let pending: ListTicket
  const pendingReason = 'Aguardando retorno do órgão'
  if (order === 'pendingNewest') {
    await receive('Primeiro atendimento')
    closed = await close('Assunto antigo')
    await receive('Ainda estou esperando')
    pending = await markPending(pendingReason)
  } else {
    await receive('Ainda estou esperando')
    pending = await markPending(pendingReason)
    await receive('Primeiro atendimento')
    closed = await close('Assunto novo')
  }

  await receive('Deu certo, obrigado! Só preciso confirmar uma coisa.')
  const newTicket = await queued()
  await api.dispose()
  return {
    sector,
    agent,
    supervisor,
    contact,
    phone,
    module,
    organizationId,
    closed,
    pending,
    pendingReason,
    newTicket,
  }
}

type MixedSeed = Awaited<ReturnType<typeof seedClosedAndPending>>

async function assignNewTicket(baseURL: string, seed: MixedSeed) {
  const api = await apiRequest.newContext({ baseURL })
  ok(await api.post('/api/auth/login', { data: { email: seed.agent, password: userPassword } }))
  ok(await api.post(`/api/tickets/${seed.newTicket.id}/assign`))
  await api.dispose()
}

test('pela Fila, contato só com pendente: o × mostra o pendente, mescla nele e ele continua pendente', async ({
  page,
  baseURL,
}) => {
  const seed = await seedPendingWithNewTicket(baseURL!)
  await signIn(page, seed.agent, userPassword)
  const pendingDetail = await json<{ protocol: string }>(
    await page.request.get(`/api/tickets/${seed.pendingId}`),
  )
  const newDetail = await json<{ protocol: string }>(
    await page.request.get(`/api/tickets/${seed.ticketId}`),
  )

  const queue = page.getByRole('region', { name: 'Fila, pendentes, em atendimento e histórico' })
  await queue.getByRole('button', { name: `Cancelar chamado de ${seed.contact}` }).click()
  const sheet = queueDialogOf(page)
  await expect(sheet).toBeVisible()
  await expect(sheet).toContainText('Último')
  await expect(sheet).toContainText('Pendente')
  await expect(sheet).toContainText(pendingDetail.protocol)
  await expect(sheet).toContainText('Aguardando a nota fiscal do serviço')
  await expect(sheet).toContainText(`por ${agentNameOf(seed.agent)}`)
  await expect(sheet).not.toContainText('Encerrado')
  await expect(sheet).toContainText('O chamado pendente continua pendente')

  await sheet.getByRole('button', { name: 'Mesclar com este atendimento' }).click()
  await expect(page.getByText('Chamado mesclado', { exact: true })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.pendingId}$`))
  await expect(
    page.getByText('Somente leitura. Retome o chamado para responder ao contato.'),
  ).toBeVisible()
  await expect(page.getByText('Voltei com a nota fiscal')).toBeVisible()
  await expect(
    page.getByText(`mesclou o chamado ${newDetail.protocol} neste chamado`),
  ).toBeVisible()

  const pendingList = await json<{ protocol: string; reason: string }[]>(
    await page.request.get('/api/tickets/pending'),
  )
  expect(
    pendingList.some(
      (item) =>
        item.protocol === pendingDetail.protocol &&
        item.reason === 'Aguardando a nota fiscal do serviço',
    ),
  ).toBeTruthy()

  await page.goto('/atendimentos')
  const row = page.getByRole('row').filter({ hasText: newDetail.protocol })
  await expect(row).toContainText('Mesclado')
  await expect(row.getByText(`Ver chamado ${pendingDetail.protocol}`)).toBeVisible()
})

test('pela Fila, contato com encerrado e pendente: o × mostra o pendente quando ele é o mais novo', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedAndPending(baseURL!, 'pendingNewest')
  await signIn(page, seed.agent, userPassword)
  const queue = page.getByRole('region', { name: 'Fila, pendentes, em atendimento e histórico' })
  await queue.getByRole('button', { name: `Cancelar chamado de ${seed.contact}` }).click()
  const sheet = queueDialogOf(page)
  await expect(sheet).toBeVisible()
  await expect(sheet).toContainText(seed.pending.protocol)
  await expect(sheet).toContainText(seed.pendingReason)
  await expect(sheet).not.toContainText(seed.closed.protocol)
  await expect(sheet).not.toContainText('Assunto antigo')
  await expect(sheet).toContainText('Pendente')

  await sheet.getByRole('button', { name: 'Mesclar com este atendimento' }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.pending.id}$`))
  await expect(
    page.getByText('Somente leitura. Retome o chamado para responder ao contato.'),
  ).toBeVisible()
  await expect(page.getByText(`Pendente: ${seed.pendingReason}`)).toBeVisible()
  await expect(
    page.getByText(`mesclou o chamado ${seed.newTicket.protocol} neste chamado`),
  ).toBeVisible()
})

test('pela Fila, contato com encerrado e pendente: o × mostra o encerrado quando ele é o mais novo', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedAndPending(baseURL!, 'closedNewest')
  await signIn(page, seed.agent, userPassword)
  const queue = page.getByRole('region', { name: 'Fila, pendentes, em atendimento e histórico' })
  await queue.getByRole('button', { name: `Cancelar chamado de ${seed.contact}` }).click()
  const sheet = queueDialogOf(page)
  await expect(sheet).toBeVisible()
  await expect(sheet).toContainText(seed.closed.protocol)
  await expect(sheet).toContainText('Assunto novo')
  await expect(sheet).toContainText('Encerrado')
  await expect(sheet).not.toContainText(seed.pending.protocol)
  await expect(sheet).not.toContainText(seed.pendingReason)

  await sheet.getByRole('button', { name: 'Mesclar com este atendimento' }).click()
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${seed.closed.id}$`))
  await expect(
    page.getByText(`mesclou o chamado ${seed.newTicket.protocol} neste atendimento`),
  ).toBeVisible()
  const pendingList = await json<{ protocol: string }[]>(
    await page.request.get('/api/tickets/pending'),
  )
  expect(pendingList.some((item) => item.protocol === seed.pending.protocol)).toBeTruthy()
})

test('pelo menu ⋯, a lista traz encerrados e pendentes com o mais novo marcado como Último, e mesclar num pendente mantém ele pendente', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedAndPending(baseURL!, 'pendingNewest')
  await assignNewTicket(baseURL!, seed)
  await signIn(page, seed.agent, userPassword)
  await page.goto(`/chamados/${seed.newTicket.id}`)

  const menu = await openActionsMenu(page)
  await expect(
    menu.getByRole('menuitem', { name: 'Mesclar em encerrado ou pendente', exact: true }),
  ).toBeVisible()
  await menu
    .getByRole('menuitem', { name: 'Mesclar em encerrado ou pendente', exact: true })
    .click()

  const sheet = mergeDialogOf(page)
  await expect(sheet).toBeVisible()
  await expect(sheet.getByRole('radio')).toHaveCount(2)
  const pendingItem = sheet.locator('label').filter({ hasText: seed.pending.protocol })
  await expect(pendingItem).toContainText('Pendente')
  await expect(pendingItem).toContainText('Último')
  await expect(pendingItem).toContainText(seed.pendingReason)
  await expect(pendingItem).toContainText(`por ${agentNameOf(seed.agent)}`)
  await expect(pendingItem.getByRole('radio')).toBeChecked()
  const closedItem = sheet.locator('label').filter({ hasText: seed.closed.protocol })
  await expect(closedItem).toContainText('Encerrado')
  await expect(closedItem).toContainText('Assunto antigo')
  await expect(closedItem).not.toContainText('Último')
  await expect(closedItem.getByRole('radio')).not.toBeChecked()

  await sheet.getByRole('button', { name: 'Continuar' }).click()
  await expect(page.getByRole('dialog', { name: 'Editar a resolução?' })).toHaveCount(0)
  await expect(page.getByText('Chamado mesclado', { exact: true })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.pending.id}$`))
  await expect(
    page.getByText('Somente leitura. Retome o chamado para responder ao contato.'),
  ).toBeVisible()
  await expect(
    page
      .getByRole('region', { name: 'Conversa' })
      .getByText('Deu certo, obrigado! Só preciso confirmar uma coisa.'),
  ).toBeVisible()
  await expect(
    page.getByText(`mesclou o chamado ${seed.newTicket.protocol} neste chamado`),
  ).toBeVisible()

  const detail = await json<{ status: string }>(
    await page.request.get(`/api/tickets/${seed.newTicket.id}`),
  )
  expect(detail.status).toBe('closed')
  await page.goto('/chamados')
  await expect(page.getByText(seed.newTicket.protocol)).toHaveCount(0)
  await page.goto('/atendimentos')
  const row = page.getByRole('row').filter({ hasText: seed.newTicket.protocol })
  await expect(row).toContainText('Mesclado')
  await expect(row.getByText(`Ver chamado ${seed.pending.protocol}`)).toBeVisible()
})

test('pendente que deixou de estar pendente com a janela aberta: a mesclagem é recusada e nada muda', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedAndPending(baseURL!, 'closedNewest')
  await assignNewTicket(baseURL!, seed)
  const pendingTarget = {
    id: seed.pending.id,
    protocol: seed.pending.protocol,
    kind: 'pending',
    sortAt: new Date().toISOString(),
    closedAt: null,
    pendingAt: new Date().toISOString(),
    reason: seed.pendingReason,
    pendingByName: agentNameOf(seed.agent),
    subject: null,
    resolution: null,
    modules: [],
    assigneeName: null,
    launch: { status: 'none', legacyNumber: null, launchedAt: null, errorReason: null },
  }
  await page.route(`**/api/tickets/${seed.newTicket.id}/merge-targets`, (route) =>
    route.fulfill({ json: [pendingTarget] }),
  )

  await signIn(page, seed.agent, userPassword)
  await page.goto(`/chamados/${seed.newTicket.id}`)
  const menu = await openActionsMenu(page)
  await menu
    .getByRole('menuitem', { name: 'Mesclar em encerrado ou pendente', exact: true })
    .click()
  const sheet = mergeDialogOf(page)
  await expect(sheet).toBeVisible()
  await expect(sheet).toContainText(seed.pending.protocol)
  await expect(sheet.getByRole('radio')).toBeChecked()

  ok(
    await page.request.post(`/api/tickets/${seed.closed.id}/merge-into-pending`, {
      data: { pendingTicketId: seed.pending.id },
    }),
  )
  await sheet.getByRole('button', { name: 'Continuar' }).click()
  await expect(sheet).toContainText(
    'Este atendimento não pode mais receber a mesclagem. Atualize a lista e escolha outro.',
  )
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.newTicket.id}$`))
  const detail = await json<{ status: string }>(
    await page.request.get(`/api/tickets/${seed.newTicket.id}`),
  )
  expect(detail.status).toBe('in_progress')
  await sheet.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(
    page
      .getByRole('region', { name: 'Conversa' })
      .getByText('Deu certo, obrigado! Só preciso confirmar uma coisa.'),
  ).toBeVisible()
})
