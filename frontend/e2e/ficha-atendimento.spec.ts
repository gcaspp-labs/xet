import { expect, request as apiRequest, type Page } from '@playwright/test'
import {
  admin,
  adminApi,
  agentDisplayName,
  clearSession,
  defaultMunicipality,
  json,
  ok,
  seedClosedTicket,
  seedDirectory,
  seedMergedTicket,
  seedSector,
  signIn,
  test,
  unique,
  unrouteAfterEach,
  userPassword,
} from './fixtures'

unrouteAfterEach()

const sidebar = '[data-slot=sidebar-inner]'
const conversation = (page: Page) => page.getByRole('region', { name: 'Conversa', exact: true })
const details = (page: Page) => page.getByRole('region', { name: 'Atendimento', exact: true })

async function expectReadOnly(page: Page) {
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toHaveCount(0)
  for (const name of [
    'Gravar áudio',
    'Anexar arquivo',
    'Enviar mensagem',
    'Reenviar',
    'Assumir',
    'Encerrar',
    'Devolver à fila',
    'Transferir',
    'Outro setor',
    'Cancelar chamado',
    'Mais ações',
  ]) {
    await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0)
  }
  await expect(page.getByLabel('Arquivo para enviar')).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Fila do setor' })).toHaveCount(0)
  await expect(page.getByText('Conversas do setor')).toHaveCount(0)
  await expect(page.getByRole('status', { name: 'Só leitura' })).toBeVisible()
  await expect(details(page).getByRole('tab')).toHaveText(['Detalhes', 'Histórico'])
}

async function seedCancelledTicket(baseURL: string) {
  const { sector, agent, supervisor } = await seedSector(baseURL)
  const admins = await apiRequest.newContext({ baseURL })
  ok(
    await admins.post('/api/auth/login', {
      data: { email: admin.email, password: admin.password },
    }),
  )
  ok(await admins.post(`/api/sectors/${sector.id}/connection`))
  ok(await admins.post(`/api/test/messaging/sectors/${sector.id}/pair`))
  const { id, phone } = unique()
  ok(
    await admins.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
      data: {
        externalMessageId: `E2E-${id}`,
        phone,
        contactName: 'Golpe',
        body: 'Seu boleto venceu',
      },
    }),
  )
  await admins.dispose()
  const agentApi = await apiRequest.newContext({ baseURL })
  ok(await agentApi.post('/api/auth/login', { data: { email: agent, password: userPassword } }))
  const [ticket] = await json<{ id: number }[]>(
    await agentApi.get(`/api/sectors/${sector.id}/tickets`),
  )
  ok(await agentApi.post(`/api/tickets/${ticket.id}/assign`))
  ok(
    await agentApi.post(`/api/tickets/${ticket.id}/cancel`, {
      data: { reason: 'Golpe do falso boleto.' },
    }),
  )
  await agentApi.dispose()
  return { ticketId: ticket.id, agent, supervisor }
}

test('a ficha do atendimento encerrado é só leitura e o Corrigir fica visível só para quem pode', async ({
  page,
  baseURL,
}) => {
  const { ticketId, agent, otherAgent, supervisor } = await seedClosedTicket(baseURL!)
  const agentName = agentDisplayName(agent)

  await signIn(page, agent, userPassword)
  await page.goto(`/atendimentos/${ticketId}`)
  await expect(
    conversation(page).getByRole('listitem', { name: 'Mensagem recebida' }),
  ).toContainText('Contracheque')
  await expect(
    conversation(page)
      .getByRole('listitem', { name: 'Registro do chamado' })
      .filter({ hasText: `${agentName} encerrou o chamado` }),
  ).toBeVisible()
  await expect(page.getByRole('status', { name: 'Só leitura' })).toContainText('Encerrado em')
  await expectReadOnly(page)
  await expect(page.locator(sidebar).getByRole('link', { name: 'Atendimentos' })).toHaveAttribute(
    'data-active',
    '',
  )
  await expect(details(page)).toContainText('Contracheque')
  await expect(details(page)).toContainText('Enviada a segunda via.')
  await details(page).getByRole('tab', { name: 'Histórico' }).click()
  await expect(details(page).getByRole('list', { name: 'Chamados do contato' })).toHaveCount(0)
  await expect(details(page)).toContainText('Nenhum chamado no histórico.')
  await details(page).getByRole('tab', { name: 'Detalhes' }).click()

  const correctButton = page.getByRole('button', { name: 'Corrigir', exact: true })
  await expect(correctButton).toBeVisible()
  await correctButton.click()
  const sheet = page.getByRole('dialog', { name: 'Corrigir atendimento' })
  await expect(sheet).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${ticketId}$`))
  await sheet.getByLabel('Resolução').fill('Segunda via enviada por e-mail.')
  await sheet.getByLabel('Motivo da correção').fill('Resolução incompleta.')
  await sheet.getByRole('button', { name: 'Salvar correção' }).click()
  await expect(page.getByText('Atendimento corrigido')).toBeVisible()
  await expect(sheet).toHaveCount(0)
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${ticketId}$`))
  await expect(details(page)).toContainText('Segunda via enviada por e-mail.')
  await expect(
    conversation(page)
      .getByRole('listitem', { name: 'Registro do chamado' })
      .filter({ hasText: `${agentName} corrigiu o atendimento` }),
  ).toBeVisible()
  await expectReadOnly(page)
  await clearSession(page)

  await signIn(page, otherAgent, userPassword)
  await page.goto(`/atendimentos/${ticketId}`)
  await expect(details(page)).toContainText('Contracheque')
  await expectReadOnly(page)
  await expect(page.getByRole('button', { name: 'Corrigir', exact: true })).toHaveCount(0)
  await clearSession(page)

  for (const [email, password] of [
    [supervisor, userPassword],
    [admin.email, admin.password],
  ]) {
    await signIn(page, email, password)
    await page.goto(`/atendimentos/${ticketId}`)
    await expect(page.getByRole('button', { name: 'Corrigir', exact: true })).toBeVisible()
    await expectReadOnly(page)
    await clearSession(page)
  }
})

test('a ficha do chamado cancelado é só leitura e nunca oferece Corrigir', async ({
  page,
  baseURL,
}) => {
  const { ticketId, agent, supervisor } = await seedCancelledTicket(baseURL!)
  const agentName = agentDisplayName(agent)

  for (const [email, password] of [
    [agent, userPassword],
    [supervisor, userPassword],
    [admin.email, admin.password],
  ]) {
    await signIn(page, email, password)
    await page.goto(`/atendimentos/${ticketId}`)
    await expect(
      conversation(page)
        .getByRole('listitem', { name: 'Registro do chamado' })
        .filter({ hasText: `${agentName} cancelou o chamado` }),
    ).toContainText('Motivo: Golpe do falso boleto.')
    await expect(page.getByRole('status', { name: 'Só leitura' })).toContainText('Cancelado em')
    await expect(details(page)).toContainText('Cancelado')
    await expect(details(page)).not.toContainText('Histórico de alterações')
    await expectReadOnly(page)
    await expect(page.getByRole('button', { name: 'Corrigir', exact: true })).toHaveCount(0)
    await clearSession(page)
  }
})

test('a ficha mostra a cadeia de transferências e o destino lê o chamado anterior', async ({
  page,
  baseURL,
}) => {
  const origin = await seedSector(baseURL!)
  const destination = await seedSector(baseURL!)
  const { id, phone } = unique()
  const contact = `Lúcia ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name: contact, phone, organization: 0, sector: origin.sector.id }],
  )
  const admins = await apiRequest.newContext({ baseURL })
  ok(
    await admins.post('/api/auth/login', {
      data: { email: admin.email, password: admin.password },
    }),
  )
  for (const sectorId of [origin.sector.id, destination.sector.id]) {
    ok(await admins.post(`/api/sectors/${sectorId}/connection`))
    ok(await admins.post(`/api/test/messaging/sectors/${sectorId}/pair`))
  }
  ok(
    await admins.post(`/api/test/messaging/sectors/${origin.sector.id}/receive`, {
      data: { externalMessageId: `E2E-${id}`, phone, contactName: contact, body: 'Folha de março' },
    }),
  )
  await admins.dispose()

  const originApi = await apiRequest.newContext({ baseURL })
  ok(
    await originApi.post('/api/auth/login', {
      data: { email: origin.agent, password: userPassword },
    }),
  )
  const [originTicket] = await json<{ id: number }[]>(
    await originApi.get(`/api/sectors/${origin.sector.id}/tickets`),
  )
  ok(await originApi.post(`/api/tickets/${originTicket.id}/assign`))
  const next = await json<{ id: number; protocol: string }>(
    await originApi.post(`/api/tickets/${originTicket.id}/sector-transfer`, {
      data: { sectorId: destination.sector.id },
    }),
  )
  await originApi.dispose()
  const originName = agentDisplayName(origin.agent)

  await signIn(page, origin.agent, userPassword)
  await page.goto(`/atendimentos/${originTicket.id}`)
  await expect(page.getByRole('status', { name: 'Só leitura' })).toContainText(
    `Transferido para ${destination.sector.name}`,
  )
  const chain = details(page).getByRole('region', { name: 'Cadeia de transferências' })
  await expect(chain).toContainText(origin.sector.name)
  await expect(chain).toContainText(destination.sector.name)
  await expect(chain).toContainText(next.protocol)
  await expect(chain.getByRole('region', { name: 'Chamado anterior' })).toHaveCount(0)
  await expectReadOnly(page)
  await clearSession(page)

  const destinationApi = await apiRequest.newContext({ baseURL })
  ok(
    await destinationApi.post('/api/auth/login', {
      data: { email: destination.agent, password: userPassword },
    }),
  )
  ok(await destinationApi.post(`/api/tickets/${next.id}/assign`))
  ok(await destinationApi.post(`/api/tickets/${next.id}/cancel`, { data: { reason: 'Teste.' } }))
  await destinationApi.dispose()

  await signIn(page, destination.agent, userPassword)
  await page.goto(`/atendimentos/${next.id}`)
  const previous = details(page).getByRole('region', { name: 'Chamado anterior' })
  await expect(previous).toContainText(origin.sector.name)
  await expect(previous).toContainText(`transferido por ${originName}`)
  await expectReadOnly(page)
  await previous.getByRole('link', { name: 'Ver chamado anterior' }).click()
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${originTicket.id}$`))
  await expect(conversation(page)).toContainText('Folha de março')
  await expectReadOnly(page)
  await expect(page.getByRole('button', { name: 'Corrigir', exact: true })).toHaveCount(0)
})

test('o mesclado só avisa a mesclagem com o link, sem conversa e sem Corrigir', async ({
  page,
  baseURL,
}) => {
  const m = await seedMergedTicket(baseURL!)
  await signIn(page, m.agent, userPassword)
  await page.goto(`/atendimentos/${m.merged.id}`)

  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  await expect(conversation).toContainText('Chamado mesclado')
  await expect(conversation).toContainText(
    'As mensagens deste chamado foram para o chamado original.',
  )
  const link = conversation.getByRole('link', { name: `Ver chamado ${m.original.protocol}` })
  await expect(link).toBeVisible()

  await expect(page.getByText('Preciso da segunda via do contracheque')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Corrigir', exact: true })).toHaveCount(0)
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toHaveCount(0)
  await expect(details(page)).toContainText('Mesclado')
  await expect(details(page)).toContainText('Mesclado em')
  await expect(details(page)).not.toContainText('Encerrado em')

  await link.click()
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${m.original.id}$`))
})

test('o atendimento avulso mesclado mostra o aviso da mesclagem, e não a ficha do avulso', async ({
  page,
  baseURL,
}) => {
  const m = await seedMergedTicket(baseURL!)
  await signIn(page, m.agent, userPassword)
  await page.route(`**/api/tickets/${m.merged.id}`, async (route) => {
    if (route.request().method() !== 'GET') return route.continue()
    const response = await route.fetch()
    const body = (await response.json()) as Record<string, unknown>
    await route.fulfill({ response, json: { ...body, channel: 'phone' } })
  })
  await page.goto(`/atendimentos/${m.merged.id}`)

  const card = page.getByRole('region', { name: 'Conversa', exact: true })
  await expect(card).toBeVisible({ timeout: 15_000 })
  await expect(card).toContainText('Atendimento avulso mesclado')
  await expect(card).toContainText('Os dados deste atendimento foram para o chamado original.')
  await expect(card.getByRole('link', { name: `Ver chamado ${m.original.protocol}` })).toBeVisible()
  await expect(card).toContainText('os dados do atendimento foram para o chamado original')

  await expect(page.getByRole('button', { name: 'Corrigir', exact: true })).toHaveCount(0)
})

test('o cabeçalho da ficha mostra o órgão do chamado e, sem órgão, só o nome', async ({
  page,
  baseURL,
}) => {
  const { ticketId, agent, sector } = await seedClosedTicket(baseURL!)
  const title = new RegExp(`^Rita \\d+ · Prefeitura \\d+ — ${defaultMunicipality}$`)
  await signIn(page, agent, userPassword)
  await page.goto(`/atendimentos/${ticketId}`)
  const heading = page.getByRole('heading', { name: title })
  await expect(heading).toBeVisible()
  const detail = (await (await page.request.get(`/api/tickets/${ticketId}`)).json()) as {
    protocol: string
  }
  const header = heading.locator('xpath=ancestor::header')
  await expect(header).not.toContainText('Atendimentos')
  await expect(header.getByRole('button', { name: 'Copiar telefone' })).toBeVisible()
  await expect(header).toContainText(sector.name)
  await expect(header).toContainText(detail.protocol)
  const subtitleBox = (await header.locator('p', { hasText: detail.protocol }).boundingBox())!
  const titleBox = (await heading.boundingBox())!
  expect(subtitleBox.y).toBeGreaterThanOrEqual(titleBox.y + titleBox.height - 1)

  await page.setViewportSize({ width: 390, height: 800 })
  await expect(page.getByRole('heading', { name: title })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  )
  await expect(page.getByRole('button', { name: 'Corrigir', exact: true })).toBeVisible()
  await page.setViewportSize({ width: 1280, height: 720 })

  const cancelled = await seedCancelledTicket(baseURL!)
  await clearSession(page)
  await signIn(page, cancelled.agent, userPassword)
  await page.goto(`/atendimentos/${cancelled.ticketId}`)
  await expect(page.getByRole('heading', { name: 'Golpe', exact: true })).toBeVisible()
})

test('a ficha do atendimento encerrado mantém a linha com o nome no balão enviado', async ({
  page,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const { id, phone } = unique()
  const [organization] = await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name: `Rita ${id}`, phone, organization: 0, sector: sector.id }],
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
    await admins.post(`/api/sectors/${sector.id}/modules`, { data: { name: 'Folha' } }),
  )
  ok(
    await admins.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
      data: {
        externalMessageId: `E2E-${id}`,
        phone,
        contactName: `Rita ${id}`,
        body: 'Contracheque',
      },
    }),
  )
  await admins.dispose()

  const agentApi = await apiRequest.newContext({ baseURL })
  ok(await agentApi.post('/api/auth/login', { data: { email: agent, password: userPassword } }))
  const [ticket] = await json<{ id: number }[]>(
    await agentApi.get(`/api/sectors/${sector.id}/tickets`),
  )
  ok(await agentApi.post(`/api/tickets/${ticket.id}/assign`))
  ok(
    await agentApi.post(`/api/tickets/${ticket.id}/messages`, {
      data: { clientRequestId: crypto.randomUUID(), body: 'Segunda via enviada.' },
    }),
  )
  ok(
    await agentApi.post(`/api/tickets/${ticket.id}/close`, {
      data: {
        subject: 'Contracheque',
        resolution: 'Enviada a segunda via.',
        moduleIds: [module.id],
        organizationId: organization.id,
      },
    }),
  )
  await agentApi.dispose()

  const agentName = agentDisplayName(agent)
  await signIn(page, agent, userPassword)
  await page.goto(`/atendimentos/${ticket.id}`)
  const sent = conversation(page)
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({ hasText: 'Segunda via enviada.' })
  await expect(sent.locator('strong')).toHaveText(`${agentName}:`)
})

async function seedFichaHistory(baseURL: string) {
  const { sector, agent } = await seedSector(baseURL)
  const destination = await seedSector(baseURL)
  const { id, phone } = unique()
  const contact = `Rita ${id}`
  const [organization] = await seedDirectory(
    baseURL,
    [{ name: `Prefeitura ${id}` }],
    [{ name: contact, phone, organization: 0, sector: sector.id }],
  )
  const admins = await apiRequest.newContext({ baseURL })
  ok(
    await admins.post('/api/auth/login', {
      data: { email: admin.email, password: admin.password },
    }),
  )
  for (const sectorId of [sector.id, destination.sector.id]) {
    ok(await admins.post(`/api/sectors/${sectorId}/connection`))
    ok(await admins.post(`/api/test/messaging/sectors/${sectorId}/pair`))
  }
  const module = await json<{ id: number }>(
    await admins.post(`/api/sectors/${sector.id}/modules`, { data: { name: 'Folha' } }),
  )
  const agentApi = await apiRequest.newContext({ baseURL })
  ok(await agentApi.post('/api/auth/login', { data: { email: agent, password: userPassword } }))
  const queued = async () => {
    const tickets = await json<
      { id: number; protocol: string; status: string; contact: { name: string } }[]
    >(await agentApi.get(`/api/sectors/${sector.id}/tickets`))
    return tickets.filter((ticket) => ticket.status === 'queued' && ticket.contact.name === contact)
  }
  let sent = 0
  const receive = async (body: string) =>
    ok(
      await admins.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
        data: { externalMessageId: `E2E-${id}-${sent++}`, phone, contactName: contact, body },
      }),
    )

  const resolved: { id: number; protocol: string }[] = []
  for (let i = 0; i < 6; i++) {
    await receive(`Mensagem resolvida ${i}`)
    const [ticket] = await queued()
    ok(await agentApi.post(`/api/tickets/${ticket.id}/assign`))
    ok(
      await agentApi.post(`/api/tickets/${ticket.id}/close`, {
        data: {
          subject: `Assunto resolvido ${i}`,
          resolution: `Resolução resolvida ${i}`,
          moduleIds: [module.id],
          organizationId: organization.id,
        },
      }),
    )
    resolved.push({ id: ticket.id, protocol: ticket.protocol })
  }

  await receive('Mensagem cancelada')
  const [cancelled] = await queued()
  ok(await agentApi.post(`/api/tickets/${cancelled.id}/assign`))
  ok(await agentApi.post(`/api/tickets/${cancelled.id}/cancel`, { data: { reason: 'Engano.' } }))

  await receive('Mensagem transferida')
  const [transferred] = await queued()
  ok(await agentApi.post(`/api/tickets/${transferred.id}/assign`))
  ok(
    await agentApi.post(`/api/tickets/${transferred.id}/sector-transfer`, {
      data: { sectorId: destination.sector.id },
    }),
  )

  await receive('Mensagem pendente')
  const [pending] = await queued()
  ok(await agentApi.post(`/api/tickets/${pending.id}/assign`))
  ok(
    await agentApi.post(`/api/tickets/${pending.id}/pending`, {
      data: { reason: 'Aguardando documento.' },
    }),
  )

  await agentApi.dispose()
  await admins.dispose()
  return {
    agent,
    agentName: agentDisplayName(agent),
    contact,
    current: resolved[0],
    resolved,
    cancelled: { id: cancelled.id, protocol: cancelled.protocol },
    transferred: { id: transferred.id, protocol: transferred.protocol },
    pending: { id: pending.id, protocol: pending.protocol },
    organizationName: `Prefeitura ${id}`,
  }
}

test('a ficha lista só encerrados resolvidos sem o chamado atual, com card novo e Visualizar, e o Ver os N chamados abre o histórico completo', async ({
  page,
  baseURL,
}) => {
  const seed = await seedFichaHistory(baseURL!)
  await signIn(page, seed.agent, userPassword)
  await page.goto(`/atendimentos/${seed.current.id}`)
  await details(page).getByRole('tab', { name: 'Histórico' }).click()

  const contactList = details(page).getByRole('list', { name: 'Chamados do contato' })
  const orgList = details(page).getByRole('list', { name: 'Chamados do órgão' })
  for (const list of [contactList, orgList]) {
    await expect(list.getByRole('listitem')).toHaveCount(5)
    await expect(list).not.toContainText(seed.current.protocol)
    await expect(list).not.toContainText(seed.cancelled.protocol)
    await expect(list).not.toContainText(seed.transferred.protocol)
    await expect(list).not.toContainText(seed.pending.protocol)
    await expect(list).toContainText(seed.resolved[1].protocol)
    await expect(list).toContainText(seed.resolved[5].protocol)
  }

  const card = contactList.getByRole('listitem').filter({ hasText: seed.resolved[1].protocol })
  await expect(card).toContainText('Encerrado')
  await expect(card).toContainText('Assunto resolvido 1')
  await expect(card).toContainText('Resolução resolvida 1')
  await expect(card).toContainText(seed.agentName)
  await expect(card).not.toContainText(seed.organizationName)
  await expect(card).not.toContainText('Este chamado')
  await expect(card.getByRole('link')).toHaveCount(0)
  const trigger = card.getByRole('button', {
    name: `Visualizar chamado ${seed.resolved[1].protocol}`,
  })
  await expect(trigger).toBeVisible()

  await page.getByRole('button', { name: 'Ver os 9 chamados' }).first().click()
  const history = page.getByRole('dialog', { name: 'Histórico' })
  await expect(history).toBeVisible()
  await expect(history.getByRole('row').filter({ hasText: seed.cancelled.protocol })).toBeVisible()
  await expect(
    history.getByRole('row').filter({ hasText: seed.transferred.protocol }),
  ).toBeVisible()
  await expect(history.getByRole('row').filter({ hasText: seed.pending.protocol })).toBeVisible()
  await expect(history.getByRole('row').filter({ hasText: seed.current.protocol })).toBeVisible()
  await history.getByRole('button', { name: 'Fechar' }).click()
  await expect(history).toHaveCount(0)

  const url = page.url()
  await trigger.click()
  const viewer = page.getByRole('dialog', { name: seed.contact })
  await expect(viewer).toBeVisible()
  await expect(page).toHaveURL(url)
  await expect(viewer).toContainText('Mensagem resolvida 1')
  await expect(viewer.getByRole('heading', { name: 'Detalhes do encerramento' })).toBeVisible()
  await expect(viewer).toContainText('Assunto resolvido 1')
  await expect(viewer).toContainText('Resolução resolvida 1')
  await expect(viewer.getByRole('button', { name: 'Corrigir', exact: true })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(viewer).toHaveCount(0)
  await expect(trigger).toBeFocused()

  const orgCard = orgList.getByRole('listitem').filter({ hasText: seed.resolved[2].protocol })
  const orgTrigger = orgCard.getByRole('button', {
    name: `Visualizar chamado ${seed.resolved[2].protocol}`,
  })
  await orgTrigger.click()
  await expect(page.getByRole('dialog', { name: seed.contact })).toBeVisible()
  await expect(page.getByRole('dialog', { name: seed.contact })).toContainText(
    'Mensagem resolvida 2',
  )
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: seed.contact })).toHaveCount(0)
  await expect(orgTrigger).toBeFocused()
})

test('a ficha sem histórico resolvido e no celular nos três tamanhos de texto não estoura a largura', async ({
  page,
  baseURL,
}) => {
  const cancelled = await seedCancelledTicket(baseURL!)
  await signIn(page, cancelled.agent, userPassword)
  await page.setViewportSize({ width: 390, height: 800 })
  for (const size of ['', 'large', 'larger']) {
    await page.addInitScript((value) => {
      if (value) localStorage.setItem('text-size', value)
    }, size)
    await page.goto(`/atendimentos/${cancelled.ticketId}`)
    await details(page).getByRole('tab', { name: 'Histórico' }).click()
    await expect(details(page)).toContainText('Nenhum chamado no histórico.')
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
  }
})

test('a ficha do atendimento mostra a classificação junto aos dados do encerramento, inclusive desativada', async ({
  page,
  baseURL,
}) => {
  const { ticketId, agent, sector, modules, organization } = await seedClosedTicket(baseURL!)
  const api = await adminApi(baseURL!)
  const { id } = unique()
  const classification = await json<{ id: number }>(
    await api.post('/api/classifications', {
      data: { sectorId: sector.id, name: `Erros ${id}`, legacyClassification: `Erros ${id}` },
    }),
  )
  const ticket = await json<{ startedAt: string; endedAt: string }>(
    await api.get(`/api/tickets/${ticketId}`),
  )

  await signIn(page, agent, userPassword)
  const corrected = await page.request.post(`/api/tickets/${ticketId}/correct`, {
    data: {
      subject: 'Contracheque',
      resolution: 'Enviada a segunda via.',
      moduleIds: modules.map((module) => module.id),
      organizationId: organization.id,
      classificationId: classification.id,
      startedAt: ticket.startedAt,
      endedAt: ticket.endedAt,
      reason: 'Classificação registrada.',
    },
  })
  expect(corrected.status()).toBe(200)
  ok(await api.put(`/api/classifications/${classification.id}/active`, { data: { active: false } }))
  await api.dispose()

  await page.goto(`/atendimentos/${ticketId}`)
  const details = page.getByRole('region', { name: 'Atendimento', exact: true })
  await expect(details).toContainText('Classificação')
  await expect(details).toContainText(`Erros ${id}`)
  await expect(details).toContainText('Enviada a segunda via.')
  const labels = await details.locator('dt').allTextContents()
  expect(
    labels.filter((label) => ['Módulos', 'Classificação', 'Assunto', 'Resolução'].includes(label)),
  ).toEqual(['Módulos', 'Classificação', 'Assunto', 'Resolução'])
})
