import { expect, request as apiRequest, type Locator, type Page } from '@playwright/test'
import {
  adminApi,
  json,
  ok,
  seedContact,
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

const sheetOf = (page: Page) => page.getByRole('dialog')

async function openActionsMenu(page: Page) {
  await page.getByRole('button', { name: 'Mais ações' }).click()
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  return menu
}

async function clickMergeIntoClosed(menu: Locator) {
  await menu
    .getByRole('menuitem', { name: 'Mesclar em encerrado ou pendente', exact: true })
    .click()
}

async function openMergeSheet(page: Page) {
  await clickMergeIntoClosed(await openActionsMenu(page))
}

async function mergeWithoutEditing(page: Page) {
  const sheet = sheetOf(page)
  await sheet.getByRole('button', { name: 'Continuar' }).click()
  await expect(page.getByRole('dialog', { name: 'Editar a resolução?' })).toBeVisible()
  await sheet.getByRole('button', { name: 'Mesclar sem editar' }).click()
}

async function seedClosedTargets(baseURL: string) {
  const { sector, agent, supervisor } = await seedSector(baseURL)
  const { id, phone } = unique()
  const contact = `Cliente ${id}`
  const { id: contactId, organizationId } = await seedContact(baseURL, sector.id, contact, phone)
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

  await receive('Primeiro atendimento')
  const firstClosed = await close('Acesso ao portal bloqueado')
  await receive('Segundo atendimento')
  const secondClosed = await close('Segunda via do boleto não gerada')

  const now = new Date()
  const phoneTicket = await json<{ id: number; protocol: string }>(
    await api.post(`/api/sectors/${sector.id}/phone-tickets`, {
      data: {
        contactId,
        organizationId,
        moduleIds: [module.id],
        subject: 'Atendimento por telefone',
        resolution: 'Ligação encerrada.',
        startedAt: new Date(now.getTime() - 60_000).toISOString(),
        endedAt: now.toISOString(),
        clientRequestId: crypto.randomUUID(),
      },
    }),
  )

  await receive('Deu certo, obrigado! Só preciso confirmar uma coisa.')
  const newTicket = await queued()
  ok(await api.post(`/api/tickets/${newTicket.id}/assign`))
  await api.dispose()
  return {
    sector,
    agent,
    supervisor,
    contact,
    phone,
    module,
    organizationId,
    contactId,
    firstClosed,
    secondClosed,
    phoneTicket,
    newTicket,
  }
}

type Seed = Awaited<ReturnType<typeof seedClosedTargets>>

type MockLaunch = {
  status: string
  legacyNumber?: string | null
  launchedAt?: string | null
  errorReason?: string | null
}

function targetJSON(
  seed: Seed,
  protocolled: ListTicket,
  subject: string,
  launch: MockLaunch = { status: 'pending' },
) {
  const closedAt = new Date().toISOString()
  return {
    id: protocolled.id,
    protocol: protocolled.protocol,
    kind: 'closed',
    sortAt: closedAt,
    closedAt,
    subject,
    resolution: 'Resolvido com o contato.',
    modules: [seed.module.name],
    assigneeName: agentNameOf(seed.agent),
    launch: {
      status: launch.status,
      legacyNumber: launch.legacyNumber ?? null,
      launchedAt: launch.launchedAt ?? null,
      errorReason: launch.errorReason ?? null,
    },
  }
}

test('responsável vê a ação, a lista marca o último encerrado e a mesclagem abre o destino', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedTargets(baseURL!)
  await signIn(page, seed.agent, userPassword)
  await page.goto(`/chamados/${seed.newTicket.id}`)

  await expect(
    page.getByRole('button', { name: 'Mesclar em encerrado ou pendente', exact: true }),
  ).toHaveCount(0)
  const menu = await openActionsMenu(page)
  await expect(
    menu.getByRole('menuitem', { name: 'Mesclar em encerrado ou pendente', exact: true }),
  ).toBeVisible()
  expect(await menu.getByRole('menuitem').allTextContents()).toEqual([
    'Mesclar em encerrado ou pendente',
    'Devolver à fila',
    'Colocar como pendente',
    'Transferir',
    'Outro setor',
    'Cancelar chamado',
  ])
  await expect(menu.getByRole('separator')).toHaveCount(1)
  await clickMergeIntoClosed(menu)

  const sheet = sheetOf(page)
  await expect(sheet).toBeVisible()
  await expect(sheet.getByRole('radio')).toHaveCount(2)
  await expect(sheet).toContainText('Atendimentos avulsos não entram.')
  await expect(sheet).not.toContainText('Atendimento avulso')
  await expect(sheet).toContainText(seed.secondClosed.protocol)
  await expect(sheet).toContainText(seed.firstClosed.protocol)
  await expect(sheet).toContainText('Segunda via do boleto não gerada')
  await expect(sheet).toContainText(seed.module.name)
  await expect(sheet).toContainText(agentNameOf(seed.agent))
  await expect(sheet).toContainText('Sem lançamento')
  await expect(sheet).toContainText(
    'A mesclagem não cria outro atendimento e não pode ser desfeita.',
  )

  const latest = sheet.locator('label').filter({ hasText: seed.secondClosed.protocol })
  await expect(latest).toContainText('Último')
  await expect(latest.getByRole('radio')).toBeChecked()
  await expect(
    sheet.locator('label').filter({ hasText: seed.firstClosed.protocol }).getByRole('radio'),
  ).not.toBeChecked()

  await sheet.getByRole('button', { name: 'Continuar' }).click()
  const question = page.getByRole('dialog', { name: 'Editar a resolução?' })
  await expect(question).toContainText(
    `O atendimento ${seed.secondClosed.protocol} continua encerrado, com a resolução atual.`,
  )
  await expect(question).toContainText(
    'Só a resolução. Assunto, módulos, órgão e horários ficam como estão.',
  )
  await sheet.getByRole('button', { name: 'Mesclar sem editar' }).click()
  await expect(page.getByText('Chamado mesclado', { exact: true })).toBeVisible()

  await expect(page).toHaveURL(new RegExp(`/atendimentos/${seed.secondClosed.id}$`))
  const details = page.getByRole('region', { name: 'Atendimento', exact: true })
  await expect(details).toContainText('Encerrado')
  await expect(details).toContainText('Segunda via do boleto não gerada')
  await expect(page.getByText('Deu certo, obrigado! Só preciso confirmar uma coisa.')).toBeVisible()
  await expect(
    page.getByText(`mesclou o chamado ${seed.newTicket.protocol} neste atendimento`),
  ).toBeVisible()
})

test('com pendente no contato, Retomar chamado abre o menu e Mesclar em encerrado ou pendente vem logo depois', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedTargets(baseURL!)
  const api = await apiRequest.newContext({ baseURL })
  ok(await api.post('/api/auth/login', { data: { email: seed.agent, password: userPassword } }))
  ok(
    await api.post(`/api/tickets/${seed.newTicket.id}/pending`, {
      data: { reason: 'Aguardando o cliente' },
    }),
  )
  ok(
    await api.post(`/api/test/messaging/sectors/${seed.sector.id}/receive`, {
      data: {
        externalMessageId: `E2E-${unique().id}`,
        phone: seed.phone,
        contactName: seed.contact,
        body: 'Voltei com outra dúvida',
      },
    }),
  )
  const tickets = await json<ListTicket[]>(await api.get(`/api/sectors/${seed.sector.id}/tickets`))
  const queued = tickets.find(
    (ticket) => ticket.status === 'queued' && ticket.contact.name === seed.contact,
  )
  expect(queued).toBeTruthy()
  ok(await api.post(`/api/tickets/${queued!.id}/assign`))
  await api.dispose()

  await signIn(page, seed.agent, userPassword)
  await page.goto(`/chamados/${queued!.id}`)
  const menu = await openActionsMenu(page)
  expect(await menu.getByRole('menuitem').allTextContents()).toEqual([
    'Retomar chamado',
    'Mesclar em encerrado ou pendente',
    'Devolver à fila',
    'Colocar como pendente',
    'Transferir',
    'Outro setor',
    'Cancelar chamado',
  ])
  await expect(menu.getByRole('separator')).toHaveCount(2)
  const lastMenuChildRole = await menu.evaluate((element) =>
    element.lastElementChild?.getAttribute('role'),
  )
  expect(lastMenuChildRole).toBe('menuitem')

  await clickMergeIntoClosed(menu)
  const sheet = sheetOf(page)
  await expect(sheet).toBeVisible()
  await expect(sheet.getByRole('radio')).toHaveCount(3)
  await expect(sheet.locator('label').filter({ hasText: 'Aguardando o cliente' })).toContainText(
    'Pendente',
  )
})

test('o responsável escolhe outro destino e a ficha dele abre com a conversa', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedTargets(baseURL!)
  await signIn(page, seed.agent, userPassword)
  await page.goto(`/chamados/${seed.newTicket.id}`)
  await openMergeSheet(page)

  const sheet = sheetOf(page)
  const other = sheet.locator('label').filter({ hasText: seed.firstClosed.protocol })
  await other.getByRole('radio').check()
  await expect(other.getByRole('radio')).toBeChecked()
  await expect(
    sheet.locator('label').filter({ hasText: seed.secondClosed.protocol }).getByRole('radio'),
  ).not.toBeChecked()

  await mergeWithoutEditing(page)
  await expect(page.getByText('Chamado mesclado', { exact: true })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${seed.firstClosed.id}$`))
  await expect(
    page.getByText(`mesclou o chamado ${seed.newTicket.protocol} neste atendimento`),
  ).toBeVisible()
})

test('cada destino mostra a situação do lançamento, de Lançado a Sem lançamento', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedTargets(baseURL!)
  const target = seed.secondClosed
  const launched = targetJSON(seed, target, 'Lançado com número', {
    status: 'launched',
    legacyNumber: '004821',
    launchedAt: '2026-12-05T21:06:00Z',
  })
  const failed = targetJSON(seed, seed.firstClosed, 'Erro no lançamento', {
    status: 'failed',
    errorReason: 'O 4R não respondeu a tempo na última tentativa.',
  })
  const pending = targetJSON(
    seed,
    { ...target, id: target.id + 1000, protocol: '2026-000901' },
    'A lançar',
    {
      status: 'pending',
    },
  )
  const noLaunch = targetJSON(
    seed,
    { ...target, id: target.id + 2000, protocol: '2026-000902' },
    'Sem lançamento no legado',
    { status: 'none' },
  )
  await page.route(`**/api/tickets/${seed.newTicket.id}/merge-targets`, (route) =>
    route.fulfill({ json: [launched, failed, pending, noLaunch] }),
  )

  await signIn(page, seed.agent, userPassword)
  await page.goto(`/chamados/${seed.newTicket.id}`)
  await openMergeSheet(page)

  const sheet = sheetOf(page)
  await expect(sheet).toContainText('Lançado')
  await expect(sheet).toContainText('nº 004821')
  await expect(sheet).toContainText('Lançado em')
  await expect(sheet).toContainText('A lançar')
  await expect(sheet).toContainText('Erro')
  await expect(sheet).toContainText('Motivo: O 4R não respondeu a tempo na última tentativa.')
  await expect(sheet).toContainText('Sem lançamento')
})

test('o destino lançado manualmente não aparece como A lançar', async ({ page, baseURL }) => {
  const seed = await seedClosedTargets(baseURL!)
  const manual = targetJSON(seed, seed.secondClosed, 'Lançado à mão no 4R', {
    status: 'manual',
    legacyNumber: '005100',
  })
  await page.route(`**/api/tickets/${seed.newTicket.id}/merge-targets`, (route) =>
    route.fulfill({ json: [manual] }),
  )

  await signIn(page, seed.agent, userPassword)
  await page.goto(`/chamados/${seed.newTicket.id}`)
  await openMergeSheet(page)

  const sheet = sheetOf(page)
  await expect(sheet).toContainText('Lançado manualmente')
  await expect(sheet).not.toContainText('A lançar')
  await sheet.getByRole('button', { name: 'Continuar' }).click()
  await expect(sheet).toContainText('nº 005100')
  await sheet.getByRole('button', { name: 'Editar resolução' }).click()
  await expect(sheet).toContainText('A edição não é reenviada ao 4R.')
})

test('destino sendo enviado ao 4R: o aviso aparece e a confirmação fica desabilitada', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedTargets(baseURL!)
  const sending = targetJSON(seed, seed.secondClosed, 'Segunda via do boleto não gerada', {
    status: 'sending',
  })
  await page.route(`**/api/tickets/${seed.newTicket.id}/merge-targets`, (route) =>
    route.fulfill({ json: [sending] }),
  )

  await signIn(page, seed.agent, userPassword)
  await page.goto(`/chamados/${seed.newTicket.id}`)
  await openMergeSheet(page)

  const sheet = sheetOf(page)
  await expect(sheet).toContainText('Enviando')
  await expect(sheet).toContainText(
    'Este atendimento está sendo enviado ao sistema legado agora. Tente mesclar de novo em alguns minutos.',
  )
  await expect(sheet.getByRole('button', { name: 'Continuar' })).toBeDisabled()
})

test('se o chamado for encerrado antes da confirmação, a mesclagem é recusada e nada muda', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedTargets(baseURL!)
  await signIn(page, seed.agent, userPassword)
  await page.goto(`/chamados/${seed.newTicket.id}`)
  await openMergeSheet(page)

  const sheet = sheetOf(page)
  await expect(sheet).toBeVisible()
  ok(
    await page.request.post(`/api/tickets/${seed.newTicket.id}/cancel`, {
      data: { reason: '' },
    }),
  )
  await sheet.getByRole('button', { name: 'Continuar' }).click()
  await sheet.getByRole('button', { name: 'Mesclar sem editar' }).click()
  await expect(sheet).toContainText('Este chamado já foi encerrado.')
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.newTicket.id}$`))
})

test('se a mesclagem falhar, a janela recarrega a lista de encerrados', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedTargets(baseURL!)
  const stale = {
    id: seed.phoneTicket.id,
    protocol: seed.phoneTicket.protocol,
    kind: 'closed',
    sortAt: new Date().toISOString(),
    closedAt: new Date().toISOString(),
    subject: 'Atendimento por telefone',
    modules: [],
    assigneeName: agentNameOf(seed.agent),
    launch: { status: 'none', legacyNumber: null, launchedAt: null, errorReason: null },
  }
  let confirming = false
  await page.route(`**/api/tickets/${seed.newTicket.id}/merge-into-closed`, (route) => {
    confirming = true
    return route.continue()
  })
  await page.route(`**/api/tickets/${seed.newTicket.id}/merge-targets`, (route) =>
    confirming ? route.continue() : route.fulfill({ json: [stale] }),
  )

  await signIn(page, seed.agent, userPassword)
  await page.goto(`/chamados/${seed.newTicket.id}`)
  await openMergeSheet(page)

  const sheet = sheetOf(page)
  await expect(sheet.getByRole('radio')).toHaveCount(1)
  await expect(sheet).toContainText(seed.phoneTicket.protocol)

  await sheet.getByRole('button', { name: 'Continuar' }).click()
  await sheet.getByRole('button', { name: 'Mesclar sem editar' }).click()
  await expect(sheet).toContainText(
    'Este atendimento não pode mais receber a mesclagem. Atualize a lista e escolha outro.',
  )
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.newTicket.id}$`))

  await expect(sheet.getByRole('radio')).toHaveCount(2)
  await expect(sheet).not.toContainText(seed.phoneTicket.protocol)
  await expect(
    sheet.locator('label').filter({ hasText: seed.secondClosed.protocol }).getByRole('radio'),
  ).toBeChecked()
})

test('supervisor que não é o responsável não vê a ação, e a API recusa a leitura', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedTargets(baseURL!)
  await signIn(page, seed.supervisor, userPassword)
  await page.goto(`/chamados/${seed.newTicket.id}`)
  await expect(page.getByRole('heading', { name: seed.contact })).toBeVisible()

  const menu = await openActionsMenu(page)
  await expect(
    menu.getByRole('menuitem', { name: 'Mesclar em encerrado ou pendente', exact: true }),
  ).toHaveCount(0)
  await page.keyboard.press('Escape')
  const response = await page.request.get(`/api/tickets/${seed.newTicket.id}/merge-targets`)
  expect(response.status()).toBe(403)
})

test('editar a resolução mescla com o texto novo e o histórico do destino mostra a alteração', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedTargets(baseURL!)
  await signIn(page, seed.agent, userPassword)
  await page.goto(`/chamados/${seed.newTicket.id}`)

  await openMergeSheet(page)
  const sheet = sheetOf(page)
  await sheet.getByRole('button', { name: 'Continuar' }).click()
  const question = page.getByRole('dialog', { name: 'Editar a resolução?' })
  await expect(question).toContainText(
    'Você pode editar mesmo sem ter sido o responsável pelo atendimento anterior.',
  )
  await question.getByRole('button', { name: 'Editar resolução' }).click()

  const edit = page.getByRole('dialog', { name: 'Editar a resolução', exact: true })
  await expect(edit).not.toContainText(
    'Você pode editar mesmo sem ter sido o responsável pelo atendimento anterior.',
  )
  await expect(edit).toContainText(seed.secondClosed.protocol)
  await expect(edit.getByText('Encerrado', { exact: true })).toBeVisible()
  const field = edit.getByLabel('Resolução do atendimento')
  await expect(field).toHaveValue('Resolvido com o contato.')

  await field.fill('   ')
  await edit.getByRole('button', { name: 'Mesclar e editar a resolução' }).click()
  await expect(edit).toContainText('Preencha a resolução.')
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.newTicket.id}$`))

  await field.fill('Resolvido com o contato e a segunda via enviada.')
  await edit.getByRole('button', { name: 'Mesclar e editar a resolução' }).click()
  await expect(page.getByText('Chamado mesclado', { exact: true })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${seed.secondClosed.id}$`))

  const details = page.getByRole('region', { name: 'Atendimento', exact: true })
  await expect(details).toContainText('Resolvido com o contato e a segunda via enviada.')
  const history = details.getByRole('list', { name: 'Histórico de alterações' })
  await expect(history).toContainText(`Motivo: Mesclagem do chamado «${seed.newTicket.protocol}»`)
  await expect(history).toContainText(
    'Resolvido com o contato. → Resolvido com o contato e a segunda via enviada.',
  )
})

test('a edição avisa o efeito em cada situação do lançamento', async ({ page, baseURL }) => {
  const seed = await seedClosedTargets(baseURL!)
  const target = seed.secondClosed
  const launched = targetJSON(seed, target, 'Lançado com número', {
    status: 'launched',
    legacyNumber: '004821',
    launchedAt: '2026-12-05T21:06:00Z',
  })
  const failed = targetJSON(seed, seed.firstClosed, 'Erro no lançamento', {
    status: 'failed',
    errorReason: 'O 4R não respondeu a tempo na última tentativa.',
  })
  const pending = targetJSON(
    seed,
    { ...target, id: target.id + 1000, protocol: '2026-000901' },
    'A lançar',
    { status: 'pending' },
  )
  const noLaunch = targetJSON(
    seed,
    { ...target, id: target.id + 2000, protocol: '2026-000902' },
    'Sem lançamento no legado',
    { status: 'none' },
  )
  await page.route(`**/api/tickets/${seed.newTicket.id}/merge-targets`, (route) =>
    route.fulfill({ json: [launched, failed, pending, noLaunch] }),
  )

  await signIn(page, seed.agent, userPassword)
  await page.goto(`/chamados/${seed.newTicket.id}`)

  const openEdit = async (protocol: string) => {
    await openMergeSheet(page)
    const sheet = sheetOf(page)
    await sheet.locator('label').filter({ hasText: protocol }).getByRole('radio').check()
    await sheet.getByRole('button', { name: 'Continuar' }).click()
    await page
      .getByRole('dialog', { name: 'Editar a resolução?' })
      .getByRole('button', { name: 'Editar resolução' })
      .click()
    const edit = page.getByRole('dialog', { name: 'Editar a resolução', exact: true })
    await expect(edit).toContainText(protocol)
    return edit
  }

  let edit = await openEdit(launched.protocol)
  await expect(edit).toContainText('Já lançado no 4R (nº 004821')
  await expect(edit).toContainText('A edição não é reenviada ao 4R.')
  await edit.getByRole('button', { name: 'Cancelar' }).click()

  edit = await openEdit(failed.protocol)
  await expect(edit).toContainText(
    'Erro: O 4R não respondeu a tempo na última tentativa. A resolução nova vale para o próximo envio ao 4R.',
  )
  await edit.getByRole('button', { name: 'Cancelar' }).click()

  edit = await openEdit(pending.protocol)
  await expect(edit).toContainText('A lançar. A resolução nova vale para o próximo envio ao 4R.')
  await edit.getByRole('button', { name: 'Cancelar' }).click()

  edit = await openEdit(noLaunch.protocol)
  await expect(edit).toContainText(
    'Sem lançamento no 4R. Este atendimento não vai ao legado, então a edição fica registrada só no XET.',
  )
})

test('a recusa da mesclagem mantém o texto digitado no campo', async ({ page, baseURL }) => {
  const seed = await seedClosedTargets(baseURL!)
  let attempts = 0
  await page.route(`**/api/tickets/${seed.newTicket.id}/merge-into-closed`, (route) => {
    attempts += 1
    if (attempts === 1) {
      return route.fulfill({
        status: 409,
        json: {
          error:
            'Este atendimento está sendo enviado ao sistema legado agora. Tente mesclar de novo em alguns minutos.',
        },
      })
    }
    return route.continue()
  })

  await signIn(page, seed.agent, userPassword)
  await page.goto(`/chamados/${seed.newTicket.id}`)
  await openMergeSheet(page)
  const sheet = sheetOf(page)
  await sheet.getByRole('button', { name: 'Continuar' }).click()
  await page
    .getByRole('dialog', { name: 'Editar a resolução?' })
    .getByRole('button', { name: 'Editar resolução' })
    .click()

  const edit = page.getByRole('dialog', { name: 'Editar a resolução', exact: true })
  const field = edit.getByLabel('Resolução do atendimento')
  const typed = 'Resolvido com a segunda via enviada por e-mail.'
  await field.fill(typed)
  await edit.getByRole('button', { name: 'Mesclar e editar a resolução' }).click()

  await expect(edit).toBeVisible()
  await expect(edit).toContainText(
    'Este atendimento está sendo enviado ao sistema legado agora. Tente mesclar de novo em alguns minutos.',
  )
  await expect(field).toHaveValue(typed)

  await edit.getByRole('button', { name: 'Mesclar e editar a resolução' }).click()
  await expect(page.getByText('Chamado mesclado', { exact: true })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${seed.secondClosed.id}$`))
  await expect(page.getByRole('region', { name: 'Atendimento', exact: true })).toContainText(typed)
})

test('no celular, no tema escuro e com texto grande a janela abre, prende o foco e mescla', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedTargets(baseURL!)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    localStorage.setItem('theme', 'dark')
    localStorage.setItem('text-size', 'larger')
  })
  await signIn(page, seed.agent, userPassword)
  await page.goto(`/chamados/${seed.newTicket.id}`)

  await openMergeSheet(page)
  const sheet = sheetOf(page)
  await expect(sheet).toBeVisible()
  await expect(sheet.getByRole('radio').first()).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(sheet).toBeVisible()
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)

  await sheet.getByRole('button', { name: 'Continuar' }).click()
  await page
    .getByRole('dialog', { name: 'Editar a resolução?' })
    .getByRole('button', { name: 'Editar resolução' })
    .click()
  const edit = page.getByRole('dialog', { name: 'Editar a resolução', exact: true })
  const field = edit.getByLabel('Resolução do atendimento')
  await expect(field).toHaveValue('Resolvido com o contato.')
  await expect(edit).toContainText(
    'Sem lançamento no 4R. Este atendimento não vai ao legado, então a edição fica registrada só no XET.',
  )
  const editOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )
  expect(editOverflow).toBeLessThanOrEqual(0)

  await field.fill('Resolvido no celular.')
  await edit.getByRole('button', { name: 'Mesclar e editar a resolução' }).click()
  await expect(page.getByText('Chamado mesclado', { exact: true })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${seed.secondClosed.id}$`))
})
