import { expect, type Page } from '@playwright/test'
import {
  clearSession,
  seedClosedTicket,
  seedMergedTicket,
  seedTicketToMergeIntoPending,
  seedTransferredTicket,
  signIn,
  test,
  unique,
  userPassword,
} from './fixtures'

const agentNameOf = (email: string) => {
  const match = /^(agent2?)\.(\d+)@/.exec(email)
  return match ? `${match[1]} ${match[2]}` : email
}

async function protocolOf(page: Page, ticketId: number) {
  const ticket = (await (await page.request.get(`/api/tickets/${ticketId}`)).json()) as {
    protocol: string
  }
  return ticket.protocol
}

const conversation = (page: Page) => page.getByRole('region', { name: 'Conversa', exact: true })
const mergeNotices = (page: Page, protocol: string) =>
  conversation(page)
    .getByRole('listitem', { name: 'Registro do chamado' })
    .filter({ hasText: `mesclou o atendimento ${protocol} neste chamado` })

type Seed = Awaited<ReturnType<typeof seedTicketToMergeIntoPending>>
type SectorTicket = { id: number; protocol: string; status: string; contact: { name: string } }

async function openTicketAsContact(page: Page, seed: Seed, body: string) {
  const received = await page.request.post(
    `/api/test/messaging/sectors/${seed.sector.id}/receive`,
    {
      data: {
        externalMessageId: `E2E-${unique().id}`,
        phone: seed.phone,
        contactName: seed.contact,
        body,
      },
    },
  )
  expect(received.ok()).toBeTruthy()
  const tickets = (await (
    await page.request.get(`/api/sectors/${seed.sector.id}/tickets`)
  ).json()) as SectorTicket[]
  const found = tickets.find(
    (ticket) => ticket.status === 'queued' && ticket.contact.name === seed.contact,
  )
  expect(found).toBeTruthy()
  const assigned = await page.request.post(`/api/tickets/${found!.id}/assign`)
  expect(assigned.ok()).toBeTruthy()
  return found!
}

async function resumeElsewhere(page: Page, seed: Seed, pendingId: number, from?: number) {
  const ticket = from ? { id: from } : await openTicketAsContact(page, seed, 'Voltando ao pendente')
  const response = await page.request.post(`/api/tickets/${ticket.id}/resume-pending`, {
    data: { pendingTicketId: pendingId },
  })
  expect(response.ok()).toBeTruthy()
}

test('quem encerrou mescla o atendimento num pendente e o pendente abre com as mensagens dos dois', async ({
  page,
  baseURL,
}) => {
  const seed = await seedTicketToMergeIntoPending(baseURL!)
  await signIn(page, seed.agent, userPassword)
  const pendingProtocol = await protocolOf(page, seed.pendingId)
  const closedProtocol = await protocolOf(page, seed.ticketId)
  const agentName = agentNameOf(seed.agent)

  await page.goto(`/atendimentos/${seed.ticketId}`)
  const details = page.getByRole('region', { name: 'Atendimento', exact: true })
  await expect(details).toContainText('Encerrado')
  await expect(page.getByRole('button', { name: 'Corrigir' })).toBeVisible()
  await page.getByRole('button', { name: 'Mesclar em pendente' }).click()

  const dialog = page.getByRole('dialog', { name: 'Mesclar em pendente' })
  await expect(dialog).toContainText(
    'As mensagens deste atendimento passam para o pendente escolhido, que fica com a situação e os dados deste encerramento. Este atendimento fica registrado como Mesclado.',
  )
  await expect(dialog.getByRole('radio')).toHaveCount(1)
  await expect(dialog).toContainText(pendingProtocol)
  await expect(dialog).toContainText(seed.reason)
  await expect(dialog).toContainText(`por ${agentName}`)
  await expect(dialog.getByRole('button', { name: 'Mesclar em pendente' })).toBeEnabled()

  await dialog.getByRole('button', { name: 'Mesclar em pendente' }).click()
  await expect(page.getByText('Atendimento mesclado')).toBeVisible()

  await expect(page).toHaveURL(new RegExp(`/atendimentos/${seed.pendingId}$`))
  await expect(details).toContainText('Encerrado')
  await expect(details).toContainText('Segunda via')
  await expect(details).toContainText('Enviada por e-mail.')
  await expect(details).toContainText(agentName)

  await expect(conversation(page).getByText('Preciso da segunda via do contracheque')).toBeVisible()
  await expect(conversation(page).getByText('Voltei, o comprovante veio errado')).toBeVisible()
  const first = await conversation(page)
    .getByText('Preciso da segunda via do contracheque')
    .boundingBox()
  const last = await conversation(page).getByText('Voltei, o comprovante veio errado').boundingBox()
  expect(first!.y).toBeLessThan(last!.y)
  const notice = mergeNotices(page, closedProtocol)
  await expect(notice).toBeVisible()
  await expect(notice).toContainText(`${agentName} mesclou o atendimento`)
  await expect(notice).not.toContainText('Motivo:')

  await page.goto('/atendimentos')
  await page.getByRole('searchbox', { name: 'Buscar chamados' }).fill(closedProtocol)
  const rows = page.getByRole('table').locator('tbody').getByRole('row')
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText('Mesclado')
  await expect(rows.first()).not.toContainText('Encerrado')
})

test('o atendimento cancelado mescla e a conversa mostra o motivo do cancelamento', async ({
  page,
  baseURL,
}) => {
  const seed = await seedTicketToMergeIntoPending(baseURL!, { cancelled: true })
  await signIn(page, seed.agent, userPassword)
  const closedProtocol = await protocolOf(page, seed.ticketId)

  await page.goto(`/atendimentos/${seed.ticketId}`)
  const details = page.getByRole('region', { name: 'Atendimento', exact: true })
  await expect(details).toContainText('Cancelado')
  await expect(page.getByRole('button', { name: 'Corrigir' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Mesclar em pendente' }).click()
  const dialog = page.getByRole('dialog', { name: 'Mesclar em pendente' })
  await expect(dialog.getByRole('radio')).toHaveCount(1)
  await dialog.getByRole('button', { name: 'Mesclar em pendente' }).click()

  await expect(page).toHaveURL(new RegExp(`/atendimentos/${seed.pendingId}$`))
  const notice = mergeNotices(page, closedProtocol)
  await expect(notice).toBeVisible()
  await expect(notice).toContainText(`Motivo: ${seed.cancelReason}`)
  const noticeBox = (await notice.boundingBox())!
  const firstMessage = (await conversation(page)
    .getByText('Preciso da segunda via do contracheque')
    .boundingBox())!
  const lastMessage = (await conversation(page)
    .getByText('Voltei, o comprovante veio errado')
    .boundingBox())!
  expect(firstMessage.y).toBeLessThan(lastMessage.y)
  expect(noticeBox.y).toBeGreaterThan(lastMessage.y)
})

test('cancelar a janela da mesclagem não muda nada', async ({ page, baseURL }) => {
  const seed = await seedTicketToMergeIntoPending(baseURL!)
  await signIn(page, seed.agent, userPassword)
  const closedProtocol = await protocolOf(page, seed.ticketId)

  await page.goto(`/atendimentos/${seed.ticketId}`)
  const details = page.getByRole('region', { name: 'Atendimento', exact: true })
  await page.getByRole('button', { name: 'Mesclar em pendente' }).click()
  const dialog = page.getByRole('dialog', { name: 'Mesclar em pendente' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(dialog).toBeHidden()

  await expect(page).toHaveURL(new RegExp(`/atendimentos/${seed.ticketId}$`))
  await expect(details).toContainText('Encerrado')
  const closed = await page.request.get(`/api/tickets/${seed.ticketId}`)
  expect(await closed.json()).toMatchObject({ status: 'closed' })
  const pending = await page.request.get(`/api/tickets/${seed.pendingId}`)
  expect(await pending.json()).toMatchObject({ status: 'pending' })

  await page.goto(`/atendimentos/${seed.pendingId}`)
  await expect(mergeNotices(page, closedProtocol)).toHaveCount(0)
})

test('quando alguém retoma o pendente antes, a janela avisa, recarrega e cai no que sobrou', async ({
  page,
  baseURL,
}) => {
  const seed = await seedTicketToMergeIntoPending(baseURL!, { secondPending: true })
  await signIn(page, seed.agent, userPassword)

  const secondId = seed.secondPendingId!
  const firstProtocol = await protocolOf(page, seed.pendingId)
  const secondProtocol = await protocolOf(page, secondId)

  await page.goto(`/atendimentos/${seed.ticketId}`)
  await page.getByRole('button', { name: 'Mesclar em pendente' }).click()
  const dialog = page.getByRole('dialog', { name: 'Mesclar em pendente' })
  await expect(dialog.getByRole('radio')).toHaveCount(2)
  await expect(dialog).toContainText(firstProtocol)
  await expect(dialog).toContainText(secondProtocol)

  await dialog.getByRole('radio').nth(1).check()
  await expect(dialog.getByRole('radio').nth(1)).toBeChecked()
  await resumeElsewhere(page, seed, secondId)

  await dialog.getByRole('button', { name: 'Mesclar em pendente' }).click()
  await expect(dialog).toContainText(
    'Este chamado pendente não está mais pendente. Atualize a lista e tente novamente.',
  )
  await expect(dialog.getByRole('radio')).toHaveCount(1)
  await expect(dialog.getByRole('radio')).toBeChecked()
  await expect(dialog).toContainText(firstProtocol)
  await expect(dialog).not.toContainText(secondProtocol)

  await resumeElsewhere(page, seed, seed.pendingId, secondId)
  await dialog.getByRole('button', { name: 'Mesclar em pendente' }).click()
  await expect(dialog.getByRole('radio')).toHaveCount(0)
  await expect(dialog).toContainText('Este contato não tem mais chamado pendente.')
  await expect(dialog.getByRole('button', { name: 'Mesclar em pendente' })).toBeDisabled()

  const closed = (await (await page.request.get(`/api/tickets/${seed.ticketId}`)).json()) as {
    status: string
  }
  expect(closed.status).toBe('closed')
  const resumed = (await (await page.request.get(`/api/tickets/${seed.pendingId}`)).json()) as {
    status: string
  }
  expect(resumed.status).toBe('in_progress')
})

test('a ação não aparece para quem não pode corrigir, no transferido, no mesclado nem sem pendente', async ({
  page,
  baseURL,
}) => {
  const seed = await seedTicketToMergeIntoPending(baseURL!)

  await signIn(page, seed.otherAgent, userPassword)
  await page.goto(`/atendimentos/${seed.ticketId}`)
  await expect(page.getByRole('region', { name: 'Atendimento', exact: true })).toContainText(
    'Encerrado',
  )
  await expect(page.getByRole('button', { name: 'Corrigir' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Mesclar em pendente' })).toHaveCount(0)
  const refused = await page.request.post(`/api/tickets/${seed.ticketId}/merge-into-pending`, {
    data: { pendingTicketId: seed.pendingId },
  })
  expect(refused.status()).toBe(403)
  await clearSession(page)

  const transferred = await seedTransferredTicket(baseURL!)
  await signIn(page, transferred.origin.agent, userPassword)
  await page.goto(`/atendimentos/${transferred.ticketId}`)
  await expect(page.getByRole('region', { name: 'Atendimento', exact: true })).toContainText(
    'Encerrado',
  )
  await expect(page.getByRole('button', { name: 'Corrigir' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Mesclar em pendente' })).toHaveCount(0)
  await clearSession(page)

  const merged = await seedMergedTicket(baseURL!)
  await signIn(page, merged.agent, userPassword)
  await page.goto(`/atendimentos/${merged.merged.id}`)
  await expect(page.getByRole('region', { name: 'Conversa', exact: true })).toContainText(
    'Chamado mesclado',
  )
  await expect(page.getByRole('button', { name: 'Corrigir' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Mesclar em pendente' })).toHaveCount(0)
  await clearSession(page)

  const closed = await seedClosedTicket(baseURL!)
  await signIn(page, closed.agent, userPassword)
  await page.goto(`/atendimentos/${closed.ticketId}`)
  await expect(page.getByRole('button', { name: 'Corrigir' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mesclar em pendente' })).toHaveCount(0)
})

test('atendimento avulso não é mesclado em pendente', async ({ page, baseURL }) => {
  const seed = await seedTicketToMergeIntoPending(baseURL!)
  await signIn(page, seed.agent, userPassword)
  const closed = (await (await page.request.get(`/api/tickets/${seed.ticketId}`)).json()) as {
    contact: { id: number }
  }
  const endedAt = new Date(Date.now() - 30 * 60 * 1000)
  const startedAt = new Date(endedAt.getTime() - 15 * 60 * 1000)
  const registered = await page.request.post(`/api/sectors/${seed.sector.id}/phone-tickets`, {
    data: {
      contactId: closed.contact.id,
      organizationId: seed.organization.id,
      moduleIds: [seed.module.id],
      subject: 'Segunda via',
      resolution: 'Orientado por telefone.',
      startedAt: startedAt.toISOString(),
      endedAt: endedAt.toISOString(),
      clientRequestId: crypto.randomUUID(),
    },
  })
  expect(registered.status()).toBe(201)
  const phoneTicket = (await registered.json()) as { id: number }

  const refused = await page.request.post(`/api/tickets/${phoneTicket.id}/merge-into-pending`, {
    data: { pendingTicketId: seed.pendingId },
  })
  expect(refused.status()).toBe(409)
  expect((await refused.json()).error).toBe(
    'Registro por telefone não pode ser mesclado em pendente.',
  )

  await page.goto(`/atendimentos/${phoneTicket.id}`)
  const details = page.getByRole('region', { name: 'Atendimento', exact: true })
  await expect(details).toContainText('Encerrado')
  await expect(page.getByRole('button', { name: 'Mesclar em pendente' })).toHaveCount(0)
  const pending = (await (await page.request.get(`/api/tickets/${seed.pendingId}`)).json()) as {
    status: string
  }
  expect(pending.status).toBe('pending')
})
