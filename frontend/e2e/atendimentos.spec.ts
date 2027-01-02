import { readFile } from 'node:fs/promises'
import {
  type APIRequestContext,
  expect,
  type Page,
  request as apiRequest,
  type Route,
} from '@playwright/test'
import {
  admin,
  createHold,
  adminApi,
  agentDisplayName,
  clearSession,
  forwardRoute,
  json,
  login,
  ok,
  patchJson,
  seedClosedTicket,
  seedDirectory,
  seedMergedTicket,
  seedSector,
  seedTransferredTicket,
  test,
  unique,
  unrouteAfterEach,
  userPassword,
} from './fixtures'

type Ticket = { id: number; protocol: string; contact: { name: string } }

unrouteAfterEach()

async function agentApi(baseURL: string, email: string) {
  const api = await apiRequest.newContext({ baseURL })
  ok(await api.post('/api/auth/login', { data: { email, password: userPassword } }))
  return api
}

async function receive(api: APIRequestContext, sectorId: number, phone: string, name: string) {
  ok(
    await api.post(`/api/test/messaging/sectors/${sectorId}/receive`, {
      data: { externalMessageId: `E2E-${unique().id}`, phone, contactName: name, body: 'Olá' },
    }),
  )
}

async function queued(api: APIRequestContext, sectorId: number, name: string) {
  const tickets = await json<Ticket[]>(await api.get(`/api/sectors/${sectorId}/tickets`))
  return tickets.find((ticket) => ticket.contact.name === name)!
}

const phoneOf = (id: string, offset: number) =>
  `5511${String(Number(id) + offset).padStart(9, '0')}`

async function seedHistory(baseURL: string) {
  const origin = await seedSector(baseURL)
  const destination = await seedSector(baseURL)
  const { id } = unique()

  const admins = await adminApi(baseURL)
  for (const sectorId of [origin.sector.id, destination.sector.id]) {
    ok(await admins.post(`/api/sectors/${sectorId}/connection`))
    ok(await admins.post(`/api/test/messaging/sectors/${sectorId}/pair`))
  }
  const modules: { id: number; name: string }[] = []
  for (const name of ['Folha', 'Patrimônio']) {
    modules.push(
      await json(await admins.post(`/api/sectors/${origin.sector.id}/modules`, { data: { name } })),
    )
  }
  const otherAgent = `bruno.${id}@e2e.test`
  ok(
    await admins.post('/api/users', {
      data: {
        name: `Bruno Atendente ${id}`,
        email: otherAgent,
        role: 'agent',
        sectorId: origin.sector.id,
        password: userPassword,
      },
    }),
  )
  await admins.dispose()

  const people = [
    { name: `Rita Souza ${id}`, phone: phoneOf(id, 0), org: 0 },
    { name: `Paulo Dias ${id}`, phone: phoneOf(id, 1), org: 1 },
    { name: `Lúcia Alves ${id}`, phone: phoneOf(id, 2), org: 0 },
    { name: `Marcos Lima ${id}`, phone: phoneOf(id, 3), org: 1 },
  ]
  const openPerson = { name: `Aberto Pereira ${id}`, phone: phoneOf(id, 4), org: 0 }
  const organizations = await seedDirectory(
    baseURL,
    [{ name: `Prefeitura de Itu ${id}` }, { name: `Prefeitura de Salto ${id}` }],
    [...people, openPerson].map((person) => ({
      name: person.name,
      phone: person.phone,
      organization: person.org,
      sector: origin.sector.id,
    })),
  )

  const system = await apiRequest.newContext({ baseURL })
  for (const person of [...people, openPerson]) {
    await receive(system, origin.sector.id, person.phone, person.name)
  }
  await system.dispose()

  const first = await agentApi(baseURL, origin.agent)
  const second = await agentApi(baseURL, otherAgent)
  const closing = (index: number, subject: string, moduleIds: number[]) => ({
    subject,
    resolution: 'Resolvido.',
    moduleIds,
    organizationId: organizations[people[index].org].id,
  })
  const tickets: Ticket[] = []
  const step = async (
    api: APIRequestContext,
    index: number,
    act: (ticket: Ticket) => Promise<unknown>,
  ) => {
    const ticket = await queued(api, origin.sector.id, people[index].name)
    ok(await api.post(`/api/tickets/${ticket.id}/assign`))
    await act(ticket)
    tickets[index] = ticket
  }
  await step(first, 0, async (ticket) =>
    ok(
      await first.post(`/api/tickets/${ticket.id}/close`, {
        data: closing(0, 'Contracheque', [modules[0].id]),
      }),
    ),
  )
  await step(second, 1, async (ticket) =>
    ok(
      await second.post(`/api/tickets/${ticket.id}/close`, {
        data: closing(1, 'Férias do servidor', [modules[0].id, modules[1].id]),
      }),
    ),
  )
  await step(first, 2, async (ticket) =>
    ok(await first.post(`/api/tickets/${ticket.id}/cancel`, { data: { reason: 'Engano.' } })),
  )
  await step(first, 3, async (ticket) =>
    ok(
      await first.post(`/api/tickets/${ticket.id}/sector-transfer`, {
        data: { sectorId: destination.sector.id },
      }),
    ),
  )
  return {
    origin,
    destination,
    id,
    people,
    openPerson,
    tickets,
    modules,
    organizations,
    otherAgent,
    firstApi: first,
    secondApi: second,
    firstName: origin.agent.replace(/^agent\.(\d+)@.*$/, 'agent $1'),
    secondName: `Bruno Atendente ${id}`,
  }
}

async function openList(page: Page, email: string, password: string) {
  await login(page, email, password)
  await expect(page).not.toHaveURL(/\/login$/)
  await page.goto('/atendimentos')
  await expect(page.getByRole('heading', { name: 'Atendimentos' })).toBeVisible()
}

const closedTable = (page: Page) => page.getByRole('table', { name: 'Atendimentos' })
const bodyRows = (page: Page) => closedTable(page).locator('tbody').getByRole('row')

async function contactIdOf(baseURL: string, name: string) {
  const api = await adminApi(baseURL)
  const response = await api.get(`/api/contacts?q=${encodeURIComponent(name)}`)
  expect(response.ok()).toBeTruthy()
  const listed = (await response.json()) as { items: { id: number; name: string }[] }
  await api.dispose()
  const contact = listed.items.find((item) => item.name === name)
  expect(contact, `contato ${name}`).toBeDefined()
  return contact!.id
}

async function seedPhoneRecord(baseURL: string) {
  const origin = await seedSector(baseURL)
  const { id } = unique()
  const admins = await adminApi(baseURL)
  ok(await admins.post(`/api/sectors/${origin.sector.id}/connection`))
  ok(await admins.post(`/api/test/messaging/sectors/${origin.sector.id}/pair`))
  const module = await json<{ id: number }>(
    await admins.post(`/api/sectors/${origin.sector.id}/modules`, { data: { name: 'Folha' } }),
  )
  await admins.dispose()

  const contact = `Rita ${id}`
  const [organization] = await seedDirectory(
    baseURL,
    [{ name: `Prefeitura de Itu ${id}` }],
    [{ name: contact, phone: phoneOf(id, 0), organization: 0, sector: origin.sector.id }],
  )
  const system = await apiRequest.newContext({ baseURL })
  await receive(system, origin.sector.id, phoneOf(id, 0), contact)
  await system.dispose()

  const api = await agentApi(baseURL, origin.agent)
  const whatsapp = await queued(api, origin.sector.id, contact)
  ok(await api.post(`/api/tickets/${whatsapp.id}/assign`))
  ok(
    await api.post(`/api/tickets/${whatsapp.id}/close`, {
      data: {
        subject: 'Contracheque',
        resolution: 'Enviada a segunda via.',
        moduleIds: [module.id],
        organizationId: organization.id,
      },
    }),
  )
  const ended = new Date(Date.now() - 60_000)
  const started = new Date(ended.getTime() - 30 * 60_000)
  const registered = await json<{ id: number; protocol: string }>(
    await api.post(`/api/sectors/${origin.sector.id}/phone-tickets`, {
      data: {
        contactId: await contactIdOf(baseURL, contact),
        organizationId: organization.id,
        moduleIds: [module.id],
        subject: 'Contracheque',
        resolution: 'Orientado por telefone.',
        startedAt: started.toISOString(),
        endedAt: ended.toISOString(),
        clientRequestId: crypto.randomUUID(),
      },
    }),
  )
  await api.dispose()
  return { origin, id, contact, module, organization, whatsapp, phone: registered }
}

async function seedSearchMatch(
  baseURL: string,
  bodies = ['A taxa do boleto do Souza está isenta', 'Olá, preciso de ajuda'],
) {
  const { sector, agent } = await seedSector(baseURL)
  const { id, phone } = unique()
  const contactName = `Maria Souza ${id}`
  const [organization] = await seedDirectory(
    baseURL,
    [{ name: `Prefeitura de Itu ${id}` }],
    [{ name: contactName, phone, organization: 0, sector: sector.id }],
  )
  const admins = await adminApi(baseURL)
  ok(await admins.post(`/api/sectors/${sector.id}/connection`))
  ok(await admins.post(`/api/test/messaging/sectors/${sector.id}/pair`))
  const module = await json<{ id: number }>(
    await admins.post(`/api/sectors/${sector.id}/modules`, { data: { name: 'Folha' } }),
  )
  await admins.dispose()

  const system = await apiRequest.newContext({ baseURL })
  const api = await agentApi(baseURL, agent)
  const closed: Ticket[] = []
  for (const [index, body] of bodies.entries()) {
    ok(
      await system.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
        data: { externalMessageId: `E2E-${id}-${index}`, phone, contactName, body },
      }),
    )
    const ticket = await queued(api, sector.id, contactName)
    ok(await api.post(`/api/tickets/${ticket.id}/assign`))
    ok(
      await api.post(`/api/tickets/${ticket.id}/close`, {
        data: {
          subject: index === 0 ? 'Isenção da taxa' : 'Atendimento geral',
          resolution: 'Orientado.',
          moduleIds: [module.id],
          organizationId: organization.id,
        },
      }),
    )
    closed.push(ticket)
  }
  await system.dispose()
  await api.dispose()
  return { sector, agent, contactName, closed }
}

async function seedClassifiedHistory(baseURL: string) {
  const h = await seedHistory(baseURL)
  const api = await adminApi(baseURL)
  const create = async (name: string) =>
    json<{ id: number }>(
      await api.post('/api/classifications', {
        data: { sectorId: h.origin.sector.id, name, legacyClassification: name },
      }),
    )
  const erros = await create(`Erros ${h.id}`)
  const abertura = await create(`Abertura ${h.id}`)
  const duvidas = await create(`Dúvidas ${h.id}`)

  const classify = async (
    client: APIRequestContext,
    ticketId: number,
    subject: string,
    moduleIds: number[],
    organizationId: number,
    classificationId: number,
  ) => {
    const detail = await json<{ startedAt: string; endedAt: string }>(
      await client.get(`/api/tickets/${ticketId}`),
    )
    ok(
      await client.post(`/api/tickets/${ticketId}/correct`, {
        data: {
          subject,
          resolution: 'Resolvido.',
          moduleIds,
          organizationId,
          classificationId,
          startedAt: detail.startedAt,
          endedAt: detail.endedAt,
          reason: 'Classificação registrada.',
        },
      }),
    )
  }
  await classify(
    h.firstApi,
    h.tickets[0].id,
    'Contracheque',
    [h.modules[0].id],
    h.organizations[h.people[0].org].id,
    erros.id,
  )
  await classify(
    h.secondApi,
    h.tickets[1].id,
    'Férias do servidor',
    h.modules.map((module) => module.id),
    h.organizations[h.people[1].org].id,
    abertura.id,
  )
  ok(await api.put(`/api/classifications/${erros.id}/active`, { data: { active: false } }))
  await api.dispose()
  return {
    ...h,
    names: { erros: `Erros ${h.id}`, abertura: `Abertura ${h.id}`, duvidas: `Dúvidas ${h.id}` },
    ids: { erros: erros.id, abertura: abertura.id, duvidas: duvidas.id },
  }
}

async function seedTicketsForPagination(baseURL: string) {
  const origin = await seedSector(baseURL)
  const { id } = unique()
  const admins = await adminApi(baseURL)
  ok(await admins.post(`/api/sectors/${origin.sector.id}/connection`))
  ok(await admins.post(`/api/test/messaging/sectors/${origin.sector.id}/pair`))
  const sectorModule = await json<{ id: number }>(
    await admins.post(`/api/sectors/${origin.sector.id}/modules`, { data: { name: 'Folha' } }),
  )
  await admins.dispose()
  const people = Array.from({ length: 21 }, (_, index) => ({
    name: `Contato ${String(index + 1).padStart(2, '0')} ${id}`,
    phone: phoneOf(id, index),
    organization: 0,
    sector: origin.sector.id,
  }))
  const [organization] = await seedDirectory(
    baseURL,
    [{ name: `Prefeitura de Paginação ${id}` }],
    people,
  )
  const system = await apiRequest.newContext({ baseURL })
  for (const person of people) {
    await receive(system, origin.sector.id, person.phone, person.name)
  }
  await system.dispose()
  const api = await agentApi(baseURL, origin.agent)
  for (const person of people) {
    const ticket = await queued(api, origin.sector.id, person.name)
    ok(await api.post(`/api/tickets/${ticket.id}/assign`))
    ok(
      await api.post(`/api/tickets/${ticket.id}/close`, {
        data: {
          subject: 'Assunto',
          resolution: 'Resolvido.',
          moduleIds: [sectorModule.id],
          organizationId: organization.id,
        },
      }),
    )
  }
  await api.dispose()
  return { origin, people }
}

test('o atendimento avulso aparece com a marca Avulso na linha', async ({ page, baseURL }) => {
  const h = await seedPhoneRecord(baseURL!)
  await openList(page, h.origin.agent, userPassword)
  await expect(bodyRows(page)).toHaveCount(2)

  const phoneRow = bodyRows(page).filter({ hasText: h.phone.protocol })
  await expect(phoneRow.getByText('Avulso', { exact: true })).toBeVisible()
  const whatsappRow = bodyRows(page).filter({ hasText: h.whatsapp.protocol })
  await expect(whatsappRow.getByText('Avulso', { exact: true })).toHaveCount(0)

  await expect(page.getByLabel('Canal')).toHaveCount(0)
})

test('o filtro Status no legado recorta a lista e fica no endereço', async ({ page, baseURL }) => {
  const h = await seedClosedTicket(baseURL!)
  await openList(page, h.agent, userPassword)
  await expect(bodyRows(page)).toHaveCount(1)

  const menu = () =>
    closedTable(page).getByRole('button', { name: 'Status no legado', exact: true })
  const apply = () => page.getByRole('button', { name: 'Aplicar', exact: true }).click()

  await menu().click()
  await page.getByRole('checkbox', { name: 'Erro' }).click()
  await page.getByRole('checkbox', { name: 'Não enviado' }).click()
  await expect(page).not.toHaveURL(/status-legado/)
  await apply()
  await expect(page).toHaveURL(/status-legado=notSent%2Cfailed/)
  await expect(page.getByText('Status no legado: Não enviado, Erro')).toBeVisible()
  await expect(bodyRows(page)).toHaveCount(1)

  await page.reload()
  await expect(page).toHaveURL(/status-legado=notSent%2Cfailed/)
  await expect(bodyRows(page)).toHaveCount(1)

  await menu().click()
  await expect(page.getByRole('checkbox', { name: 'Erro' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Não enviado' })).toBeChecked()
  await page.getByRole('checkbox', { name: 'Erro' }).click()
  await apply()
  await expect(page).toHaveURL(/status-legado=notSent$/)
  await expect(bodyRows(page)).toHaveCount(1)

  await menu().click()
  await page.getByRole('checkbox', { name: 'Não enviado' }).click()
  await page.getByRole('checkbox', { name: 'Erro' }).click()
  await apply()
  await expect(page).toHaveURL(/status-legado=failed/)
  await expect(bodyRows(page)).toHaveCount(1)
  await expect(page.getByText('Nenhum chamado encontrado.')).toBeVisible()
  await expect(menu()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remover filtro Status no legado' })).toBeVisible()

  await page.getByRole('button', { name: 'Remover filtro Status no legado' }).click()
  await expect(page).not.toHaveURL(/status-legado/)
  await expect(bodyRows(page)).toHaveCount(1)
})

test('a ficha do atendimento avulso não tem conversa, e a correção salva com motivo', async ({
  page,
  baseURL,
}) => {
  const h = await seedPhoneRecord(baseURL!)
  await openList(page, h.origin.agent, userPassword)
  await bodyRows(page).filter({ hasText: h.phone.protocol }).getByRole('link').click()
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${h.phone.id}$`))

  const panel = page.getByRole('region', { name: 'Atendimento avulso' })
  await expect(panel).toBeVisible()
  await expect(panel).toContainText('Atendimento avulso, sem conversa')
  await expect(panel).toContainText(/Atendimento das \d{2}:\d{2} às \d{2}:\d{2} · 30 min/)
  await expect(panel).toContainText(
    `Registrado por ${h.origin.agent.replace(/^(\w+)\.(\d+)@.*$/, '$1 $2')}`,
  )
  await expect(page.getByRole('region', { name: 'Conversa' })).toHaveCount(0)
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toHaveCount(0)
  await expect(page.getByRole('status', { name: 'Só leitura' })).toHaveCount(0)

  const details = page.getByRole('region', { name: 'Atendimento', exact: true })
  await expect(details).toContainText(h.contact)
  await expect(details).toContainText('Canal')
  await expect(details.getByText('Avulso', { exact: true })).toBeVisible()
  await expect(details).toContainText('Encerrado')
  await expect(details).toContainText(`Prefeitura de Itu ${h.id}`)
  await expect(details).toContainText('Contracheque')
  await expect(details).toContainText('Orientado por telefone.')

  await page.getByRole('button', { name: 'Corrigir' }).click()
  const sheet = page.getByRole('dialog', { name: 'Corrigir atendimento' })
  await sheet.getByLabel('Assunto').fill('Segunda via do contracheque')
  await sheet.getByRole('button', { name: 'Salvar correção' }).click()
  await expect(sheet).toContainText('Informe o motivo da correção.')
  await sheet.getByLabel('Motivo da correção').fill('Assunto registrado errado.')
  await sheet.getByRole('button', { name: 'Salvar correção' }).click()
  await sheet.getByRole('button', { name: 'Não adicionar' }).click()
  await expect(page.getByText('Atendimento corrigido')).toBeVisible()
  await expect(sheet).toHaveCount(0)

  await page.getByRole('tab', { name: 'Histórico' }).click()
  const contactHistory = page.getByRole('list', { name: 'Chamados do contato' })
  await expect(contactHistory).toContainText(h.whatsapp.protocol)
  await expect(contactHistory).not.toContainText(h.phone.protocol)
  await expect(contactHistory.getByText('Avulso', { exact: true })).toHaveCount(0)
  const organizationHistory = page.getByRole('list', { name: 'Chamados do órgão' })
  await expect(organizationHistory).toContainText(h.whatsapp.protocol)
  await expect(organizationHistory).not.toContainText(h.phone.protocol)
  await expect(organizationHistory.getByText('Avulso', { exact: true })).toHaveCount(0)
})

test('abre com todos os chamados encerrados, do mais recente ao mais antigo, sem situação aberta nem Novo chamado', async ({
  page,
  baseURL,
}) => {
  const h = await seedHistory(baseURL!)
  await openList(page, h.origin.agent, userPassword)
  await expect(page).toHaveURL(/\/atendimentos$/)
  await expect(page.getByRole('heading', { name: 'Atendimentos' })).toBeVisible()

  const names = h.people.map((person) => person.name)
  await expect(bodyRows(page)).toHaveCount(4)
  await expect(bodyRows(page).nth(0)).toContainText(names[3])
  await expect(bodyRows(page).nth(1)).toContainText(names[2])
  await expect(bodyRows(page).nth(2)).toContainText(names[1])
  await expect(bodyRows(page).nth(3)).toContainText(names[0])
  await expect(closedTable(page).getByText(h.openPerson.name)).toHaveCount(0)
  await expect(page.getByRole('navigation', { name: 'Paginação' })).toBeVisible()

  const rita = bodyRows(page).nth(3)
  await expect(rita).toContainText(h.tickets[0].protocol)
  await expect(rita).toContainText(/Hoje \d{2}:\d{2}/)
  await expect(rita).toContainText(names[0])
  await expect(rita).toContainText(`Prefeitura de Itu ${h.id}`)
  await expect(rita).toContainText(h.firstName)
  await expect(rita).toContainText('Contracheque')
  await expect(rita).toContainText('Folha')
  await expect(rita).toContainText('Encerrado')
  await expect(bodyRows(page).nth(2)).toContainText(h.secondName)
  await expect(bodyRows(page).nth(2)).toContainText('Patrimônio')
  await expect(bodyRows(page).nth(1)).toContainText('Cancelado')
  await expect(bodyRows(page).nth(0)).toContainText('Transferido')
  await expect(bodyRows(page).nth(0)).toContainText(`para ${h.destination.sector.name}`)
  const header = closedTable(page).locator('thead')
  await expect(header.getByRole('columnheader', { name: 'Setor' })).toHaveCount(0)
  for (const name of [
    'Protocolo',
    'Data',
    'Contato',
    'Órgão',
    'Responsável',
    'Assunto',
    'Módulos',
    'Situação',
  ]) {
    await expect(header.getByRole('button', { name, exact: true })).toBeVisible()
  }
  await expect(header.getByRole('columnheader', { name: 'Módulos' })).toBeVisible()

  await expect(page.getByRole('combobox', { name: 'Situação' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Novo chamado|Nova conversa/ })).toHaveCount(0)
  for (const title of [
    'Fila do setor',
    'Em atendimento',
    'Realizados hoje',
    'Chamados por atendente',
  ]) {
    await expect(page.getByRole('region', { name: title })).toHaveCount(0)
  }
  await expect(page.getByRole('combobox', { name: 'Por página' })).toContainText('10')

  await page.goto(`/atendimentos?setor=${h.destination.sector.id}`)
  await expect(bodyRows(page)).toHaveCount(4)
  await expect(page.getByRole('combobox', { name: 'Setor' })).toHaveCount(0)
  await h.firstApi.dispose()
  await h.secondApi.dispose()
})

test('atendente de outro setor não vê o histórico deste', async ({ page, baseURL }) => {
  const h = await seedHistory(baseURL!)
  await openList(page, h.destination.agent, userPassword)
  await expect(page.getByText('Nenhum chamado encontrado.')).toBeVisible()
  await expect(bodyRows(page)).toHaveCount(1)
  await expect(page.getByRole('columnheader', { name: 'Protocolo' })).toBeVisible()
  const response = await page.request.get(`/api/closed-tickets?sectorId=${h.origin.sector.id}`)
  expect(response.status()).toBe(403)
  await h.firstApi.dispose()
  await h.secondApi.dispose()
})

test('busca e filtros no servidor, sem diferenciar acentos e maiúsculas, guardados no endereço', async ({
  page,
  baseURL,
}) => {
  const h = await seedHistory(baseURL!)
  await openList(page, h.origin.supervisor, userPassword)
  const [rita, paulo, lucia] = h.people
  const search = page.getByRole('searchbox', { name: 'Buscar chamados' })
  const column = (name: string) => closedTable(page).getByRole('button', { name, exact: true })
  const apply = () => page.getByRole('button', { name: 'Aplicar', exact: true }).click()

  await search.fill(h.tickets[1].protocol)
  await expect(bodyRows(page)).toHaveCount(1)
  await expect(bodyRows(page).first()).toContainText(paulo.name)
  await search.fill(`lucia alves ${h.id}`)
  await expect(bodyRows(page)).toHaveCount(1)
  await expect(bodyRows(page).first()).toContainText(lucia.name)
  await search.fill(`(11) ${rita.phone.slice(4, 9)}-${rita.phone.slice(9)}`)
  await expect(bodyRows(page)).toHaveCount(1)
  await expect(bodyRows(page).first()).toContainText(rita.name)
  await search.fill(`PREFEITURA DE SALTO ${h.id}`)
  await expect(bodyRows(page)).toHaveCount(2)
  await expect(page).toHaveURL(/busca=PREFEITURA/)
  await search.fill('')
  await expect(bodyRows(page)).toHaveCount(4)
  await expect(page).not.toHaveURL(/busca/)

  await column('Protocolo').click()
  await page.getByLabel('Contém', { exact: true }).fill(h.tickets[1].protocol.slice(-4))
  await apply()
  await expect(page).toHaveURL(/protocolo=/)
  await expect(bodyRows(page)).toHaveCount(1)
  await expect(bodyRows(page).first()).toContainText(paulo.name)
  await expect(page.getByText(`Protocolo: ${h.tickets[1].protocol.slice(-4)}`)).toBeVisible()
  await page.getByRole('button', { name: 'Remover filtro Protocolo' }).click()
  await expect(bodyRows(page)).toHaveCount(4)

  await column('Contato').click()
  await page.getByLabel('Contém', { exact: true }).fill('lucia')
  await apply()
  await expect(page).toHaveURL(/contato=lucia/)
  await expect(bodyRows(page)).toHaveCount(1)
  await expect(bodyRows(page).first()).toContainText(lucia.name)
  await page.getByRole('button', { name: 'Remover filtro Contato' }).click()
  await expect(bodyRows(page)).toHaveCount(4)

  await column('Responsável').click()
  await page.getByRole('checkbox', { name: h.secondName }).click()
  await expect(page).not.toHaveURL(/responsavel/)
  await expect(bodyRows(page)).toHaveCount(4)
  await apply()
  await expect(page).toHaveURL(/responsavel=\d+/)
  await expect(bodyRows(page)).toHaveCount(1)
  await expect(bodyRows(page).first()).toContainText(paulo.name)
  await expect(page.getByText(`Responsável: ${h.secondName}`)).toBeVisible()
  await page.getByRole('button', { name: 'Remover filtro Responsável' }).click()
  await expect(page).not.toHaveURL(/responsavel/)
  await expect(bodyRows(page)).toHaveCount(4)

  await column('Módulos').click()
  await page.getByRole('searchbox', { name: 'Buscar valor de Módulos' }).fill('FOL')
  await expect(page.getByRole('checkbox', { name: 'Folha' })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'Patrimônio' })).toHaveCount(0)
  await page.getByRole('checkbox', { name: 'Folha' }).click()
  await expect(bodyRows(page)).toHaveCount(4)
  await apply()
  await expect(page).toHaveURL(/modulo=Folha/)
  await expect(bodyRows(page)).toHaveCount(2)
  await expect(page.getByText('Módulos: Folha')).toBeVisible()

  await column('Módulos').click()
  await page.getByRole('searchbox', { name: 'Buscar valor de Módulos' }).fill('')
  await page.getByRole('checkbox', { name: 'Folha' }).click()
  await page.getByRole('searchbox', { name: 'Buscar valor de Módulos' }).fill('patrimonio')
  await expect(page.getByRole('checkbox', { name: 'Folha' })).toHaveCount(0)
  await page.getByRole('checkbox', { name: 'Patrimônio' }).click()
  await apply()
  await expect(page).toHaveURL(/modulo=Patrim/)
  await expect(bodyRows(page)).toHaveCount(1)
  await expect(bodyRows(page).first()).toContainText(paulo.name)

  await column('Módulos').click()
  await page.getByRole('button', { name: 'Limpar', exact: true }).click()
  await expect(page).not.toHaveURL(/modulo/)
  await expect(bodyRows(page)).toHaveCount(4)

  await column('Assunto').click()
  await page.getByRole('searchbox', { name: 'Buscar valor de Assunto' }).fill('FERIAS')
  await expect(page.getByRole('checkbox', { name: 'Férias do servidor' })).toBeVisible()
  await page.getByRole('checkbox', { name: 'Férias do servidor' }).click()
  await apply()
  await expect(page).toHaveURL(/assunto=F%C3%A9rias/)
  await expect(bodyRows(page)).toHaveCount(1)
  await expect(bodyRows(page).first()).toContainText(paulo.name)
  await expect(page.getByText('Assunto: Férias do servidor')).toBeVisible()
  await page.getByRole('button', { name: 'Remover filtro Assunto' }).click()
  await expect(bodyRows(page)).toHaveCount(4)

  await column('Data').click()
  await page.getByRole('radio', { name: 'Hoje', exact: true }).click()
  await expect(page).not.toHaveURL(/periodo/)
  await apply()
  await expect(page).toHaveURL(/periodo=hoje/)
  await expect(bodyRows(page)).toHaveCount(4)
  await expect(page.getByText('Data: Hoje')).toBeVisible()

  for (const [label, url] of [
    ['7 dias', '7d'],
    ['30 dias', '30d'],
  ] as const) {
    await column('Data').click()
    await page.getByRole('radio', { name: label }).click()
    await apply()
    await expect(page).toHaveURL(new RegExp(`periodo=${url}`))
    await expect(bodyRows(page)).toHaveCount(4)
  }

  await column('Data').click()
  await page.getByRole('radio', { name: 'Datas', exact: true }).click()
  await page.getByLabel('De', { exact: true }).fill('2020-01-01')
  await page.getByLabel('Até', { exact: true }).fill('2020-01-31')
  await apply()
  await expect(page.getByText('Nenhum chamado encontrado.')).toBeVisible()
  await expect(page).toHaveURL(/periodo=datas/)
  await expect(page).toHaveURL(/de=2020-01-01/)
  await expect(page).toHaveURL(/ate=2020-01-31/)
  await expect(page.getByText('Data: 01/01/2020 a 31/01/2020')).toBeVisible()
  await page.getByRole('button', { name: 'Remover filtro Data' }).click()
  await expect(bodyRows(page)).toHaveCount(4)

  await column('Data').click()
  await page.getByRole('radio', { name: 'Datas', exact: true }).click()
  await page.getByLabel('De', { exact: true }).fill('2020-02-01')
  await page.getByLabel('Até', { exact: true }).fill('2020-01-31')
  await apply()
  await expect(page.getByText('Período invertido')).toBeVisible()
  await page.getByRole('button', { name: 'Remover filtro Data' }).click()
  await expect(page.getByText('Período invertido')).toHaveCount(0)
  await expect(bodyRows(page)).toHaveCount(4)

  await column('Data').click()
  await page.getByRole('radio', { name: 'Datas', exact: true }).click()
  await page.getByLabel('De', { exact: true }).fill('2020-01-01')
  await apply()
  await expect(bodyRows(page)).toHaveCount(4)

  await column('Data').click()
  await page.getByRole('radio', { name: '7 dias', exact: true }).click()
  await apply()
  await column('Módulos').click()
  await page.getByRole('searchbox', { name: 'Buscar valor de Módulos' }).fill('Folha')
  await page.getByRole('checkbox', { name: 'Folha' }).click()
  await apply()
  await column('Responsável').click()
  await page.getByRole('checkbox', { name: h.firstName }).click()
  await apply()
  await search.fill(`prefeitura de itu ${h.id}`)
  await expect(bodyRows(page)).toHaveCount(1)
  await expect(bodyRows(page).first()).toContainText(rita.name)
  await page.reload()
  await expect(bodyRows(page)).toHaveCount(1)
  await expect(bodyRows(page).first()).toContainText(rita.name)
  await expect(search).toHaveValue(`prefeitura de itu ${h.id}`)
  await expect(page.getByText('Módulos: Folha')).toBeVisible()
  await expect(page.getByText(`Responsável: ${h.firstName}`)).toBeVisible()
  await expect(page.getByText('Data: Últimos 7 dias')).toBeVisible()

  await column('Módulos').click()
  await expect(page.getByRole('checkbox', { name: 'Folha' })).toBeChecked()
  await page.keyboard.press('Escape')
  await column('Data').click()
  await expect(page.getByRole('radio', { name: '7 dias', exact: true })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await page.keyboard.press('Escape')
  await h.firstApi.dispose()
  await h.secondApi.dispose()
})

test('busca pelo texto mostra o achado na linha da tabela e no cartão do celular', async ({
  page,
  baseURL,
}) => {
  const h = await seedSearchMatch(baseURL!)
  await openList(page, h.agent, userPassword)
  const search = page.getByRole('searchbox', { name: 'Buscar chamados' })
  await expect(search).toHaveAttribute(
    'placeholder',
    'Protocolo, contato, telefone, órgão ou texto',
  )
  const [withText, onlyName] = h.closed

  await search.fill('boleto')
  const table = closedTable(page)
  await expect(table).toContainText(withText.protocol)
  await expect(table).not.toContainText(onlyName.protocol)
  await expect(table).toContainText('Mensagem: “A taxa do boleto do Souza está isenta”')
  await expect(table.locator('mark')).toHaveText('boleto')
  await expect(table.getByRole('link')).toHaveCount(1)
  await expect(page).toHaveURL(/busca=boleto/)

  const rows = table.locator('tbody').getByRole('row')
  await expect(rows).toHaveCount(2)
  const backgrounds = () =>
    rows.evaluateAll((elements) =>
      elements.map((element) => getComputedStyle(element).backgroundColor),
    )
  const transparent = 'rgba(0, 0, 0, 0)'
  expect(await backgrounds()).toEqual([transparent, transparent])
  await rows.nth(1).hover()
  await expect
    .poll(async () => (await backgrounds()).every((color) => color !== transparent))
    .toBe(true)
  expect(new Set(await backgrounds()).size).toBe(1)
  await rows.nth(0).hover()
  await expect
    .poll(async () => {
      const [row, match] = await backgrounds()
      return row !== transparent && row === match
    })
    .toBe(true)

  await search.fill('souza')
  await expect(table).toContainText(withText.protocol)
  await expect(table).toContainText(onlyName.protocol)
  await expect(table.locator('mark')).toHaveText('Souza')

  await search.fill('so')
  await expect(table.locator('mark')).toHaveCount(0)
  await expect(table).not.toContainText('Mensagem:')

  await search.fill('boleto')
  await table.getByRole('link', { name: withText.protocol }).click()
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${withText.id}$`))
  await page.goBack()
  await expect(page).toHaveURL(/busca=boleto/)
  await expect(search).toHaveValue('boleto')
  await expect(closedTable(page).locator('mark')).toHaveText('boleto')

  await closedTable(page).getByText('Mensagem:').click({ force: true })
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${withText.id}$`))
  await page.goBack()
  await expect(page).toHaveURL(/busca=boleto/)

  await page.setViewportSize({ width: 390, height: 844 })
  const cards = page.getByRole('list', { name: 'Atendimentos' })
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(cards.getByRole('listitem')).toHaveCount(1)
  await expect(cards).toContainText('Mensagem: “A taxa do boleto do Souza está isenta”')
  await expect(cards.locator('mark')).toHaveText('boleto')
})

test('o destaque do mouse fica no atendimento apontado, sem pintar os de baixo', async ({
  page,
  baseURL,
}) => {
  const h = await seedSearchMatch(baseURL!, [
    'A taxa do boleto está isenta',
    'O boleto de ontem já foi pago',
  ])
  await openList(page, h.agent, userPassword)
  await page.getByRole('searchbox', { name: 'Buscar chamados' }).fill('boleto')
  const table = closedTable(page)
  await expect(table.locator('mark')).toHaveCount(2)
  const rows = table.locator('tbody').getByRole('row')
  await expect(rows).toHaveCount(4)
  const backgrounds = () =>
    rows.evaluateAll((elements) =>
      elements.map((element) => getComputedStyle(element).backgroundColor),
    )
  const transparent = 'rgba(0, 0, 0, 0)'
  const onlyPairPainted = async (first: number) => {
    const colors = await backgrounds()
    const pair = colors.slice(first, first + 2)
    const others = colors.filter((_, index) => index < first || index > first + 1)
    return pair[0] !== transparent && pair[0] === pair[1] && others.every((c) => c === transparent)
  }
  expect(await onlyPairPainted(0)).toBe(false)

  await rows.nth(0).hover()
  await expect.poll(() => onlyPairPainted(0)).toBe(true)
  expect(await onlyPairPainted(2)).toBe(false)

  await rows.nth(2).hover()
  await expect.poll(() => onlyPairPainted(2)).toBe(true)
  expect(await onlyPairPainted(0)).toBe(false)
})

test('colunas ordenam no servidor e a ordem fica no endereço', async ({ page, baseURL }) => {
  const h = await seedHistory(baseURL!)
  await openList(page, h.origin.agent, userPassword)
  const [rita, paulo, lucia, marcos] = h.people.map((person) => person.name)
  const order = async (...names: string[]) => {
    await expect(bodyRows(page)).toHaveCount(names.length)
    for (const [index, name] of names.entries()) {
      await expect(bodyRows(page).nth(index)).toContainText(name)
    }
  }
  const header = (name: string) => closedTable(page).getByRole('button', { name, exact: true })
  const sortBy = async (column: string, direction: 'Crescente' | 'Decrescente') => {
    await header(column).click()
    await page.getByRole('radio', { name: direction, exact: true }).click()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('radio', { name: direction, exact: true })).toHaveCount(0)
  }

  await expect(page.getByRole('columnheader', { name: 'Data' })).toHaveAttribute(
    'aria-sort',
    'descending',
  )
  await header('Data').click()
  await expect(page.getByRole('radio', { name: 'Decrescente', exact: true })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await expect(page.getByRole('radio', { name: 'Crescente', exact: true })).toHaveAttribute(
    'aria-checked',
    'false',
  )
  await page.getByRole('radio', { name: 'Crescente', exact: true }).click()
  await expect(page).toHaveURL(/direcao=asc/)
  await expect(page.getByRole('columnheader', { name: 'Data' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
  await order(rita, paulo, lucia, marcos)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('radio', { name: 'Crescente', exact: true })).toHaveCount(0)

  await sortBy('Data', 'Decrescente')
  await expect(page).not.toHaveURL(/direcao/)
  await order(marcos, lucia, paulo, rita)

  await header('Contato').click()
  await expect(page.getByRole('radio', { name: 'Crescente', exact: true })).toHaveAttribute(
    'aria-checked',
    'false',
  )
  await expect(page.getByRole('radio', { name: 'Decrescente', exact: true })).toHaveAttribute(
    'aria-checked',
    'false',
  )
  await page.getByRole('radio', { name: 'Crescente', exact: true }).click()
  await expect(page).toHaveURL(/ordem=contato/)
  await expect(page.getByRole('columnheader', { name: 'Contato' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
  await order(lucia, marcos, paulo, rita)
  await page.keyboard.press('Escape')

  await header('Situação').click()
  await page.getByRole('checkbox', { name: 'Cancelado' }).click()
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect(page).toHaveURL(/ordem=contato/)
  await expect(page).toHaveURL(/situacao=cancelled/)
  await expect(page.getByRole('columnheader', { name: 'Contato' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
  await expect(bodyRows(page)).toHaveCount(1)
  await page.getByRole('button', { name: 'Remover filtro Situação' }).click()
  await expect(page).toHaveURL(/ordem=contato/)
  await expect(bodyRows(page)).toHaveCount(4)

  await sortBy('Contato', 'Decrescente')
  await expect(page).toHaveURL(/ordem=contato/)
  await expect(page).toHaveURL(/direcao=desc/)
  await order(rita, paulo, marcos, lucia)

  await sortBy('Data', 'Crescente')
  await expect(page).not.toHaveURL(/ordem=/)
  await expect(page).toHaveURL(/direcao=asc/)
  await expect(page.getByRole('columnheader', { name: 'Data' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
  await order(rita, paulo, lucia, marcos)

  await sortBy('Situação', 'Crescente')
  await expect(bodyRows(page).first()).toContainText('Cancelado')
  await expect(bodyRows(page).last()).toContainText('Transferido')
  await sortBy('Assunto', 'Crescente')
  await order(rita, paulo, lucia, marcos)
  await sortBy('Órgão', 'Crescente')
  await expect(bodyRows(page).first()).toContainText(`Prefeitura de Itu ${h.id}`)
  await sortBy('Órgão', 'Decrescente')
  await expect(bodyRows(page).first()).toContainText(`Prefeitura de Salto ${h.id}`)
  await sortBy('Responsável', 'Crescente')
  await expect(page).toHaveURL(/ordem=responsavel/)
  await h.firstApi.dispose()
  await h.secondApi.dispose()
})

test('no celular os cartões ordenam pelo painel Filtros', async ({ page, baseURL }) => {
  const h = await seedHistory(baseURL!)
  await openList(page, h.origin.agent, userPassword)
  const [rita, paulo, lucia, marcos] = h.people.map((person) => person.name)
  const cards = page.getByRole('list', { name: 'Atendimentos' })
  const order = async (...names: string[]) => {
    await expect(cards.getByRole('listitem')).toHaveCount(names.length)
    for (const [index, name] of names.entries()) {
      await expect(cards.getByRole('listitem').nth(index)).toContainText(name)
    }
  }
  const openPanel = async () => {
    await page.getByRole('button', { name: /^Filtros/ }).click()
    await expect(page.getByRole('dialog', { name: 'Filtros' })).toBeVisible()
  }
  const applyPanel = async () => {
    await page.getByRole('dialog').getByRole('button', { name: 'Aplicar' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(page.getByRole('combobox', { name: 'Ordenar por' })).toHaveCount(0)
  await order(marcos, lucia, paulo, rita)

  await openPanel()
  await expect(page.getByRole('combobox', { name: 'Ordenar por' })).toContainText('Data')
  await page.getByRole('button', { name: 'Ordem decrescente' }).click()
  await applyPanel()
  await expect(page).toHaveURL(/direcao=asc/)
  await order(rita, paulo, lucia, marcos)

  await openPanel()
  await page.getByRole('combobox', { name: 'Ordenar por' }).click()
  await page.getByRole('option', { name: 'Contato' }).click()
  await applyPanel()
  await expect(page).toHaveURL(/ordem=contato/)
  await expect(page).not.toHaveURL(/direcao=/)
  await order(lucia, marcos, paulo, rita)

  await openPanel()
  await page.getByRole('button', { name: 'Ordem crescente' }).click()
  await applyPanel()
  await expect(page).toHaveURL(/ordem=contato/)
  await expect(page).toHaveURL(/direcao=desc/)
  await order(rita, paulo, marcos, lucia)

  await openPanel()
  await page.getByRole('combobox', { name: 'Ordenar por' }).click()
  await page.getByRole('option', { name: 'Data' }).click()
  await applyPanel()
  await expect(page).not.toHaveURL(/ordem=/)
  await expect(page).not.toHaveURL(/direcao=/)
  await order(marcos, lucia, paulo, rita)

  await page.reload()
  await order(marcos, lucia, paulo, rita)
})

test('10 por página, escolha do tamanho, e página e filtro sobrevivem ao recarregar', async ({
  page,
  baseURL,
}) => {
  const origin = await seedSector(baseURL!)
  const { id } = unique()
  const admins = await adminApi(baseURL!)
  ok(await admins.post(`/api/sectors/${origin.sector.id}/connection`))
  ok(await admins.post(`/api/test/messaging/sectors/${origin.sector.id}/pair`))
  const sectorModule = await json<{ id: number }>(
    await admins.post(`/api/sectors/${origin.sector.id}/modules`, { data: { name: 'Folha' } }),
  )
  await admins.dispose()
  const people = Array.from({ length: 21 }, (_, index) => ({
    name: `Contato ${String(index + 1).padStart(2, '0')} ${id}`,
    phone: phoneOf(id, index),
    organization: 0,
    sector: origin.sector.id,
  }))
  const [organization] = await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura de Paginação ${id}` }],
    people,
  )
  const system = await apiRequest.newContext({ baseURL })
  for (const person of people) {
    await receive(system, origin.sector.id, person.phone, person.name)
  }
  await system.dispose()
  const api = await agentApi(baseURL!, origin.agent)
  for (const person of people) {
    const ticket = await queued(api, origin.sector.id, person.name)
    ok(await api.post(`/api/tickets/${ticket.id}/assign`))
    ok(
      await api.post(`/api/tickets/${ticket.id}/close`, {
        data: {
          subject: 'Assunto',
          resolution: 'Resolvido.',
          moduleIds: [sectorModule.id],
          organizationId: organization.id,
        },
      }),
    )
  }
  await api.dispose()

  const sizeSelect = () => page.getByRole('combobox', { name: 'Por página' })
  const chooseSize = async (size: number) => {
    await sizeSelect().click()
    await page.getByRole('option', { name: String(size), exact: true }).click()
  }

  await openList(page, origin.agent, userPassword)
  await expect(bodyRows(page)).toHaveCount(10)
  await expect(page.getByText('Página 1 de 3 · 21 chamados')).toBeVisible()
  await expect(sizeSelect()).toContainText('10')
  await expect(bodyRows(page).first()).toContainText(people[20].name)

  await chooseSize(20)
  await expect(page).toHaveURL(/tamanho=20/)
  await expect(bodyRows(page)).toHaveCount(20)
  await expect(page.getByText('Página 1 de 2 · 21 chamados')).toBeVisible()
  await page.getByRole('button', { name: 'Próxima' }).click()
  await expect(page).toHaveURL(/pagina=2/)
  await expect(bodyRows(page)).toHaveCount(1)
  await expect(bodyRows(page).first()).toContainText(people[0].name)
  await page.reload()
  await expect(page).toHaveURL(/pagina=2/)
  await expect(page).toHaveURL(/tamanho=20/)
  await expect(bodyRows(page)).toHaveCount(1)
  await expect(page.getByText('Página 2 de 2 · 21 chamados')).toBeVisible()

  await bodyRows(page).first().getByRole('link').click()
  await expect(page).toHaveURL(/\/atendimentos\/\d+$/)
  await page.goBack()
  await expect(page).toHaveURL(/tamanho=20/)
  await expect(page).toHaveURL(/pagina=2/)
  await expect(bodyRows(page)).toHaveCount(1)

  await chooseSize(10)
  await expect(page).not.toHaveURL(/pagina/)
  await expect(page).not.toHaveURL(/tamanho=/)
  await expect(bodyRows(page)).toHaveCount(10)
  await expect(page.getByText('Página 1 de 3 · 21 chamados')).toBeVisible()

  await chooseSize(50)
  await expect(page).toHaveURL(/tamanho=50/)
  await expect(bodyRows(page)).toHaveCount(21)
  await expect(page.getByText('Página 1 de 1 · 21 chamados')).toBeVisible()
  await chooseSize(100)
  await expect(page).toHaveURL(/tamanho=100/)
  await expect(bodyRows(page)).toHaveCount(21)
  await chooseSize(20)

  await page.getByRole('searchbox', { name: 'Buscar chamados' }).fill('Contato 0')
  await expect(page).not.toHaveURL(/pagina/)
  await expect(bodyRows(page)).toHaveCount(9)
  await page.goto('/atendimentos?pagina=99')
  await expect(page).toHaveURL(/pagina=99$/)
  await expect(page.getByText('Página 3 de 3 · 21 chamados')).toBeVisible()
  await expect(bodyRows(page)).toHaveCount(1)
  await page.getByRole('button', { name: 'Anterior' }).click()
  await expect(page).toHaveURL(/pagina=2/)
  await expect(bodyRows(page)).toHaveCount(10)

  await closedTable(page).getByRole('button', { name: 'Contato', exact: true }).click()
  await page.getByRole('radio', { name: 'Crescente', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(bodyRows(page)).toHaveCount(10)

  await page.goto('/atendimentos?pagina=2')
  await expect(page).toHaveURL(/pagina=2$/)
  await closedTable(page).getByRole('button', { name: 'Status no legado', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Não enviado' }).click()
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(page.getByText('Página 1 de 3 · 21 chamados')).toBeVisible()
  await expect(bodyRows(page)).toHaveCount(10)

  await page.getByRole('button', { name: 'Próxima' }).click()
  await expect(page).toHaveURL(/pagina=2/)
  await expect(bodyRows(page)).toHaveCount(10)
  await page.getByRole('button', { name: 'Remover filtro Status no legado' }).click()
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(page).not.toHaveURL(/status-legado/)
  await expect(bodyRows(page)).toHaveCount(10)

  await page.goto('/atendimentos?pagina=2&status-legado=notSent')
  await expect(bodyRows(page)).toHaveCount(10)
  await page.getByRole('button', { name: 'Limpar filtros' }).click()
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(page).not.toHaveURL(/status-legado/)
  await expect(bodyRows(page)).toHaveCount(10)

  await page.goto('/atendimentos?pagina=2&modulo=Folha')
  await expect(bodyRows(page)).toHaveCount(10)
  await closedTable(page).getByRole('button', { name: 'Módulos', exact: true }).click()
  await page.getByRole('button', { name: 'Limpar', exact: true }).click()
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(page).not.toHaveURL(/modulo=/)
  await expect(bodyRows(page)).toHaveCount(10)

  await page.goto('/atendimentos?tamanho=50&modulo=Folha&status-legado=notSent')
  await expect(bodyRows(page)).toHaveCount(21)
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  await expect(page).toHaveURL(/\/chamados/)
  await page.getByRole('link', { name: 'Atendimentos', exact: true }).click()
  await expect(page).toHaveURL(/\/atendimentos$/)
  await expect(bodyRows(page)).toHaveCount(10)
  await expect(page.getByRole('searchbox', { name: 'Buscar chamados' })).toHaveValue('')
  await expect(sizeSelect()).toContainText('10')
  await expect(page.getByRole('button', { name: /^Remover filtro/ })).toHaveCount(0)
})

for (const { label, mobile } of [
  { label: 'computador', mobile: false },
  { label: 'celular', mobile: true },
]) {
  test(`filtro na página 2 desabilita a paginação com dados anteriores no ${label}`, async ({
    page,
    baseURL,
  }) => {
    const { origin } = await seedTicketsForPagination(baseURL!)
    if (mobile) {
      await page.setViewportSize({ width: 390, height: 844 })
    }
    await openList(page, origin.agent, userPassword)
    await page.goto('/atendimentos?pagina=2')
    const items = mobile
      ? page.getByRole('list', { name: 'Atendimentos' }).getByRole('listitem')
      : bodyRows(page)
    const summary = page.getByText('Página 2 de 3 · 21 chamados')
    await expect(summary).toBeVisible()
    await expect(items).toHaveCount(10)

    const hold = createHold()
    await page.route('**/api/closed-tickets?**', async (route) => {
      const url = new URL(route.request().url())
      if (
        url.pathname === '/api/closed-tickets' &&
        url.searchParams.get('legacyStatus') === 'notSent' &&
        url.searchParams.get('page') === '1'
      ) {
        hold.markRequested()
        await hold.released
      }
      await route.continue()
    })

    if (mobile) {
      await page.getByRole('button', { name: /^Filtros/ }).click()
      const panel = page.getByRole('dialog', { name: 'Filtros' })
      await panel.getByRole('button', { name: 'Status no legado', exact: true }).click()
      await panel.getByRole('checkbox', { name: 'Não enviado', exact: true }).click()
      await panel.getByRole('button', { name: 'Aplicar', exact: true }).click()
    } else {
      await closedTable(page).getByRole('button', { name: 'Status no legado', exact: true }).click()
      await page.getByRole('checkbox', { name: 'Não enviado' }).click()
      await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
    }

    await hold.requested
    await expect(page).not.toHaveURL(/pagina=/)
    await expect(items).toHaveCount(10)
    await expect(summary).toBeVisible()
    const pagination = page.getByRole('navigation', { name: 'Paginação' })
    for (const name of ['Anterior', 'Próxima', 'Página 1', 'Página 2', 'Página 3']) {
      await expect(pagination.getByRole('button', { name, exact: true })).toBeDisabled()
    }
    await expect(page.getByRole('combobox', { name: 'Por página' })).toBeDisabled()

    hold.release()
    await expect(page.getByText('Página 1 de 3 · 21 chamados')).toBeVisible()
    await expect(pagination.getByRole('button', { name: 'Anterior', exact: true })).toBeDisabled()
    const next = pagination.getByRole('button', { name: 'Próxima', exact: true })
    await expect(next).toBeEnabled()
    await expect(pagination.getByRole('button', { name: 'Página 2', exact: true })).toBeEnabled()
    await next.focus()
    await page.keyboard.press('Enter')
    await expect(page).toHaveURL(/pagina=2/)
    await expect(page.getByText('Página 2 de 3 · 21 chamados')).toBeVisible()
    await expect(items).toHaveCount(10)
    await expect(next).toBeFocused()
  })
}

test('erro na consulta filtrada desabilita a paginação com dados anteriores até a resposta válida', async ({
  page,
  baseURL,
}) => {
  const { origin } = await seedTicketsForPagination(baseURL!)
  await openList(page, origin.agent, userPassword)
  await page.goto('/atendimentos?pagina=2')
  await expect(page.getByText('Página 2 de 3 · 21 chamados')).toBeVisible()
  await expect(bodyRows(page)).toHaveCount(10)

  let calls = 0
  const secondHold = createHold()
  await page.route('**/api/closed-tickets?**', async (route) => {
    const url = new URL(route.request().url())
    if (
      url.pathname === '/api/closed-tickets' &&
      url.searchParams.get('legacyStatus') === 'notSent' &&
      url.searchParams.get('page') === '1'
    ) {
      calls += 1
      if (calls === 1) {
        await route.fulfill({ status: 500, json: { error: 'Falha simulada.' } })
        return
      }
      if (calls === 2) {
        secondHold.markRequested()
        await secondHold.released
      }
    }
    await route.continue()
  })

  const pagination = page.getByRole('navigation', { name: 'Paginação' })
  const failedResponse = page.waitForResponse((response) => {
    const url = new URL(response.url())
    return (
      url.pathname === '/api/closed-tickets' &&
      url.searchParams.get('legacyStatus') === 'notSent' &&
      response.status() === 500
    )
  })
  await closedTable(page).getByRole('button', { name: 'Status no legado', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Não enviado' }).click()
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await failedResponse
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(page.getByText('Página 2 de 3 · 21 chamados')).toBeVisible()
  await expect(bodyRows(page)).toHaveCount(10)
  await expect(pagination.getByRole('button', { name: 'Próxima', exact: true })).toBeDisabled()
  await expect(pagination.getByRole('button', { name: 'Página 1', exact: true })).toBeDisabled()

  await secondHold.requested
  await expect(page.getByText('Página 2 de 3 · 21 chamados')).toBeVisible()
  await expect(pagination.getByRole('button', { name: 'Próxima', exact: true })).toBeDisabled()
  await expect(pagination.getByRole('button', { name: 'Página 1', exact: true })).toBeDisabled()

  secondHold.release()
  await expect(page.getByText('Página 1 de 3 · 21 chamados')).toBeVisible()
  await expect(pagination.getByRole('button', { name: 'Próxima', exact: true })).toBeEnabled()
  await pagination.getByRole('button', { name: 'Próxima', exact: true }).click()
  await expect(page).toHaveURL(/pagina=2/)
  await expect(page.getByText('Página 2 de 3 · 21 chamados')).toBeVisible()
})

test('falha persistente esgota as tentativas, mantém a paginação desabilitada e a consulta seguinte recupera', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(60_000)
  const { origin } = await seedTicketsForPagination(baseURL!)
  await openList(page, origin.agent, userPassword)
  await page.goto('/atendimentos?pagina=2')
  await expect(page.getByText('Página 2 de 3 · 21 chamados')).toBeVisible()
  await expect(bodyRows(page)).toHaveCount(10)

  let calls = 0
  let failFiltered = true
  await page.route('**/api/closed-tickets?**', async (route) => {
    const url = new URL(route.request().url())
    if (
      failFiltered &&
      url.pathname === '/api/closed-tickets' &&
      url.searchParams.get('legacyStatus') === 'notSent' &&
      url.searchParams.get('page') === '1'
    ) {
      calls += 1
      await route.fulfill({ status: 500, json: { error: 'Falha simulada.' } })
      return
    }
    await route.continue()
  })

  const pagination = page.getByRole('navigation', { name: 'Paginação' })
  const firstFailure = page.waitForResponse((response) => {
    const url = new URL(response.url())
    return (
      url.pathname === '/api/closed-tickets' &&
      url.searchParams.get('legacyStatus') === 'notSent' &&
      response.status() === 500
    )
  })
  await closedTable(page).getByRole('button', { name: 'Status no legado', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Não enviado' }).click()
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await firstFailure
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(page.getByText('Página 2 de 3 · 21 chamados')).toBeVisible()
  await expect(bodyRows(page)).toHaveCount(10)
  await expect(pagination.getByRole('button', { name: 'Próxima', exact: true })).toBeDisabled()
  await expect(pagination.getByRole('button', { name: 'Página 1', exact: true })).toBeDisabled()

  await expect(page.getByText('Falha simulada.')).toBeVisible({ timeout: 20_000 })
  expect(calls).toBe(4)
  await expect(page.getByText('Página 2 de 3 · 21 chamados')).toHaveCount(0)
  await expect(pagination).toHaveCount(0)
  await expect(bodyRows(page)).toHaveCount(0)

  failFiltered = false
  await page.getByRole('button', { name: 'Limpar filtros' }).click()
  await expect(page).not.toHaveURL(/pagina=|status-legado=/)
  await expect(page.getByText('Página 1 de 3 · 21 chamados')).toBeVisible()
  await expect(bodyRows(page)).toHaveCount(10)
  const next = pagination.getByRole('button', { name: 'Próxima', exact: true })
  await expect(next).toBeEnabled()
  await next.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/pagina=2/)
  await expect(page.getByText('Página 2 de 3 · 21 chamados')).toBeVisible()
  await expect(next).toBeFocused()
})

test('limpar filtro antes da resposta mantém a paginação desabilitada até os dados atuais chegarem', async ({
  page,
  baseURL,
}) => {
  const { origin } = await seedTicketsForPagination(baseURL!)
  await openList(page, origin.agent, userPassword)
  await page.goto('/atendimentos?pagina=2')
  await expect(page.getByText('Página 2 de 3 · 21 chamados')).toBeVisible()
  await expect(bodyRows(page)).toHaveCount(10)

  const filterHold = createHold()
  const clearHold = createHold()
  await page.route('**/api/closed-tickets?**', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === '/api/closed-tickets') {
      const pageNumber = url.searchParams.get('page')
      const legacy = url.searchParams.get('legacyStatus')
      if (legacy === 'notSent' && pageNumber === '1') {
        filterHold.markRequested()
        await filterHold.released
      } else if (legacy === null && pageNumber === '1') {
        clearHold.markRequested()
        await clearHold.released
      }
    }
    await route.continue()
  })

  const pagination = page.getByRole('navigation', { name: 'Paginação' })
  const next = pagination.getByRole('button', { name: 'Próxima', exact: true })
  await closedTable(page).getByRole('button', { name: 'Status no legado', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Não enviado' }).click()
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await filterHold.requested
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(page.getByText('Página 2 de 3 · 21 chamados')).toBeVisible()
  await expect(next).toBeDisabled()

  await page.getByRole('button', { name: 'Limpar filtros' }).click()
  await clearHold.requested
  try {
    await expect(page).not.toHaveURL(/pagina=|status-legado=/)
    await expect(page.getByText('Página 2 de 3 · 21 chamados')).toBeVisible()
    await expect(bodyRows(page)).toHaveCount(10)
    await expect(next).toBeDisabled()
    await expect(pagination.getByRole('button', { name: 'Página 1', exact: true })).toBeDisabled()
    await expect(page.getByRole('combobox', { name: 'Por página' })).toBeDisabled()
  } finally {
    filterHold.release()
    clearHold.release()
  }

  await expect(page.getByText('Página 1 de 3 · 21 chamados')).toBeVisible()
  await expect(bodyRows(page)).toHaveCount(10)
  await expect(next).toBeEnabled()
  await next.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/pagina=2/)
  await expect(page.getByText('Página 2 de 3 · 21 chamados')).toBeVisible()
  await expect(next).toBeFocused()
})

test('limpar filtro após esgotar as tentativas mantém a paginação desabilitada até os dados atuais chegarem', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(60_000)
  const { origin } = await seedTicketsForPagination(baseURL!)
  await openList(page, origin.agent, userPassword)
  await page.goto('/atendimentos?pagina=2')
  await expect(page.getByText('Página 2 de 3 · 21 chamados')).toBeVisible()
  await expect(bodyRows(page)).toHaveCount(10)

  let calls = 0
  const clearHold = createHold()
  await page.route('**/api/closed-tickets?**', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === '/api/closed-tickets') {
      const pageNumber = url.searchParams.get('page')
      const legacy = url.searchParams.get('legacyStatus')
      if (legacy === 'notSent' && pageNumber === '1') {
        calls += 1
        await route.fulfill({ status: 500, json: { error: 'Falha simulada.' } })
        return
      }
      if (legacy === null && pageNumber === '1') {
        clearHold.markRequested()
        await clearHold.released
      }
    }
    await route.continue()
  })

  const pagination = page.getByRole('navigation', { name: 'Paginação' })
  const next = pagination.getByRole('button', { name: 'Próxima', exact: true })
  await closedTable(page).getByRole('button', { name: 'Status no legado', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Não enviado' }).click()
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect(page.getByText('Falha simulada.')).toBeVisible({ timeout: 20_000 })
  expect(calls).toBe(4)
  await expect(pagination).toHaveCount(0)

  await page.getByRole('button', { name: 'Limpar filtros' }).click()
  await clearHold.requested
  try {
    await expect(page).not.toHaveURL(/pagina=|status-legado=/)
    await expect(page.getByText('Página 2 de 3 · 21 chamados')).toBeVisible()
    await expect(bodyRows(page)).toHaveCount(10)
    await expect(next).toBeDisabled()
    await expect(pagination.getByRole('button', { name: 'Página 1', exact: true })).toBeDisabled()
    await expect(page.getByRole('combobox', { name: 'Por página' })).toBeDisabled()
  } finally {
    clearHold.release()
  }

  await expect(page.getByText('Página 1 de 3 · 21 chamados')).toBeVisible()
  await expect(bodyRows(page)).toHaveCount(10)
  await expect(next).toBeEnabled()
  await next.click()
  await expect(page).toHaveURL(/pagina=2/)
  await expect(page.getByText('Página 2 de 3 · 21 chamados')).toBeVisible()
})

test('voltar rápido ao escopo anterior com cache válido libera a paginação com os dados da página 1', async ({
  page,
  baseURL,
}) => {
  const { origin } = await seedTicketsForPagination(baseURL!)
  await openList(page, origin.agent, userPassword)
  await expect(bodyRows(page)).toHaveCount(10)
  await page.getByRole('button', { name: 'Próxima', exact: true }).click()
  await expect(page).toHaveURL(/pagina=2/)
  await expect(page.getByText('Página 2 de 3 · 21 chamados')).toBeVisible()

  const filterHold = createHold()
  await page.route('**/api/closed-tickets?**', async (route) => {
    const url = new URL(route.request().url())
    if (
      url.pathname === '/api/closed-tickets' &&
      url.searchParams.get('legacyStatus') === 'notSent' &&
      url.searchParams.get('page') === '1'
    ) {
      filterHold.markRequested()
      await filterHold.released
    }
    await route.continue()
  })

  const pagination = page.getByRole('navigation', { name: 'Paginação' })
  const next = pagination.getByRole('button', { name: 'Próxima', exact: true })
  await closedTable(page).getByRole('button', { name: 'Status no legado', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Não enviado' }).click()
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await filterHold.requested
  await expect(next).toBeDisabled()
  try {
    await page.getByRole('button', { name: 'Limpar filtros' }).click()
    await expect(page).not.toHaveURL(/pagina=|status-legado=/)
    await expect(page.getByText('Página 1 de 3 · 21 chamados')).toBeVisible()
    await expect(bodyRows(page)).toHaveCount(10)
    await expect(next).toBeEnabled()
  } finally {
    filterHold.release()
  }
})

test('erro na reconsulta da mesma página mantém a paginação bloqueada com os dados atuais até a resposta válida', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(60_000)
  const { origin } = await seedTicketsForPagination(baseURL!)
  await openList(page, origin.agent, userPassword)
  await expect(page.getByText('Página 1 de 3 · 21 chamados')).toBeVisible()
  await expect(bodyRows(page)).toHaveCount(10)

  let calls = 0
  let failRefetch = true
  let holdRecovery = false
  const recoveryHold = createHold()
  await page.route('**/api/closed-tickets?**', async (route) => {
    const url = new URL(route.request().url())
    const matches =
      url.pathname === '/api/closed-tickets' &&
      url.searchParams.get('legacyStatus') === null &&
      url.searchParams.get('page') === '1'
    if (matches && failRefetch) {
      calls += 1
      await route.fulfill({ status: 500, json: { error: 'Falha ao reconsultar.' } })
      return
    }
    if (matches && holdRecovery) {
      holdRecovery = false
      recoveryHold.markRequested()
      await recoveryHold.released
    }
    await route.continue()
  })

  const pagination = page.getByRole('navigation', { name: 'Paginação' })
  const next = pagination.getByRole('button', { name: 'Próxima', exact: true })
  const sizeSelect = page.getByRole('combobox', { name: 'Por página' })
  const firstFailure = page.waitForResponse((response) => {
    const url = new URL(response.url())
    return (
      url.pathname === '/api/closed-tickets' &&
      url.searchParams.get('legacyStatus') === null &&
      url.searchParams.get('page') === '1' &&
      response.status() === 500
    )
  })
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
  await firstFailure
  await expect(page.getByText('Página 1 de 3 · 21 chamados')).toBeVisible()
  await expect(bodyRows(page)).toHaveCount(10)
  await expect(next).toBeDisabled()
  await expect(sizeSelect).toBeDisabled()

  await expect(page.getByText('Falha ao reconsultar.')).toBeVisible({ timeout: 20_000 })
  expect(calls).toBe(4)
  await expect(bodyRows(page)).toHaveCount(10)
  await expect(page.getByText('Página 1 de 3 · 21 chamados')).toBeVisible()
  await expect(next).toBeDisabled()

  failRefetch = false
  holdRecovery = true
  const recovered = page.waitForResponse((response) => {
    const url = new URL(response.url())
    return (
      url.pathname === '/api/closed-tickets' &&
      url.searchParams.get('legacyStatus') === null &&
      url.searchParams.get('page') === '1' &&
      response.status() === 200
    )
  })
  await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
  await recoveryHold.requested
  await expect(bodyRows(page)).toHaveCount(10)
  await expect(page.getByText('Página 1 de 3 · 21 chamados')).toBeVisible()
  await expect(next).toBeDisabled()
  await expect(sizeSelect).toBeDisabled()
  recoveryHold.release()
  await recovered
  await expect(page.getByText('Falha ao reconsultar.')).toHaveCount(0)
  await expect(bodyRows(page)).toHaveCount(10)
  await expect(next).toBeEnabled()
  await expect(sizeSelect).toBeEnabled()
})

test('administrador vê o setor, e responsável e módulo só abrem depois de escolher um setor', async ({
  page,
  baseURL,
}) => {
  const h = await seedHistory(baseURL!)
  await openList(page, admin.email, admin.password)
  await page.goto('/atendimentos')
  const menu = (name: string) => closedTable(page).getByRole('button', { name, exact: true })
  const apply = () => page.getByRole('button', { name: 'Aplicar', exact: true }).click()

  await expect(closedTable(page).getByRole('columnheader', { name: 'Setor' })).toBeVisible()
  await expect(menu('Setor')).toBeVisible()

  await menu('Responsável').click()
  await expect(page.getByText('Escolha um setor')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('searchbox', { name: 'Buscar valor de Responsável' })).toHaveCount(0)
  await menu('Módulos').click()
  await expect(page.getByText('Escolha um setor')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('searchbox', { name: 'Buscar valor de Módulos' })).toHaveCount(0)

  await menu('Setor').click()
  await page.getByRole('checkbox', { name: h.origin.sector.name }).click()
  await expect(page).not.toHaveURL(/setor=/)
  await apply()
  await expect(page).toHaveURL(new RegExp(`setor=${h.origin.sector.id}`))
  await expect(bodyRows(page)).toHaveCount(4)
  await expect(bodyRows(page).first()).toContainText(h.origin.sector.name)
  await expect(page.getByText(`Setor: ${h.origin.sector.name}`)).toBeVisible()

  await menu('Responsável').click()
  await page.getByRole('checkbox', { name: h.secondName }).click()
  await apply()
  await expect(page).toHaveURL(/responsavel=\d+/)
  await expect(page.getByText(`Responsável: ${h.secondName}`)).toBeVisible()

  await menu('Módulos').click()
  await page.getByRole('searchbox', { name: 'Buscar valor de Módulos' }).fill('folha')
  await page.getByRole('checkbox', { name: 'Folha' }).click()
  await apply()
  await expect(page).toHaveURL(/modulo=Folha/)
  await expect(bodyRows(page)).toHaveCount(1)

  await menu('Setor').click()
  await page.getByRole('checkbox', { name: h.origin.sector.name }).click()
  await page.getByRole('checkbox', { name: h.destination.sector.name }).click()
  await apply()
  await expect(page).toHaveURL(new RegExp(`setor=${h.destination.sector.id}`))
  await expect(page).not.toHaveURL(/responsavel|modulo/)
  await expect(page.getByText('Nenhum chamado encontrado.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Remover filtro Responsável' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Remover filtro Módulos' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Remover filtro Setor' }).click()
  await expect(page).not.toHaveURL(/setor=/)
  await expect(page.getByRole('button', { name: 'Remover filtro Setor' })).toHaveCount(0)

  await menu('Responsável').click()
  await expect(page.getByText('Escolha um setor')).toBeVisible()
  await page.keyboard.press('Escape')

  await page.goto('/atendimentos?responsavel=1&modulo=folha')
  await expect(page.getByRole('alert').filter({ hasText: 'Filtro inválido' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Remover filtro Responsável' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Remover filtro Módulos' })).toHaveCount(0)
  await menu('Responsável').click()
  await expect(page.getByText('Escolha um setor')).toBeVisible()
  await page.keyboard.press('Escape')
  await h.firstApi.dispose()
  await h.secondApi.dispose()
})

test('clicar na linha abre a ficha só leitura em /atendimentos/:id, e voltar mantém a busca', async ({
  page,
  baseURL,
}) => {
  const h = await seedHistory(baseURL!)
  await openList(page, h.origin.agent, userPassword)
  const search = page.getByRole('searchbox', { name: 'Buscar chamados' })
  await search.fill(h.people[1].name)
  await expect(bodyRows(page)).toHaveCount(1)

  await bodyRows(page).first().getByText(`Prefeitura de Salto ${h.id}`).click({ force: true })
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${h.tickets[1].id}$`))
  await expect(page.getByRole('status', { name: 'Só leitura' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toHaveCount(0)

  await page.goBack()
  await expect(page).toHaveURL(/busca=/)
  await expect(search).toHaveValue(h.people[1].name)
  await expect(bodyRows(page)).toHaveCount(1)

  await bodyRows(page).first().getByRole('link', { name: h.tickets[1].protocol }).focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${h.tickets[1].id}$`))
  await h.firstApi.dispose()
  await h.secondApi.dispose()
})

test('o chamado encerrado entra na lista aberta, sem recarregar', async ({ page, baseURL }) => {
  const h = await seedHistory(baseURL!)
  await openList(page, h.origin.supervisor, userPassword)
  await expect(bodyRows(page)).toHaveCount(4)

  const ticket = await queued(h.firstApi, h.origin.sector.id, h.openPerson.name)
  ok(await h.firstApi.post(`/api/tickets/${ticket.id}/assign`))
  await expect(bodyRows(page)).toHaveCount(4)
  ok(
    await h.firstApi.post(`/api/tickets/${ticket.id}/close`, {
      data: {
        subject: 'Novo assunto',
        resolution: 'Resolvido.',
        moduleIds: [h.modules[0].id],
        organizationId: h.organizations[0].id,
      },
    }),
  )
  await expect(bodyRows(page)).toHaveCount(5)
  await expect(bodyRows(page).first()).toContainText(h.openPerson.name)
  await expect(bodyRows(page).first()).toContainText('Novo assunto')
  await h.firstApi.dispose()
  await h.secondApi.dispose()
})

test('a imagem do chamado encerrado também abre ampliada em /atendimentos/:id', async ({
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
  const admins = await adminApi(baseURL!)
  ok(await admins.post(`/api/sectors/${sector.id}/connection`))
  ok(await admins.post(`/api/test/messaging/sectors/${sector.id}/pair`))
  const sectorModule = await json<{ id: number }>(
    await admins.post(`/api/sectors/${sector.id}/modules`, { data: { name: 'Folha' } }),
  )
  ok(
    await admins.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
      data: {
        externalMessageId: `E2E-${id}`,
        phone,
        contactName: `Rita ${id}`,
        type: 'image',
        body: 'Foto do recibo',
        media: {
          data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
          mimeType: 'image/png',
        },
      },
    }),
  )
  await admins.dispose()
  const agents = await agentApi(baseURL!, agent)
  const ticket = await queued(agents, sector.id, `Rita ${id}`)
  ok(await agents.post(`/api/tickets/${ticket.id}/assign`))
  ok(
    await agents.post(`/api/tickets/${ticket.id}/close`, {
      data: {
        subject: 'Recibo',
        resolution: 'Resolvido.',
        moduleIds: [sectorModule.id],
        organizationId: organization.id,
      },
    }),
  )
  await agents.dispose()

  await login(page, agent, userPassword)
  await expect(page).not.toHaveURL(/\/login$/)
  await page.goto(`/atendimentos/${ticket.id}`)
  await expect(page.getByRole('status', { name: 'Só leitura' })).toBeVisible()
  const imageDownload = page.getByRole('link', { name: 'Baixar imagem.png' })
  await expect(imageDownload).toHaveAttribute('href', /^\/api\/media\/\d+\?download=1$/)
  await expect(imageDownload).toHaveAttribute('download', 'imagem.png')
  await expect(imageDownload).toHaveAttribute('title', 'imagem.png')
  const downloaded = page.waitForEvent('download')
  await imageDownload.click()
  const downloadedBytes = await readFile((await (await downloaded).path())!)
  expect(downloadedBytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  await page.getByRole('button', { name: 'Ampliar imagem' }).click()
  const viewer = page.getByRole('dialog', { name: 'Imagem ampliada' })
  await expect(viewer).toBeVisible()
  const viewerDownload = viewer.getByRole('link', { name: 'Baixar imagem.png' })
  await expect(viewerDownload).toHaveAttribute('href', /^\/api\/media\/\d+\?download=1$/)
  await expect(viewerDownload).toHaveAttribute('download', 'imagem.png')
  await expect(viewerDownload).toHaveAttribute('title', 'imagem.png')
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${ticket.id}$`))
  await viewer.getByRole('button', { name: 'Aumentar zoom' }).click()
  await expect(viewer.getByLabel('Zoom atual')).toHaveText('150%')
  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()
})

test('o documento do chamado encerrado tem Visualizar e Baixar, e o .docx só Baixar', async ({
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
  const admins = await adminApi(baseURL!)
  ok(await admins.post(`/api/sectors/${sector.id}/connection`))
  ok(await admins.post(`/api/test/messaging/sectors/${sector.id}/pair`))
  const sectorModule = await json<{ id: number }>(
    await admins.post(`/api/sectors/${sector.id}/modules`, { data: { name: 'Folha' } }),
  )
  const pdfName = 'contrato-assinado-2026.pdf'
  const docxName = 'termo-de-referencia-017-2026.docx'
  ok(
    await admins.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
      data: {
        externalMessageId: `E2E-${unique().id}`,
        phone,
        contactName: `Rita ${id}`,
        type: 'document',
        body: 'Segue o contrato',
        media: {
          data: Buffer.from('%PDF-1.7 contrato').toString('base64'),
          mimeType: 'application/pdf',
          fileName: pdfName,
        },
      },
    }),
  )
  ok(
    await admins.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
      data: {
        externalMessageId: `E2E-${unique().id}`,
        phone,
        contactName: `Rita ${id}`,
        type: 'document',
        media: {
          data: Buffer.from('PK\x03\x04 termo').toString('base64'),
          mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          fileName: docxName,
        },
      },
    }),
  )
  await admins.dispose()
  const agents = await agentApi(baseURL!, agent)
  const ticket = await queued(agents, sector.id, `Rita ${id}`)
  ok(await agents.post(`/api/tickets/${ticket.id}/assign`))
  ok(
    await agents.post(`/api/tickets/${ticket.id}/close`, {
      data: {
        subject: 'Contrato',
        resolution: 'Resolvido.',
        moduleIds: [sectorModule.id],
        organizationId: organization.id,
      },
    }),
  )
  await agents.dispose()

  await login(page, agent, userPassword)
  await expect(page).not.toHaveURL(/\/login$/)
  await page.goto(`/atendimentos/${ticket.id}`)
  await expect(page.getByRole('status', { name: 'Só leitura' })).toBeVisible()
  const received = page.getByRole('listitem', { name: 'Mensagem recebida' })
  await expect(received).toHaveCount(2)

  const pdf = received.nth(0)
  await expect(pdf).toContainText('Segue o contrato')
  const preview = pdf.getByRole('link', { name: `Visualizar ${pdfName}` })
  await expect(preview).toHaveAttribute('href', /^\/api\/media\/\d+$/)
  await expect(preview).toHaveAttribute('target', '_blank')
  await expect(preview).toHaveAttribute('rel', 'noopener')
  const download = pdf.getByRole('link', { name: `Baixar ${pdfName}` })
  await expect(download).toHaveAttribute('href', /^\/api\/media\/\d+\?download=1$/)
  await expect(download).toHaveAttribute('download', pdfName)
  await expect(pdf.getByRole('link')).toHaveCount(2)

  const docx = received.nth(1)
  await expect(docx.getByRole('link')).toHaveCount(1)
  await expect(docx.getByRole('link', { name: /Visualizar/ })).toHaveCount(0)
  const docxDownload = docx.getByRole('link', { name: `Baixar ${docxName}` })
  await expect(docxDownload).toHaveAttribute('href', /^\/api\/media\/\d+\?download=1$/)
  await expect(docxDownload).toHaveAttribute('download', docxName)
})

test('etapa transferida sem formulário aparece com Transferido e o destino, sem assunto e módulos', async ({
  page,
  baseURL,
}) => {
  const { contact, origin, destination } = await seedTransferredTicket(baseURL!)
  await openList(page, origin.agent, userPassword)

  await expect(bodyRows(page)).toHaveCount(1)
  const row = bodyRows(page).first()
  await expect(row).toContainText(contact)
  await expect(row).toContainText('Transferido')
  await expect(row).toContainText(`para ${destination.sector.name}`)
  const cells = row.getByRole('cell')
  await expect(cells.nth(5)).toHaveText('—')
  await expect(cells.nth(6)).toHaveText('—')

  await closedTable(page).getByRole('button', { name: 'Assunto', exact: true }).click()
  await expect(page.getByRole('checkbox')).toHaveCount(0)
  await expect(page.getByText('Nenhum valor encontrado.')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('searchbox', { name: 'Buscar valor de Assunto' })).toHaveCount(0)
  await closedTable(page).getByRole('button', { name: 'Módulos', exact: true }).click()
  await expect(page.getByRole('checkbox')).toHaveCount(0)
  await expect(page.getByText('Nenhum valor encontrado.')).toBeVisible()
  await page.keyboard.press('Escape')
})

test('o mesclado aparece com a situação Mesclado, e o link abre o chamado original', async ({
  page,
  baseURL,
}) => {
  const m = await seedMergedTicket(baseURL!, { resumed: true })
  await openList(page, m.agent, userPassword)
  const search = page.getByRole('searchbox', { name: 'Buscar chamados' })
  await search.fill(m.merged.protocol)
  await expect(bodyRows(page)).toHaveCount(1)

  const row = bodyRows(page).first()
  await expect(row).toContainText('Mesclado')
  await expect(row).not.toContainText('Encerrado')
  const link = row.getByRole('link', { name: `Ver chamado ${m.original.protocol}` })
  await expect(link).toBeVisible()
  await link.click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${m.original.id}$`))
})

test('filtros de colunas se somam com a busca, com funil, etiquetas e Limpar filtros', async ({
  page,
  baseURL,
}) => {
  const h = await seedHistory(baseURL!)
  await openList(page, h.origin.supervisor, userPassword)
  const [rita] = h.people
  const column = (name: string) => closedTable(page).getByRole('button', { name, exact: true })
  const search = page.getByRole('searchbox', { name: 'Buscar chamados' })

  await column('Módulos').click()
  await page.getByRole('checkbox', { name: 'Folha' }).click()
  await expect(bodyRows(page)).toHaveCount(4)
  await expect(page).not.toHaveURL(/modulo/)
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect(page).toHaveURL(/modulo=Folha/)
  await expect(bodyRows(page)).toHaveCount(2)
  await expect(column('Módulos')).toHaveAttribute('data-filtered', 'true')
  await expect(column('Módulos')).toHaveClass(/bg-accent-soft/)
  await expect(page.getByText('Módulos: Folha')).toBeVisible()

  await column('Responsável').click()
  await page.getByRole('checkbox', { name: h.firstName }).click()
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect(page).toHaveURL(/responsavel=\d+/)
  await expect(bodyRows(page)).toHaveCount(1)
  await expect(bodyRows(page).first()).toContainText(rita.name)
  await expect(page.getByText(`Responsável: ${h.firstName}`)).toBeVisible()

  await column('Assunto').click()
  await page.getByRole('searchbox', { name: 'Buscar valor de Assunto' }).fill('contracheque')
  await page.getByRole('checkbox', { name: 'Contracheque' }).click()
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect(page).toHaveURL(/assunto=Contracheque/)
  await expect(bodyRows(page)).toHaveCount(1)

  await search.fill('NAO EXISTE')
  await expect(page.getByText('Nenhum chamado encontrado.')).toBeVisible()
  await search.fill('')

  await page.getByRole('button', { name: 'Remover filtro Assunto' }).click()
  await expect(page).not.toHaveURL(/assunto=/)
  await expect(page).toHaveURL(/modulo=Folha/)
  await expect(page).toHaveURL(/responsavel=\d+/)
  await expect(bodyRows(page)).toHaveCount(1)

  await page.getByRole('button', { name: 'Limpar filtros' }).click()
  await expect(page).not.toHaveURL(/modulo|responsavel/)
  await expect(bodyRows(page)).toHaveCount(4)
  await expect(column('Módulos')).toHaveAttribute('data-filtered', 'false')
  await expect(page.getByRole('button', { name: /^Remover filtro/ })).toHaveCount(0)
  await h.firstApi.dispose()
  await h.secondApi.dispose()
})

test('órgão inexistente no endereço aparece na etiqueta e pode ser removido', async ({
  page,
  baseURL,
}) => {
  const h = await seedHistory(baseURL!)
  await openList(page, h.origin.supervisor, userPassword)
  await page.goto('/atendimentos?orgao=999999')
  const tag = page.locator('[data-filter-tag="orgao"]')
  await expect(tag).toContainText('Órgão: #999999')
  await page.getByRole('button', { name: 'Remover filtro Órgão' }).click()
  await expect(page).not.toHaveURL(/orgao=/)
  await expect(tag).toHaveCount(0)
  await expect(bodyRows(page)).toHaveCount(4)
  await h.firstApi.dispose()
  await h.secondApi.dispose()
})

test('etiquetas de Atendimentos mostram esqueleto enquanto o nome carrega', async ({
  page,
  baseURL,
}) => {
  const h = await seedHistory(baseURL!)
  const organization = h.organizations[0]
  const organizationName = `Prefeitura de Itu ${h.id}`
  const admins = await adminApi(baseURL!)
  const users = await json<{ items: { id: number; email: string; name: string }[] }>(
    await admins.get(`/api/users?q=${encodeURIComponent(h.origin.agent)}`),
  )
  await admins.dispose()
  const assignee = users.items.find((item) => item.email === h.origin.agent)!
  const holdRoute = async (pattern: string) => {
    let release = () => {}
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    let requested = () => {}
    const waiting = new Promise<void>((resolve) => {
      requested = resolve
    })
    await page.route(pattern, async (route) => {
      requested()
      await gate
      await route.continue()
    })
    return { release, waiting }
  }
  await login(page, h.origin.supervisor, userPassword)
  await expect(page).not.toHaveURL(/\/login$/)

  const organizationRoute = `**/api/organizations/${organization.id}`
  const organizationHold = await holdRoute(organizationRoute)
  await page.goto(`/atendimentos?orgao=${organization.id}`)
  await organizationHold.waiting
  const organizationTag = page.locator('[data-filter-tag="orgao"]')
  await expect(organizationTag).toBeVisible()
  await expect(organizationTag).toContainText('Órgão:')
  await expect(organizationTag.locator('[data-slot="skeleton"]')).toHaveCount(1)
  await expect(organizationTag).not.toContainText(`#${organization.id}`)
  expect((await organizationTag.textContent())?.trim()).toBe('Órgão:')
  await expect(page.getByRole('button', { name: 'Remover filtro Órgão' })).toBeVisible()
  const loadingBox = await organizationTag.boundingBox()
  organizationHold.release()
  await expect(organizationTag).toContainText(`Órgão: ${organizationName}`)
  await expect(organizationTag.locator('[data-slot="skeleton"]')).toHaveCount(0)
  const loadedBox = await organizationTag.boundingBox()
  expect(Math.abs(loadedBox!.height - loadingBox!.height)).toBeLessThan(0.5)
  await page.unroute(organizationRoute)

  const filtersHold = await holdRoute('**/api/closed-tickets/filters**')
  await page.goto(`/atendimentos?responsavel=${assignee.id}`)
  await filtersHold.waiting
  const assigneeTag = page.locator('[data-filter-tag="responsavel"]')
  await expect(assigneeTag).toBeVisible()
  await expect(assigneeTag).toContainText('Responsável:')
  await expect(assigneeTag.locator('[data-slot="skeleton"]')).toHaveCount(1)
  await expect(assigneeTag).not.toContainText(`#${assignee.id}`)
  expect((await assigneeTag.textContent())?.trim()).toBe('Responsável:')
  await expect(page.getByRole('button', { name: 'Remover filtro Responsável' })).toBeVisible()
  filtersHold.release()
  await expect(assigneeTag).toContainText(`Responsável: ${assignee.name}`)
  await expect(assigneeTag.locator('[data-slot="skeleton"]')).toHaveCount(0)
  await page.unroute('**/api/closed-tickets/filters**')

  await page.setViewportSize({ width: 390, height: 844 })
  const mobileHold = await holdRoute(organizationRoute)
  await page.goto(`/atendimentos?orgao=${organization.id}`)
  await mobileHold.waiting
  await page.getByRole('button', { name: /^Filtros/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Filtros' })
  const row = dialog.getByRole('button', { name: /Órgão/ })
  await expect(row).toBeVisible()
  await expect(row).toContainText('Órgão')
  await expect(row.locator('[data-slot="skeleton"]')).toHaveCount(1)
  await expect(row).not.toContainText(`#${organization.id}`)
  const mobileLoadingBox = await row.boundingBox()
  mobileHold.release()
  await expect(row).toContainText(organizationName)
  await expect(row.locator('[data-slot="skeleton"]')).toHaveCount(0)
  const mobileLoadedBox = await row.boundingBox()
  expect(Math.abs(mobileLoadedBox!.height - mobileLoadingBox!.height)).toBeLessThan(0.5)
})

test('remover pelo ✕ a etiqueta de Setor funciona durante o carregamento', async ({
  page,
  baseURL,
}) => {
  const h = await seedHistory(baseURL!)
  await login(page, admin.email, admin.password)
  await expect(page).not.toHaveURL(/\/login$/)
  let release = () => {}
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  let requested = () => {}
  const waiting = new Promise<void>((resolve) => {
    requested = resolve
  })
  await page.route('**/api/sectors', async (route) => {
    requested()
    await gate
    await route.continue()
  })
  await page.goto(`/atendimentos?setor=${h.origin.sector.id}`)
  await waiting
  const tag = page.locator('[data-filter-tag="setor"]')
  await expect(tag).toBeVisible()
  await expect(tag).toContainText('Setor:')
  await expect(tag.locator('[data-slot="skeleton"]')).toHaveCount(1)
  await expect(tag).not.toContainText(`#${h.origin.sector.id}`)
  expect((await tag.textContent())?.trim()).toBe('Setor:')
  await page.getByRole('button', { name: 'Remover filtro Setor' }).click()
  await expect(tag).toHaveCount(0)
  await expect(page).not.toHaveURL(/setor=/)
  release()
})

test('o menu da coluna abre pelo teclado, aplica com Enter e fecha com Esc', async ({
  page,
  baseURL,
}) => {
  const h = await seedClosedTicket(baseURL!)
  await openList(page, h.agent, userPassword)
  const column = (name: string) => closedTable(page).getByRole('button', { name, exact: true })

  const protocol = column('Protocolo')
  await protocol.focus()
  await page.keyboard.press('Enter')
  const input = page.getByLabel('Contém')
  await expect(input).toBeVisible()
  await input.fill('nao-existe')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/protocolo=nao-existe/)
  await expect(input).toHaveCount(0)
  await expect(page.getByText('Nenhum chamado encontrado.')).toBeVisible()
  await page.getByRole('button', { name: 'Remover filtro Protocolo' }).click()
  await expect(bodyRows(page)).toHaveCount(1)

  await protocol.focus()
  await page.keyboard.press('Enter')
  await input.fill('outro')
  await page.keyboard.press('Escape')
  await expect(input).toHaveCount(0)
  await expect(page).not.toHaveURL(/protocolo=outro/)

  const modules = column('Módulos')
  await modules.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('searchbox', { name: 'Buscar valor de Módulos' })).toBeVisible()
  const folha = page.getByRole('checkbox', { name: 'Folha' })
  await folha.focus()
  await page.keyboard.press('Space')
  await expect(folha).toBeChecked()
  await expect(page).not.toHaveURL(/modulo=/)
  await page.getByRole('button', { name: 'Aplicar', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/modulo=Folha/)
  await expect(bodyRows(page)).toHaveCount(1)
})

const liveBlock = (page: Page) => page.getByRole('region', { name: 'Ao vivo', exact: true })
const livePanel = (page: Page) => page.getByRole('tabpanel')
const liveRows = (page: Page, text: string) =>
  livePanel(page).locator('tbody tr').filter({ hasText: text })

async function sendToSector(baseURL: string, sectorId: number, names: string[]) {
  const api = await apiRequest.newContext({ baseURL })
  for (const name of names) {
    await receive(api, sectorId, unique().phone, name)
  }
  await api.dispose()
}

async function assignQueued(api: APIRequestContext, sectorId: number, name: string) {
  const ticket = await queued(api, sectorId, name)
  ok(await api.post(`/api/tickets/${ticket.id}/assign`))
  return ticket
}

async function markPendingTicket(
  api: APIRequestContext,
  sectorId: number,
  name: string,
  reason: string,
) {
  const ticket = await assignQueued(api, sectorId, name)
  ok(await api.post(`/api/tickets/${ticket.id}/pending`, { data: { reason } }))
  return ticket
}

test('o bloco ao vivo em Atendimentos mostra as três abas, contagens, listas e o recorte do setor', async ({
  page,
  baseURL,
}) => {
  const own = await seedSector(baseURL!)
  const other = await seedSector(baseURL!)
  const { id } = unique()
  const outro = `Outro ${id}`
  await sendToSector(baseURL!, other.sector.id, [outro])
  const fila = [`Fila Um ${id}`, `Fila Dois ${id}`]
  const atend = `Em atend ${id}`
  const pend = `Pendente ${id}`
  await sendToSector(baseURL!, own.sector.id, [...fila, atend, pend])
  const api = await agentApi(baseURL!, own.agent)
  await assignQueued(api, own.sector.id, atend)
  await markPendingTicket(api, own.sector.id, pend, 'Aguardando o órgão')
  await api.dispose()

  await openList(page, own.agent, userPassword)
  const search = page.getByRole('searchbox', { name: 'Buscar chamados' })
  const block = liveBlock(page)
  await expect(block.getByRole('heading', { name: 'Ao vivo' })).toBeVisible()
  const register = page.getByRole('button', { name: 'Registrar atendimento', exact: true })
  const searchBox = (await search.boundingBox())!
  const blockBox = (await block.boundingBox())!
  const registerBox = (await register.boundingBox())!
  const tableBox = (await closedTable(page).boundingBox())!
  expect(searchBox.y).toBeGreaterThanOrEqual(blockBox.y + blockBox.height)
  expect(registerBox.y).toBeGreaterThanOrEqual(blockBox.y + blockBox.height)
  expect(tableBox.y).toBeGreaterThanOrEqual(searchBox.y + searchBox.height)
  expect(tableBox.y).toBeGreaterThanOrEqual(registerBox.y + registerBox.height)

  await expect(page.getByRole('tab', { name: /^Fila \(2\)$/ })).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Em atendimento \(1\)$/ })).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Pendentes \(1\)$/ })).toBeVisible()
  const painel = livePanel(page)
  await expect(painel.getByText(fila[0]).filter({ visible: true })).toBeVisible()
  await expect(painel.getByText(fila[1]).filter({ visible: true })).toBeVisible()
  await expect(painel.getByText(outro)).toHaveCount(0)
  await expect(liveRows(page, fila[0]).getByText('Não cadastrado')).toBeVisible()
  await expect(painel.getByRole('button', { name: `Assumir chamado de ${fila[0]}` })).toBeVisible()
  await expect(painel.getByRole('button', { name: `Cancelar chamado de ${fila[0]}` })).toBeVisible()

  await page.getByRole('tab', { name: /^Em atendimento/ }).click()
  await expect(livePanel(page).getByText(atend).filter({ visible: true })).toBeVisible()
  await expect(liveRows(page, atend)).toContainText('Você')

  await page.getByRole('tab', { name: /^Pendentes/ }).click()
  await expect(livePanel(page).getByText(pend).filter({ visible: true })).toBeVisible()
  await expect(liveRows(page, pend)).toContainText('Aguardando o órgão')
  await expect(
    livePanel(page).getByRole('link', { name: 'Ver todos os pendentes em Chamados' }),
  ).toBeVisible()

  const novo = `Ao vivo novo ${id}`
  await sendToSector(baseURL!, own.sector.id, [novo])
  await expect(page.getByRole('tab', { name: /^Fila \(3\)$/ })).toBeVisible()
  await page.getByRole('tab', { name: /^Fila/ }).click()
  await expect(livePanel(page).getByText(novo).filter({ visible: true })).toBeVisible()

  await page.goto('/atendimentos?periodo=datas&de=2026-12-10&ate=2026-12-01')
  await expect(page.getByRole('alert').filter({ hasText: 'Período invertido' })).toBeVisible()
  await expect(liveBlock(page)).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Fila/ })).toBeVisible()

  await page.goto('/atendimentos')
  await search.fill('NAO EXISTE')
  await expect(page.getByText('Nenhum chamado encontrado.')).toBeVisible()
  await expect(liveBlock(page)).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Fila/ })).toBeVisible()
})

test('no administrador as abas ao vivo mostram todos os setores e o setor em cada linha; o supervisor vê só o seu', async ({
  page,
  baseURL,
}) => {
  const first = await seedSector(baseURL!)
  const second = await seedSector(baseURL!)
  const { id } = unique()
  const names = {
    first: [`${id} Fila A`, `${id} Atend A`, `${id} Pend A`],
    second: [`${id} Fila B`, `${id} Atend B`, `${id} Pend B`],
  }
  await sendToSector(baseURL!, first.sector.id, names.first)
  await sendToSector(baseURL!, second.sector.id, names.second)
  for (const [sector, list] of [
    [first, names.first],
    [second, names.second],
  ] as const) {
    const api = await agentApi(baseURL!, sector.agent)
    await assignQueued(api, sector.sector.id, list[1])
    await markPendingTicket(api, sector.sector.id, list[2], 'Motivo pendente')
    await api.dispose()
  }

  const allowed = [first.sector.id, second.sector.id]
  const scopeToSeededSectors = async (route: Route) => {
    const url = new URL(route.request().url())
    for (const sectorId of allowed) {
      url.searchParams.append('sectorId', String(sectorId))
    }
    await route.continue({ url: url.toString() })
  }
  await page.route('**/api/dashboard/tickets**', scopeToSeededSectors)
  await page.route('**/api/dashboard/pending**', scopeToSeededSectors)
  await openList(page, admin.email, admin.password)
  await expect(page.getByRole('tab', { name: /^Fila \(2\)$/ })).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Em atendimento \(2\)$/ })).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Pendentes \(2\)$/ })).toBeVisible()

  for (const [tab, suffix] of [
    [/^Fila/, 'Fila'],
    [/^Em atendimento/, 'Atend'],
    [/^Pendentes/, 'Pend'],
  ] as const) {
    await page.getByRole('tab', { name: tab }).click()
    await expect(liveRows(page, `${id} ${suffix} A`)).toContainText(first.sector.name)
    await expect(liveRows(page, `${id} ${suffix} B`)).toContainText(second.sector.name)
  }

  await page.unroute('**/api/dashboard/tickets**', scopeToSeededSectors)
  await page.unroute('**/api/dashboard/pending**', scopeToSeededSectors)
  await clearSession(page)
  await openList(page, first.supervisor, userPassword)
  await expect(page.getByRole('combobox', { name: 'Setor do Ao vivo' })).toHaveCount(0)
  await expect(page.getByRole('tab', { name: /^Fila \(1\)$/ })).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Em atendimento \(1\)$/ })).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Pendentes \(1\)$/ })).toBeVisible()
  const painel = livePanel(page)
  await expect(painel.getByText(names.first[0]).filter({ visible: true })).toBeVisible()
  await expect(painel.getByText(names.second[0])).toHaveCount(0)
  await page.getByRole('tab', { name: /^Em atendimento/ }).click()
  await expect(livePanel(page).getByText(names.first[1]).filter({ visible: true })).toBeVisible()
  await expect(livePanel(page).getByText(names.second[1])).toHaveCount(0)
  await page.getByRole('tab', { name: /^Pendentes/ }).click()
  await expect(livePanel(page).getByText(names.first[2]).filter({ visible: true })).toBeVisible()
  await expect(livePanel(page).getByText(names.second[2])).toHaveCount(0)
})

test('Assumir, ×, linha da fila e linha de Em atendimento seguem as regras da Fila de Chamados', async ({
  page,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const { id } = unique()
  const colleagueName = `Colega ${id}`
  const colleagueEmail = `colega.${id}@e2e.test`
  const admins = await adminApi(baseURL!)
  ok(
    await admins.post('/api/users', {
      data: {
        name: colleagueName,
        email: colleagueEmail,
        role: 'agent',
        sectorId: sector.id,
        password: userPassword,
      },
    }),
  )
  await admins.dispose()

  const assumir = `Assumir ${id}`
  const cancelar = `Cancelar ${id}`
  const linha = `Linha ${id}`
  const colega = `Colega atend ${id}`
  await sendToSector(baseURL!, sector.id, [assumir, cancelar, linha, colega])
  const colleagueApi = await agentApi(baseURL!, colleagueEmail)
  const colleagueTicket = await assignQueued(colleagueApi, sector.id, colega)
  await colleagueApi.dispose()

  await openList(page, agent, userPassword)
  await expect(page.getByRole('tab', { name: /^Fila \(3\)$/ })).toBeVisible()
  const row = liveRows(page, linha)
  const box = (await row.boundingBox())!
  await page.mouse.click(box.x + 24, box.y + box.height / 2)
  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  await page.goBack()
  await expect(page).toHaveURL(/\/atendimentos$/)

  await livePanel(page)
    .getByRole('button', { name: `Assumir chamado de ${assumir}` })
    .filter({ visible: true })
    .click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()
  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  await expect(page.getByRole('heading', { name: assumir })).toBeVisible()

  await page.goto('/atendimentos')
  await expect(page.getByRole('tab', { name: /^Fila \(2\)$/ })).toBeVisible()
  await page.getByRole('tab', { name: /^Em atendimento/ }).click()
  await expect(liveRows(page, assumir)).toContainText('Você')

  await livePanel(page).getByRole('link', { name: colega }).filter({ visible: true }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${colleagueTicket.id}$`))
  await expect(
    page.getByText(`Chamado com ${colleagueName}. Peça a transferência para responder.`),
  ).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toHaveCount(0)

  await page.goto('/atendimentos')
  await page
    .getByRole('button', { name: `Cancelar chamado de ${cancelar}` })
    .filter({ visible: true })
    .click()
  const sheet = page.getByRole('dialog', { name: 'Mesclar com o último encerrado ou pendente' })
  await expect(sheet).toBeVisible()
  await sheet.getByRole('button', { name: 'Cancelar chamado', exact: true }).click()
  const confirm = page.getByRole('dialog', { name: 'Cancelar chamado' })
  await confirm.getByRole('button', { name: 'Cancelar chamado', exact: true }).click()
  await expect(page.getByText('Chamado cancelado', { exact: true })).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Fila \(1\)$/ })).toBeVisible()
  await expect(livePanel(page).getByText(cancelar)).toHaveCount(0)
})

test('Fila e Em atendimento paginam de 5 em 5 e guardam aba e páginas no endereço', async ({
  page,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const { id } = unique()
  const filaNames = Array.from({ length: 7 }, (_, index) => `Fila pag ${id} ${index + 1}`)
  const atendNames = Array.from({ length: 6 }, (_, index) => `Atend pag ${id} ${index + 1}`)
  await sendToSector(baseURL!, sector.id, [...filaNames, ...atendNames])
  const api = await agentApi(baseURL!, agent)
  for (const name of atendNames) {
    await assignQueued(api, sector.id, name)
  }
  await api.dispose()

  await openList(page, agent, userPassword)
  await expect(page.getByRole('tab', { name: /^Fila \(7\)$/ })).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Em atendimento \(6\)$/ })).toBeVisible()
  const filaRows = () => liveRows(page, `Fila pag ${id}`)
  await expect(filaRows()).toHaveCount(5)
  for (const [index, name] of filaNames.slice().reverse().slice(0, 5).entries()) {
    await expect(filaRows().nth(index)).toContainText(name)
  }
  await expect(livePanel(page).getByText(filaNames[1])).toHaveCount(0)
  const firstHeight = (await livePanel(page).boundingBox())!.height
  await livePanel(page).getByRole('button', { name: 'Próxima' }).click()
  await expect(filaRows()).toHaveCount(2)
  expect((await livePanel(page).boundingBox())!.height).toBe(firstHeight)
  await expect(page).toHaveURL(/[?&]paginaFila=2(&|$)/)
  await expect(page).not.toHaveURL(/[?&]pagina=/)
  await page.reload()
  await expect(filaRows()).toHaveCount(2)

  await page.getByRole('tab', { name: /^Em atendimento/ }).click()
  const atendRows = () => liveRows(page, `Atend pag ${id}`)
  await expect(atendRows()).toHaveCount(5)
  const atendHeight = (await livePanel(page).boundingBox())!.height
  await livePanel(page).getByRole('button', { name: 'Próxima' }).click()
  await expect(atendRows()).toHaveCount(1)
  expect((await livePanel(page).boundingBox())!.height).toBe(atendHeight)
  await expect(page).toHaveURL(/[?&]paginaAtendimento=2(&|$)/)
  await expect(page).toHaveURL(/[?&]paginaFila=2(&|$)/)
  await expect(page).not.toHaveURL(/[?&]pagina=/)
  await page.reload()
  await expect(page.getByRole('tab', { name: /^Em atendimento/ })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await expect(atendRows()).toHaveCount(1)

  await page.goto('/atendimentos?paginaFila=9&paginaAtendimento=9')
  await expect(filaRows()).toHaveCount(2)
  await page.getByRole('tab', { name: /^Em atendimento/ }).click()
  await expect(atendRows()).toHaveCount(1)

  await page.goto('/atendimentos?aba=desconhecida')
  await expect(page.getByRole('tab', { name: /^Fila/ })).toHaveAttribute('aria-selected', 'true')
  await page.goto('/atendimentos?aba=atendimento')
  await expect(page.getByRole('tab', { name: /^Em atendimento/ })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await page.goto('/atendimentos?aba=pendentes&paginaFila=2')
  await expect(page.getByRole('tab', { name: /^Pendentes/ })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  await expect(page).toHaveURL(/\/chamados/)
  await page.goBack()
  await expect(page).toHaveURL(/aba=pendentes/)
  await expect(page.getByRole('tab', { name: /^Pendentes/ })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await page.getByRole('tab', { name: /^Fila/ }).click()
  await expect(filaRows()).toHaveCount(2)
})

test('Pendentes mostra a contagem, pagina de 5 em 5 os 10 mais antigos, motivo, órgão e o link para Chamados', async ({
  page,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const { id } = unique()
  const names = Array.from({ length: 12 }, (_, index) => `Pend ${id} ${index + 1}`)
  await sendToSector(baseURL!, sector.id, names)
  const api = await agentApi(baseURL!, agent)
  const tickets = []
  for (const [index, name] of names.entries()) {
    tickets.push(await markPendingTicket(api, sector.id, name, `Motivo ${index + 1}`))
  }
  await api.dispose()

  await openList(page, agent, userPassword)
  await expect(page.getByRole('tab', { name: /^Pendentes \(12\)$/ })).toBeVisible()
  await page.getByRole('tab', { name: /^Pendentes/ }).click()
  const shownRows = () => livePanel(page).locator('tbody tr:not([aria-hidden])')
  const rows = shownRows()
  await expect(rows).toHaveCount(5)
  await expect(rows.first()).toContainText(names[0])
  await expect(rows.first()).toContainText(tickets[0].protocol)
  await expect(rows.first()).toContainText('Motivo 1')
  await expect(rows.first()).toContainText('Não cadastrado')
  await expect(rows.first()).toContainText(/agora|\d+ min|há/)
  await expect(rows.last()).toContainText(names[4])
  await expect(livePanel(page).getByText(names[5])).toHaveCount(0)
  await expect(livePanel(page).getByText('Página 1 de 2 · 10 chamados')).toBeVisible()

  await livePanel(page).getByRole('button', { name: 'Próxima' }).click()
  await expect(page).toHaveURL(/[?&]paginaPendentes=2(&|$)/)
  await expect(page).not.toHaveURL(/[?&]pagina=/)
  await expect(page.getByRole('tab', { name: /^Pendentes \(12\)$/ })).toBeVisible()
  await expect(shownRows()).toHaveCount(5)
  await expect(shownRows().first()).toContainText(names[5])
  await expect(shownRows().last()).toContainText(names[9])
  await expect(livePanel(page).getByText(names[10])).toHaveCount(0)
  await expect(livePanel(page).getByText('Página 2 de 2 · 10 chamados')).toBeVisible()
  await page.reload()
  await expect(shownRows().first()).toContainText(names[5])

  await page.goto('/atendimentos?aba=pendentes&paginaPendentes=9')
  await expect(page.getByRole('tab', { name: /^Pendentes \(12\)$/ })).toBeVisible()
  await expect(page).toHaveURL(/paginaPendentes=9/)
  await expect(shownRows()).toHaveCount(5)
  await expect(shownRows().first()).toContainText(names[5])
  await expect(shownRows().last()).toContainText(names[9])
  await expect(livePanel(page).getByText(names[10])).toHaveCount(0)

  await page.goto('/atendimentos?aba=pendentes')
  await expect(shownRows().first()).toContainText(names[0])
  await livePanel(page)
    .getByRole('link', { name: names[0], exact: true })
    .filter({ visible: true })
    .click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${tickets[0].id}$`))
  await page.goto('/atendimentos?aba=pendentes')
  await livePanel(page).getByRole('link', { name: 'Ver todos os pendentes em Chamados' }).click()
  await expect(page).toHaveURL(/\/chamados\?aba=pendentes$/)
})

test('o bloco ao vivo recolhe e abre, mostra as contagens e lembra a escolha no navegador', async ({
  page,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const { id } = unique()
  const fila = `Fila recolher ${id}`
  const atend = `Atend recolher ${id}`
  await sendToSector(baseURL!, sector.id, [fila, atend])
  const api = await agentApi(baseURL!, agent)
  await assignQueued(api, sector.id, atend)
  await api.dispose()

  await openList(page, agent, userPassword)
  const block = liveBlock(page)
  await expect(block.getByRole('button', { name: 'Recolher Ao vivo' })).toHaveAttribute(
    'aria-expanded',
    'true',
  )
  await expect(page.getByRole('tab', { name: /^Fila \(1\)$/ })).toBeVisible()
  const address = page.url()

  await block.getByRole('button', { name: 'Recolher Ao vivo' }).click()
  await expect(block.getByRole('button', { name: 'Abrir Ao vivo' })).toHaveAttribute(
    'aria-expanded',
    'false',
  )
  await expect(block.getByRole('heading', { name: 'Ao vivo' })).toBeVisible()
  await expect(block).toContainText('Fila (1)')
  await expect(block).toContainText('Em atendimento (1)')
  await expect(block).toContainText('Pendentes (0)')
  await expect(page.getByRole('tab')).toHaveCount(0)
  expect(page.url()).toBe(address)

  await page.reload()
  await expect(block.getByRole('button', { name: 'Abrir Ao vivo' })).toBeVisible()
  await expect(page.getByRole('tab')).toHaveCount(0)
  await expect(block).toContainText('Fila (1)')

  await block.getByRole('button', { name: 'Abrir Ao vivo' }).click()
  await expect(block.getByRole('button', { name: 'Recolher Ao vivo' })).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Fila \(1\)$/ })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('tab', { name: /^Fila \(1\)$/ })).toBeVisible()
})

test('sem acesso ao armazenamento, recolher o bloco vale até recarregar', async ({
  page,
  baseURL,
}) => {
  await page.addInitScript(() => {
    const blocked = () => {
      throw new DOMException('Armazenamento indisponível', 'SecurityError')
    }
    Storage.prototype.getItem = blocked
    Storage.prototype.setItem = blocked
    Storage.prototype.removeItem = blocked
  })
  const { agent } = await seedSector(baseURL!)
  await login(page, agent, userPassword)
  await expect(page).not.toHaveURL(/\/login$/)
  await page.goto('/atendimentos')
  await expect(page.getByRole('heading', { name: 'Atendimentos' })).toBeVisible()

  await page.getByRole('button', { name: 'Recolher Ao vivo' }).click()
  await expect(page.getByRole('button', { name: 'Abrir Ao vivo' })).toBeVisible()
  await expect(page.getByRole('tab')).toHaveCount(0)

  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  await expect(page).toHaveURL(/\/chamados/)
  await page.getByRole('link', { name: 'Atendimentos', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Abrir Ao vivo' })).toBeVisible()
  await expect(page.getByRole('tab')).toHaveCount(0)

  await page.reload()
  await expect(page.getByRole('button', { name: 'Recolher Ao vivo' })).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Fila/ })).toBeVisible()
})

test('no celular o bloco fica acima dos cartões, cabe na largura nos três tamanhos de texto e recolhe', async ({
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000)
  const { sector, agent } = await seedSector(baseURL!)
  const { id } = unique()
  const fila = `Fila celular ${id}`
  const atend = `Atend celular ${id}`
  const pend = `Pend celular ${id}`
  const encerrado = `Encerrado celular ${id}`
  await sendToSector(baseURL!, sector.id, [fila, atend, pend, encerrado])
  const api = await agentApi(baseURL!, agent)
  await assignQueued(api, sector.id, atend)
  await markPendingTicket(api, sector.id, pend, 'Aguardando retorno')
  const cancelado = await assignQueued(api, sector.id, encerrado)
  ok(await api.post(`/api/tickets/${cancelado.id}/cancel`, { data: { reason: 'Engano.' } }))
  await api.dispose()

  for (const size of ['', 'large', 'larger']) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const page = await context.newPage()
    if (size) {
      await page.addInitScript((value) => localStorage.setItem('text-size', value), size)
    }
    const overflow = () =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
    try {
      await login(page, agent, userPassword)
      await expect(page).not.toHaveURL(/\/login$/)
      await page.goto('/atendimentos')
      await expect(page.getByRole('heading', { name: 'Atendimentos' })).toBeVisible()
      const block = liveBlock(page)
      await expect(block).toBeVisible()
      const blockBox = (await block.boundingBox())!
      const cards = page.getByRole('list', { name: 'Atendimentos' })
      const cardsBox = (await cards.boundingBox())!
      expect(blockBox.y + blockBox.height).toBeLessThanOrEqual(cardsBox.y + 1)
      await expect(page.getByRole('tab', { name: /^Fila \(1\)$/ })).toBeVisible()
      await expect(page.getByRole('tab', { name: /^Atendimento \(1\)$/ })).toBeVisible()
      await expect(page.getByRole('tab', { name: /^Pendentes \(1\)$/ })).toBeVisible()

      for (const tab of [/^Fila/, /^Atendimento/, /^Pendentes/]) {
        await page.getByRole('tab', { name: tab }).click()
        expect(await overflow(), `aba ${tab} texto ${size || 'padrão'}`).toBeLessThanOrEqual(0)
      }
      await page.getByRole('tab', { name: /^Fila/ }).click()
      await expect(
        livePanel(page)
          .getByRole('button', { name: `Assumir chamado de ${fila}` })
          .filter({ visible: true }),
      ).toBeVisible()
      await expect(
        livePanel(page)
          .getByRole('button', { name: `Cancelar chamado de ${fila}` })
          .filter({ visible: true }),
      ).toBeVisible()

      await block.getByRole('button', { name: 'Recolher Ao vivo' }).click()
      await expect(block.getByRole('button', { name: 'Abrir Ao vivo' })).toBeVisible()
      await expect(page.getByRole('tab')).toHaveCount(0)
      await expect(block).toContainText('Fila (1)')
      await expect(block).toContainText('Em atendimento (1)')
      await expect(block).toContainText('Pendentes (1)')
      expect(await overflow(), `recolhido texto ${size || 'padrão'}`).toBeLessThanOrEqual(0)
    } finally {
      await context.close()
    }
  }
})

async function createAgent(baseURL: string, sectorId: number, name: string) {
  const api = await adminApi(baseURL)
  const email = `agent.live.${unique().id}@e2e.test`
  ok(
    await api.post('/api/users', {
      data: { name, email, role: 'agent', sectorId, password: userPassword },
    }),
  )
  await api.dispose()
  return { email, name }
}

async function receiveContacts(
  baseURL: string,
  sectorId: number,
  contacts: { phone: string; name: string }[],
) {
  const api = await apiRequest.newContext({ baseURL })
  for (const contact of contacts) {
    await receive(api, sectorId, contact.phone, contact.name)
  }
  await api.dispose()
}

let livePhoneCounter = 0

function livePhone() {
  livePhoneCounter += 1
  const tail = `${Date.now()}${livePhoneCounter}${Math.floor(Math.random() * 1_000_000)}`
  return `55${tail.slice(-11)}`
}

async function scopeAdminLive(page: Page, allowed: Set<number>) {
  const urls = { tickets: [] as string[], pending: [] as string[] }
  await page.route('**/api/dashboard/tickets**', async (route) => {
    urls.tickets.push(route.request().url())
    await patchJson<{
      queued: { sector: { id: number } }[]
      inProgress: { sector: { id: number } }[]
    }>(route, (body) => ({
      ...body,
      queued: body.queued.filter((ticket) => allowed.has(ticket.sector.id)),
      inProgress: body.inProgress.filter((ticket) => allowed.has(ticket.sector.id)),
    }))
  })
  await page.route('**/api/dashboard/pending**', async (route) => {
    const original = new URL(route.request().url())
    urls.pending.push(original.toString())
    const scoped = new URL(original)
    if (!scoped.searchParams.has('sectorId')) {
      for (const id of allowed) {
        scoped.searchParams.append('sectorId', String(id))
      }
    }
    await forwardRoute(route, { url: scoped.toString() })
  })
  return urls
}

async function chooseFilter(page: Page, column: string, labels: string[]) {
  await closedTable(page).getByRole('button', { name: column, exact: true }).click()
  for (const label of labels) {
    if (column === 'Órgão') {
      await page.getByRole('searchbox', { name: 'Buscar valor de Órgão' }).fill(label)
    }
    await page.getByRole('checkbox', { name: label, exact: true }).click()
  }
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
}

async function seedLiveFilters(baseURL: string) {
  const first = await seedSector(baseURL)
  const second = await seedSector(baseURL)
  const { id } = unique()
  const names = {
    filaA: `${id} A Fila A`,
    filaB: `${id} A Fila B`,
    filaSem: `${id} A Fila Sem`,
    atendA: `${id} A Atend A`,
    atendB: `${id} A Atend B`,
    atendSem: `${id} A Atend Sem`,
    pendA: `${id} A Pend`,
    outFilaA: `${id} B Fila A`,
    outFilaB: `${id} B Fila B`,
    outAtendA: `${id} B Atend A`,
    outAtendB: `${id} B Atend B`,
    outPend: `${id} B Pend`,
  }
  const phone = () => livePhone()
  const firstContacts = [
    { name: names.filaA, phone: phone(), organization: 0, sector: first.sector.id },
    { name: names.filaB, phone: phone(), organization: 1, sector: first.sector.id },
    { name: names.atendA, phone: phone(), organization: 0, sector: first.sector.id },
    { name: names.atendB, phone: phone(), organization: 1, sector: first.sector.id },
    { name: names.pendA, phone: phone(), organization: 0, sector: first.sector.id },
  ]
  const secondContacts = [
    { name: names.outFilaA, phone: phone(), organization: 0, sector: second.sector.id },
    { name: names.outFilaB, phone: phone(), organization: 1, sector: second.sector.id },
    { name: names.outAtendA, phone: phone(), organization: 0, sector: second.sector.id },
    { name: names.outAtendB, phone: phone(), organization: 1, sector: second.sector.id },
    { name: names.outPend, phone: phone(), organization: 1, sector: second.sector.id },
  ]
  const organizations = await seedDirectory(
    baseURL,
    [{ name: `Órgão A ${id}` }, { name: `Órgão B ${id}` }],
    [...firstContacts, ...secondContacts],
  )
  const orglessPhones = [phone(), phone()]
  const agent2 = await createAgent(baseURL, first.sector.id, `Segundo ${id}`)
  const agent1Name = agentDisplayName(first.agent)
  const outAgentName = agentDisplayName(second.agent)

  await receiveContacts(baseURL, first.sector.id, firstContacts)
  await receiveContacts(baseURL, second.sector.id, secondContacts)
  await receiveContacts(baseURL, first.sector.id, [
    { phone: orglessPhones[0], name: names.filaSem },
    { phone: orglessPhones[1], name: names.atendSem },
  ])

  const firstApi = await agentApi(baseURL, first.agent)
  await assignQueued(firstApi, first.sector.id, names.atendA)
  await assignQueued(firstApi, first.sector.id, names.atendSem)
  const pending = await assignQueued(firstApi, first.sector.id, names.pendA)
  ok(await firstApi.post(`/api/tickets/${pending.id}/pending`, { data: { reason: 'Aguardando' } }))
  await firstApi.dispose()

  const secondAgentApi = await agentApi(baseURL, agent2.email)
  await assignQueued(secondAgentApi, first.sector.id, names.atendB)
  await secondAgentApi.dispose()

  const outApi = await agentApi(baseURL, second.agent)
  await assignQueued(outApi, second.sector.id, names.outAtendA)
  await assignQueued(outApi, second.sector.id, names.outAtendB)
  const outPending = await assignQueued(outApi, second.sector.id, names.outPend)
  ok(await outApi.post(`/api/tickets/${outPending.id}/pending`, { data: { reason: 'Aguardando' } }))
  await outApi.dispose()

  return {
    id,
    first,
    second,
    names,
    organizations,
    agent1Name,
    agent2Name: agent2.name,
    outAgentName,
  }
}

test('as abas ao vivo do administrador não seguem Setor, Responsável, Órgão nem a busca da tabela', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(120_000)
  const h = await seedLiveFilters(baseURL!)
  const urls = await scopeAdminLive(page, new Set([h.first.sector.id, h.second.sector.id]))
  await openList(page, admin.email, admin.password)
  const block = liveBlock(page)
  await expect(block).toBeVisible()

  const counts = async () => {
    await expect(page.getByRole('tab', { name: /^Fila \(5\)$/ })).toBeVisible()
    await expect(page.getByRole('tab', { name: /^Em atendimento \(5\)$/ })).toBeVisible()
    await expect(page.getByRole('tab', { name: /^Pendentes \(2\)$/ })).toBeVisible()
  }
  const checkRows = async () => {
    await page.getByRole('tab', { name: /^Fila/ }).click()
    await expect(liveRows(page, h.names.filaA)).toContainText(h.first.sector.name)
    await expect(liveRows(page, h.names.filaSem)).toContainText(h.first.sector.name)
    await expect(liveRows(page, h.names.outFilaA)).toContainText(h.second.sector.name)
    await page.getByRole('tab', { name: /^Em atendimento/ }).click()
    await expect(liveRows(page, h.names.atendA)).toContainText(h.first.sector.name)
    await expect(liveRows(page, h.names.atendSem)).toContainText(h.first.sector.name)
    await expect(liveRows(page, h.names.outAtendA)).toContainText(h.second.sector.name)
    await page.getByRole('tab', { name: /^Pendentes/ }).click()
    await expect(liveRows(page, h.names.pendA)).toContainText(h.first.sector.name)
    await expect(liveRows(page, h.names.outPend)).toContainText(h.second.sector.name)
    await page.getByRole('tab', { name: /^Fila/ }).click()
  }

  await counts()
  await checkRows()

  await chooseFilter(page, 'Setor', [h.first.sector.name])
  await expect(page).toHaveURL(new RegExp(`setor=${h.first.sector.id}`))
  await counts()
  await checkRows()

  await closedTable(page).getByRole('button', { name: 'Setor', exact: true }).click()
  await page.getByRole('checkbox', { name: h.second.sector.name, exact: true }).click()
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect
    .poll(() => new URL(page.url()).searchParams.get('setor'))
    .toBe(`${h.first.sector.id},${h.second.sector.id}`)
  await counts()
  await checkRows()

  await page.getByRole('button', { name: 'Remover filtro Setor' }).click()
  await counts()
  await checkRows()

  await chooseFilter(page, 'Órgão', [h.organizations[0].name])
  await counts()
  await checkRows()

  await closedTable(page).getByRole('button', { name: 'Órgão', exact: true }).click()
  await page.getByRole('searchbox', { name: 'Buscar valor de Órgão' }).fill(h.organizations[1].name)
  await page.getByRole('checkbox', { name: h.organizations[1].name, exact: true }).click()
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await counts()
  await page.getByRole('button', { name: 'Remover filtro Órgão' }).click()
  await counts()

  await chooseFilter(page, 'Setor', [h.first.sector.name])
  await chooseFilter(page, 'Responsável', [h.agent1Name])
  await counts()
  await checkRows()

  await closedTable(page).getByRole('button', { name: 'Responsável', exact: true }).click()
  await page.getByRole('checkbox', { name: h.agent2Name, exact: true }).click()
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await counts()
  await checkRows()

  const search = page.getByRole('searchbox', { name: 'Buscar chamados' })
  await search.fill('NAO EXISTE')
  await counts()
  await checkRows()
  await search.fill('')

  for (const url of [...urls.tickets, ...urls.pending]) {
    expect(url).not.toContain('sectorId=')
    expect(url).not.toContain('assigneeId=')
    expect(url).not.toContain('organizationId=')
  }
})

test('os demais filtros da tabela e a busca não mudam as abas ao vivo', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(90_000)
  const { sector, agent } = await seedSector(baseURL!)
  const { id } = unique()
  const names = [`${id} Fila`, `${id} Atend`, `${id} Pend`]
  await sendToSector(baseURL!, sector.id, names)
  const api = await agentApi(baseURL!, agent)
  await assignQueued(api, sector.id, names[1])
  await markPendingTicket(api, sector.id, names[2], 'Aguardando')
  await api.dispose()

  const counts = async () => {
    await expect(page.getByRole('tab', { name: /^Fila \(1\)$/ })).toBeVisible()
    await expect(page.getByRole('tab', { name: /^Em atendimento \(1\)$/ })).toBeVisible()
    await expect(page.getByRole('tab', { name: /^Pendentes \(1\)$/ })).toBeVisible()
  }

  await openList(page, agent, userPassword)
  await counts()

  const search = page.getByRole('searchbox', { name: 'Buscar chamados' })
  await search.fill('NAO EXISTE')
  await counts()
  await search.fill('')
  await counts()

  await closedTable(page).getByRole('button', { name: 'Protocolo', exact: true }).click()
  await page.getByLabel('Contém').fill('ZZZ')
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect(page).toHaveURL(/protocolo=ZZZ/)
  await counts()

  await closedTable(page).getByRole('button', { name: 'Contato', exact: true }).click()
  await page.getByLabel('Contém').fill('ZZZ')
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect(page).toHaveURL(/contato=ZZZ/)
  await counts()

  await chooseFilter(page, 'Situação', ['Encerrado'])
  await expect(page).toHaveURL(/situacao=resolved/)
  await counts()

  await page.goto(
    '/atendimentos?protocolo=ZZZ&contato=ZZZ&modulo=NAOExiste&assunto=ZZZ&status-legado=notSent&busca=ZZZ',
  )
  await expect(page).toHaveURL(/modulo=NAOExiste/)
  await counts()

  await page.goto('/atendimentos?periodo=datas&de=2026-12-10&ate=2026-12-01')
  await expect(page.getByRole('alert').filter({ hasText: 'Período invertido' })).toBeVisible()
  await counts()
})

test('mudar filtros da tabela não mexe nas páginas das abas ao vivo', async ({ page, baseURL }) => {
  test.setTimeout(150_000)
  const first = await seedSector(baseURL!)
  const { id } = unique()
  const fila = Array.from({ length: 7 }, (_, index) => `${id} Fila ${index + 1}`)
  const atend = Array.from({ length: 6 }, (_, index) => `${id} Atend ${index + 1}`)
  const contacts = [...fila, ...atend].map((name) => ({
    name,
    phone: livePhone(),
    organization: 0,
    sector: first.sector.id,
  }))
  const [organization] = await seedDirectory(baseURL!, [{ name: `Órgão ${id}` }], contacts)
  await receiveContacts(baseURL!, first.sector.id, contacts)
  const api = await agentApi(baseURL!, first.agent)
  for (const name of [...fila, ...atend]) {
    const ticket = await queued(api, first.sector.id, name)
    if (name.startsWith(`${id} Atend`)) {
      ok(await api.post(`/api/tickets/${ticket.id}/assign`))
    }
  }
  await api.dispose()

  await scopeAdminLive(page, new Set([first.sector.id]))
  await openList(page, admin.email, admin.password)
  await expect(page.getByRole('tab', { name: /^Fila \(7\)$/ })).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Em atendimento \(6\)$/ })).toBeVisible()

  const openPages = async () => {
    await page.getByRole('tab', { name: /^Fila/ }).click()
    await page
      .getByRole('tabpanel', { name: /^Fila/ })
      .getByRole('button', { name: 'Próxima' })
      .click()
    await expect(page).toHaveURL(/paginaFila=2/)
    await page.getByRole('tab', { name: /^Em atendimento/ }).click()
    await page
      .getByRole('tabpanel', { name: /^Em atendimento/ })
      .getByRole('button', { name: 'Próxima' })
      .click()
    await expect(page).toHaveURL(/paginaAtendimento=2/)
  }
  const expectPagesKept = async () => {
    await expect(page).toHaveURL(/paginaFila=2/)
    await expect(page).toHaveURL(/paginaAtendimento=2/)
  }

  await openPages()
  const search = page.getByRole('searchbox', { name: 'Buscar chamados' })
  await search.fill('NAO EXISTE')
  await expectPagesKept()
  await search.fill('')
  await expectPagesKept()

  await chooseFilter(page, 'Situação', ['Encerrado'])
  await expectPagesKept()

  await page.getByRole('button', { name: 'Limpar filtros' }).click()
  await expectPagesKept()

  await chooseFilter(page, 'Setor', [first.sector.name])
  await expectPagesKept()
  await expect(page.getByRole('tab', { name: /^Fila \(7\)$/ })).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Em atendimento \(6\)$/ })).toBeVisible()

  await chooseFilter(page, 'Responsável', [agentDisplayName(first.agent)])
  await expectPagesKept()

  await page.getByRole('button', { name: 'Remover filtro Responsável' }).click()
  await expectPagesKept()

  await chooseFilter(page, 'Órgão', [organization.name])
  await expectPagesKept()

  await page.getByRole('button', { name: 'Remover filtro Órgão' }).click()
  await expectPagesKept()

  await closedTable(page).getByRole('button', { name: 'Setor', exact: true }).click()
  await page.getByRole('button', { name: 'Limpar', exact: true }).click()
  await expectPagesKept()

  await chooseFilter(page, 'Setor', [first.sector.name])
  await page.getByRole('button', { name: 'Limpar filtros' }).click()
  await expectPagesKept()

  await chooseFilter(page, 'Setor', [first.sector.name])
  await page.goto(
    `/atendimentos?setor=${first.sector.id}&aba=pendentes&paginaFila=2&paginaAtendimento=2`,
  )
  await expect(page.getByRole('tab', { name: /^Pendentes/ })).toHaveAttribute(
    'aria-selected',
    'true',
  )
  await liveBlock(page).getByRole('button', { name: 'Recolher Ao vivo' }).click()
  await expect(liveBlock(page).getByRole('button', { name: 'Abrir Ao vivo' })).toBeVisible()
  await page.getByRole('button', { name: 'Remover filtro Setor' }).click()
  await expectPagesKept()
  await liveBlock(page).getByRole('button', { name: 'Abrir Ao vivo' }).click()
  await page.getByRole('tab', { name: /^Fila/ }).click()
  await expect(
    page
      .getByRole('tabpanel', { name: /^Fila/ })
      .locator('tbody tr')
      .filter({ hasText: `${id} Fila` }),
  ).toHaveCount(2)
})

test('as abas ao vivo do supervisor e do atendente mostram sempre o próprio setor e não seguem Responsável nem Órgão', async ({
  page,
  baseURL,
}) => {
  test.setTimeout(180_000)
  const h = await seedLiveFilters(baseURL!)
  const urls = { tickets: [] as string[], pending: [] as string[] }
  await page.route('**/api/dashboard/tickets**', async (route) => {
    urls.tickets.push(route.request().url())
    await route.continue()
  })
  await page.route('**/api/dashboard/pending**', async (route) => {
    urls.pending.push(route.request().url())
    await route.continue()
  })

  const checkRole = async (email: string) => {
    urls.tickets.length = 0
    urls.pending.length = 0
    await openList(page, email, userPassword)
    const counts = async () => {
      await expect(page.getByRole('tab', { name: /^Fila \(3\)$/ })).toBeVisible()
      await expect(page.getByRole('tab', { name: /^Em atendimento \(3\)$/ })).toBeVisible()
      await expect(page.getByRole('tab', { name: /^Pendentes \(1\)$/ })).toBeVisible()
    }
    const checkRows = async () => {
      await page.getByRole('tab', { name: /^Fila/ }).click()
      await expect(livePanel(page).getByText(h.names.filaA).filter({ visible: true })).toBeVisible()
      await expect(livePanel(page).getByText(h.names.filaB).filter({ visible: true })).toBeVisible()
      await expect(
        livePanel(page).getByText(h.names.filaSem).filter({ visible: true }),
      ).toBeVisible()
      await expect(livePanel(page).getByText(h.names.outFilaA)).toHaveCount(0)
      await page.getByRole('tab', { name: /^Em atendimento/ }).click()
      await expect(
        livePanel(page).getByText(h.names.atendA).filter({ visible: true }),
      ).toBeVisible()
      await expect(
        livePanel(page).getByText(h.names.atendB).filter({ visible: true }),
      ).toBeVisible()
      await expect(
        livePanel(page).getByText(h.names.atendSem).filter({ visible: true }),
      ).toBeVisible()
      await expect(livePanel(page).getByText(h.names.outAtendA)).toHaveCount(0)
      await page.getByRole('tab', { name: /^Pendentes/ }).click()
      await expect(livePanel(page).getByText(h.names.pendA).filter({ visible: true })).toBeVisible()
      await expect(livePanel(page).getByText(h.names.outPend)).toHaveCount(0)
      await page.getByRole('tab', { name: /^Fila/ }).click()
    }

    await counts()
    await checkRows()

    await chooseFilter(page, 'Responsável', [h.agent2Name])
    await counts()
    await checkRows()
    await page.getByRole('button', { name: 'Remover filtro Responsável' }).click()
    await counts()

    await chooseFilter(page, 'Órgão', [h.organizations[1].name])
    await counts()
    await checkRows()

    for (const url of [...urls.tickets, ...urls.pending]) {
      expect(url).not.toContain('sectorId=')
      expect(url).not.toContain('assigneeId=')
      expect(url).not.toContain('organizationId=')
    }
    await clearSession(page)
  }

  await checkRole(h.first.supervisor)
  await checkRole(h.first.agent)
})

test('Atendimentos mostra só o título no cabeçalho e a barra entre o Ao vivo e a tabela', async ({
  page,
  baseURL,
}) => {
  const { sector } = await seedClosedTicket(baseURL!)
  await openList(page, admin.email, admin.password)
  await page.goto(`/atendimentos?setor=${sector.id}`)
  const heading = page.getByRole('heading', { name: 'Atendimentos', exact: true })
  await expect(heading).toBeVisible()
  const header = heading.locator('xpath=ancestor::header')
  expect((await header.innerText()).trim()).toBe('Atendimentos')

  await expect(page.getByRole('button', { name: 'Novo atendimento' })).toHaveCount(0)
  const register = page.getByRole('button', { name: 'Registrar atendimento', exact: true })
  await expect(register).toBeVisible()
  const search = page.getByRole('searchbox', { name: 'Buscar chamados' })
  const tag = page.locator('[data-filter-tag="setor"]')
  await expect(tag).toBeVisible()
  const clear = page.getByRole('button', { name: 'Limpar filtros' }).first()
  await expect(clear).toBeVisible()

  const block = liveBlock(page)
  const searchBox = (await search.boundingBox())!
  const registerBox = (await register.boundingBox())!
  const tagBox = (await tag.boundingBox())!
  const clearBox = (await clear.boundingBox())!
  const blockBox = (await block.boundingBox())!
  const tableBox = (await closedTable(page).boundingBox())!
  expect(searchBox.y).toBeGreaterThanOrEqual(blockBox.y + blockBox.height)
  expect(registerBox.y).toBeGreaterThanOrEqual(blockBox.y + blockBox.height)
  expect(tagBox.y).toBeGreaterThanOrEqual(searchBox.y + searchBox.height)
  expect(tagBox.y).toBeGreaterThanOrEqual(registerBox.y + registerBox.height)
  expect(clearBox.y).toBeGreaterThanOrEqual(searchBox.y + searchBox.height)
  expect(tableBox.y).toBeGreaterThanOrEqual(searchBox.y + searchBox.height)
  expect(tableBox.y).toBeGreaterThanOrEqual(tagBox.y + tagBox.height)
  expect(tableBox.y).toBeGreaterThanOrEqual(clearBox.y + clearBox.height)
  expect(tableBox.y).toBeGreaterThanOrEqual(registerBox.y + registerBox.height)

  await register.click()
  await expect(page.getByRole('dialog', { name: 'Registrar atendimento avulso' })).toBeVisible()
})

test('o administrador filtra o Ao vivo por setor, guarda a escolha e volta as abas à página 1', async ({
  page,
  baseURL,
}) => {
  const first = await seedSector(baseURL!)
  const second = await seedSector(baseURL!)
  const { id } = unique()
  const filaFirst = Array.from({ length: 6 }, (_, index) => `Fila A ${id} ${index + 1}`)
  const filaSecond = Array.from({ length: 6 }, (_, index) => `Fila B ${id} ${index + 1}`)
  await sendToSector(baseURL!, first.sector.id, [...filaFirst, `Atend A ${id}`, `Pend A ${id}`])
  await sendToSector(baseURL!, second.sector.id, [...filaSecond, `Atend B ${id}`, `Pend B ${id}`])
  for (const [sector, list] of [
    [first, ['Atend A', 'Pend A']],
    [second, ['Atend B', 'Pend B']],
  ] as const) {
    const api = await agentApi(baseURL!, sector.agent)
    await assignQueued(api, sector.sector.id, `${list[0]} ${id}`)
    await markPendingTicket(api, sector.sector.id, `${list[1]} ${id}`, 'Motivo pendente')
    await api.dispose()
  }

  const allowed = [first.sector.id, second.sector.id]
  const scopeToSeededSectors = async (route: Route) => {
    const url = new URL(route.request().url())
    if (!url.searchParams.has('sectorId')) {
      for (const sectorId of allowed) {
        url.searchParams.append('sectorId', String(sectorId))
      }
    }
    await route.continue({ url: url.toString() })
  }
  await page.route('**/api/dashboard/tickets**', scopeToSeededSectors)
  await page.route('**/api/dashboard/pending**', scopeToSeededSectors)
  await openList(page, admin.email, admin.password)
  await page.goto('/atendimentos?aba=fila&paginaFila=2&paginaAtendimento=2&paginaPendentes=2')
  const selector = page.getByRole('combobox', { name: 'Setor do Ao vivo', exact: true })
  await expect(selector).toContainText('Todos os setores')
  await expect(page.getByRole('tab', { name: /^Fila \(12\)$/ })).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Em atendimento \(2\)$/ })).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Pendentes \(2\)$/ })).toBeVisible()

  const address = page.url()
  await selector.click()
  await page.getByRole('option', { name: first.sector.name, exact: true }).click()
  await expect(selector).toContainText(first.sector.name)
  expect(page.url()).not.toBe(address)
  expect(page.url()).not.toMatch(/paginaFila=|paginaAtendimento=|paginaPendentes=/)
  expect(page.url()).not.toMatch(/setor=|sectorId=/)
  await expect(page.getByRole('tab', { name: /^Fila \(6\)$/ })).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Em atendimento \(1\)$/ })).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Pendentes \(1\)$/ })).toBeVisible()
  await expect(liveRows(page, `Fila A ${id}`)).toHaveCount(5)
  await expect(livePanel(page).getByText(`Fila B ${id}`)).toHaveCount(0)
  await expect(livePanel(page).getByText(first.sector.name)).toHaveCount(0)

  await page.getByRole('tab', { name: /^Em atendimento/ }).click()
  await expect(livePanel(page).getByText(`Atend A ${id}`).filter({ visible: true })).toBeVisible()
  await expect(livePanel(page).getByText(`Atend B ${id}`)).toHaveCount(0)
  await expect(livePanel(page).getByText(first.sector.name)).toHaveCount(0)
  await page.getByRole('tab', { name: /^Pendentes/ }).click()
  await expect(livePanel(page).getByText(`Pend A ${id}`).filter({ visible: true })).toBeVisible()
  await expect(livePanel(page).getByText(`Pend B ${id}`)).toHaveCount(0)
  await expect(livePanel(page).getByText(first.sector.name)).toHaveCount(0)

  await page.reload()
  await expect(page.getByRole('combobox', { name: 'Setor do Ao vivo', exact: true })).toContainText(
    first.sector.name,
  )
  await expect(page.getByRole('tab', { name: /^Fila \(6\)$/ })).toBeVisible()
  await page.getByRole('tab', { name: /^Em atendimento/ }).click()
  await expect(livePanel(page).getByText(`Atend A ${id}`).filter({ visible: true })).toBeVisible()
  await expect(livePanel(page).getByText(`Atend B ${id}`)).toHaveCount(0)

  await page.getByRole('link', { name: 'Contatos', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Contatos' })).toBeVisible()
  await page.getByRole('link', { name: 'Atendimentos', exact: true }).click()
  await expect(page.getByRole('combobox', { name: 'Setor do Ao vivo', exact: true })).toContainText(
    first.sector.name,
  )
  await expect(page.getByRole('tab', { name: /^Fila \(6\)$/ })).toBeVisible()
  await expect(page.url()).not.toContain('setor=')
})

test('sem acesso ao armazenamento, o setor do Ao vivo vale até recarregar', async ({
  page,
  baseURL,
}) => {
  await page.addInitScript(() => {
    const blocked = () => {
      throw new DOMException('Armazenamento indisponível', 'SecurityError')
    }
    Storage.prototype.getItem = blocked
    Storage.prototype.setItem = blocked
    Storage.prototype.removeItem = blocked
  })
  const first = await seedSector(baseURL!)
  const second = await seedSector(baseURL!)
  const { id } = unique()
  await sendToSector(baseURL!, first.sector.id, [`Fila A ${id}`])
  await sendToSector(baseURL!, second.sector.id, [`Fila B ${id}`])
  const allowed = [first.sector.id, second.sector.id]
  await page.route('**/api/dashboard/tickets**', async (route) => {
    const url = new URL(route.request().url())
    if (!url.searchParams.has('sectorId')) {
      for (const sectorId of allowed) url.searchParams.append('sectorId', String(sectorId))
    }
    await route.continue({ url: url.toString() })
  })
  await openList(page, admin.email, admin.password)
  const selector = page.getByRole('combobox', { name: 'Setor do Ao vivo', exact: true })
  await selector.click()
  await page.getByRole('option', { name: first.sector.name, exact: true }).click()
  await expect(page.getByRole('tab', { name: /^Fila \(1\)$/ })).toBeVisible()
  await expect(livePanel(page).getByText(`Fila B ${id}`)).toHaveCount(0)

  await page.getByRole('link', { name: 'Contatos', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Contatos' })).toBeVisible()
  await page.getByRole('link', { name: 'Atendimentos', exact: true }).click()
  await expect(page.getByRole('combobox', { name: 'Setor do Ao vivo', exact: true })).toContainText(
    first.sector.name,
  )

  await page.reload()
  await expect(page.getByRole('combobox', { name: 'Setor do Ao vivo', exact: true })).toContainText(
    'Todos os setores',
  )
  await expect(page.getByRole('tab', { name: /^Fila \(2\)$/ })).toBeVisible()
})

test('a coluna Classificação mostra o nome, inclusive desativada, filtra várias com Sem classificação e ordena', async ({
  page,
  baseURL,
}) => {
  const h = await seedClassifiedHistory(baseURL!)
  await openList(page, h.origin.agent, userPassword)
  const column = (name: string) => closedTable(page).getByRole('button', { name, exact: true })
  const apply = () => page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  const rowOf = (name: string) => bodyRows(page).filter({ hasText: name })

  await expect(closedTable(page).getByRole('columnheader', { name: 'Classificação' })).toBeVisible()
  await expect(bodyRows(page)).toHaveCount(4)
  await expect(rowOf(h.people[0].name)).toContainText(h.names.erros)

  await column('Classificação').click()
  await expect(page.getByRole('checkbox', { name: 'Sem classificação' })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: h.names.erros })).toBeVisible()
  const search = page.getByRole('searchbox', { name: 'Buscar valor de Classificação' })
  await search.fill('duv')
  await expect(page.getByRole('checkbox', { name: h.names.duvidas })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: h.names.erros })).toHaveCount(0)
  await search.fill('')
  await page.getByRole('checkbox', { name: h.names.abertura }).click()
  await page.getByRole('checkbox', { name: h.names.erros }).click()
  await expect(page).not.toHaveURL(/classificacao/)
  await apply()
  await expect
    .poll(() =>
      page.evaluate(() => new URLSearchParams(window.location.search).get('classificacao')),
    )
    .toBe(`${h.ids.abertura},${h.ids.erros}`)
  await expect(page.getByText(`Classificação: ${h.names.abertura}, ${h.names.erros}`)).toBeVisible()
  await expect(bodyRows(page)).toHaveCount(2)
  await expect(rowOf(h.people[1].name)).toContainText(h.names.abertura)
  await expect(rowOf(h.people[0].name)).toContainText(h.names.erros)
  await page.reload()
  await expect(page).toHaveURL(/classificacao=/)
  await expect(bodyRows(page)).toHaveCount(2)
  await page.getByRole('button', { name: 'Remover filtro Classificação' }).click()
  await expect(page).not.toHaveURL(/classificacao/)
  await expect(bodyRows(page)).toHaveCount(4)

  await page.goto('/atendimentos?pagina=2')
  await column('Classificação').click()
  await page.getByRole('checkbox', { name: 'Sem classificação' }).click()
  await apply()
  await expect(page).toHaveURL(/classificacao=none/)
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(bodyRows(page)).toHaveCount(2)
  await expect(bodyRows(page).first()).toContainText(h.people[3].name)
  const generalSearch = page.getByRole('searchbox', { name: 'Buscar chamados' })
  await generalSearch.fill('ninguém')
  await expect(page.getByText('Nenhum chamado encontrado.')).toBeVisible()
  await expect(column('Classificação')).toBeVisible()
  await generalSearch.fill(h.people[3].name)
  await expect(bodyRows(page)).toHaveCount(1)
  await generalSearch.fill('')
  await page.getByRole('button', { name: 'Remover filtro Classificação' }).click()
  await expect(bodyRows(page)).toHaveCount(4)

  await column('Classificação').click()
  await page.getByRole('radio', { name: 'Crescente', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/ordem=classificacao/)
  await expect(page.getByRole('columnheader', { name: 'Classificação' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
  for (const [index, name] of [
    h.people[1].name,
    h.people[0].name,
    h.people[2].name,
    h.people[3].name,
  ].entries()) {
    await expect(bodyRows(page).nth(index)).toContainText(name)
  }
  await column('Classificação').click()
  await page.getByRole('radio', { name: 'Decrescente', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/ordem=classificacao/)
  await expect(page).toHaveURL(/direcao=desc/)
  for (const [index, name] of [
    h.people[0].name,
    h.people[1].name,
    h.people[3].name,
    h.people[2].name,
  ].entries()) {
    await expect(bodyRows(page).nth(index)).toContainText(name)
  }
  await h.firstApi.dispose()
  await h.secondApi.dispose()
})

test('no celular a Classificação vira parte do cartão e o filtro fica no painel Filtros', async ({
  page,
  baseURL,
}) => {
  const h = await seedClassifiedHistory(baseURL!)
  await openList(page, h.origin.agent, userPassword)
  await page.setViewportSize({ width: 390, height: 844 })
  const cards = page.getByRole('list', { name: 'Atendimentos' })
  await expect(cards.getByRole('listitem')).toHaveCount(4)
  const rita = cards.getByRole('listitem').filter({ hasText: h.people[0].name })
  await expect(rita).toContainText(`Classificação: ${h.names.erros}`)
  await expect(page.getByRole('table')).toHaveCount(0)

  await page.getByRole('button', { name: /^Filtros/ }).click()
  const panel = page.getByRole('dialog', { name: 'Filtros' })
  await expect(panel).toBeVisible()
  await panel.getByRole('button', { name: 'Classificação', exact: true }).click()
  await expect(panel.getByRole('checkbox', { name: 'Sem classificação' })).toBeVisible()
  await expect(panel.getByRole('checkbox', { name: h.names.erros })).toBeVisible()
  const search = panel.getByRole('searchbox', { name: 'Buscar valor de Classificação' })
  await search.fill('duv')
  await expect(panel.getByRole('checkbox', { name: h.names.duvidas })).toBeVisible()
  await expect(panel.getByRole('checkbox', { name: h.names.erros })).toHaveCount(0)
  await search.fill('')
  await panel.getByRole('checkbox', { name: 'Sem classificação' }).click()
  await panel.getByRole('button', { name: 'Aplicar' }).click()
  await expect(panel).toHaveCount(0)
  await expect(page).toHaveURL(/classificacao=none/)
  await expect(cards.getByRole('listitem')).toHaveCount(2)
  await expect(cards.getByRole('listitem').first()).toContainText(h.people[3].name)
  await expect(page.getByText('Classificação: Sem classificação')).toBeVisible()
  await h.firstApi.dispose()
  await h.secondApi.dispose()
})
