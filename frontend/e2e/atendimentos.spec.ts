import { readFile } from 'node:fs/promises'
import { type APIRequestContext, expect, type Page, request as apiRequest } from '@playwright/test'
import {
  admin,
  adminApi,
  json,
  login,
  ok,
  seedClosedTicket,
  seedDirectory,
  seedMergedTicket,
  seedSector,
  seedTransferredTicket,
  test,
  unique,
  userPassword,
} from './fixtures'

type Ticket = { id: number; protocol: string; contact: { name: string } }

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

const bodyRows = (page: Page) => page.getByRole('table').locator('tbody').getByRole('row')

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
    page.getByRole('table').getByRole('button', { name: 'Status no legado', exact: true })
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
  await expect(contactHistory).toContainText(h.phone.protocol)
  await expect(contactHistory).toContainText(h.whatsapp.protocol)
  await expect(contactHistory.getByText('Avulso', { exact: true })).toHaveCount(1)
  const organizationHistory = page.getByRole('list', { name: 'Chamados do órgão' })
  await expect(organizationHistory).toContainText(h.phone.protocol)
  await expect(organizationHistory.getByText('Avulso', { exact: true })).toHaveCount(1)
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
  await expect(page.getByText(h.openPerson.name)).toHaveCount(0)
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
  const header = page.getByRole('table').locator('thead')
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
  const column = (name: string) =>
    page.getByRole('table').getByRole('button', { name, exact: true })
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
  const table = page.getByRole('table')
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
  await expect(page.getByRole('table').locator('mark')).toHaveText('boleto')

  await page.getByRole('table').getByText('Mensagem:').click({ force: true })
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
  const table = page.getByRole('table')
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
  const header = (name: string) =>
    page.getByRole('table').getByRole('button', { name, exact: true })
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

  await page.getByRole('table').getByRole('button', { name: 'Contato', exact: true }).click()
  await page.getByRole('radio', { name: 'Crescente', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(bodyRows(page)).toHaveCount(10)

  await page.goto('/atendimentos?pagina=2')
  await expect(page).toHaveURL(/pagina=2$/)
  await page
    .getByRole('table')
    .getByRole('button', { name: 'Status no legado', exact: true })
    .click()
  await page.getByRole('checkbox', { name: 'Não enviado' }).click()
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect(page).not.toHaveURL(/pagina=/)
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
  await page.getByRole('table').getByRole('button', { name: 'Módulos', exact: true }).click()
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

test('administrador vê o setor, e responsável e módulo só abrem depois de escolher um setor', async ({
  page,
  baseURL,
}) => {
  const h = await seedHistory(baseURL!)
  await openList(page, admin.email, admin.password)
  await page.goto('/atendimentos')
  const menu = (name: string) => page.getByRole('table').getByRole('button', { name, exact: true })
  const apply = () => page.getByRole('button', { name: 'Aplicar', exact: true }).click()

  await expect(page.getByRole('table').getByRole('columnheader', { name: 'Setor' })).toBeVisible()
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
  await expect(viewer.getByRole('link', { name: /Baixar/ })).toHaveCount(0)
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

  await page.getByRole('table').getByRole('button', { name: 'Assunto', exact: true }).click()
  await expect(page.getByRole('checkbox')).toHaveCount(0)
  await expect(page.getByText('Nenhum valor encontrado.')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('searchbox', { name: 'Buscar valor de Assunto' })).toHaveCount(0)
  await page.getByRole('table').getByRole('button', { name: 'Módulos', exact: true }).click()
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
  const column = (name: string) =>
    page.getByRole('table').getByRole('button', { name, exact: true })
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
  const column = (name: string) =>
    page.getByRole('table').getByRole('button', { name, exact: true })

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
