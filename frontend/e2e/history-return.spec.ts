import { expect, request } from '@playwright/test'
import {
  admin,
  json,
  ok,
  seedDirectory,
  seedSector,
  signIn,
  test,
  unique,
  userPassword,
} from './fixtures'

async function seedOrganizationHistory(baseURL: string) {
  const { sector, agent } = await seedSector(baseURL)
  const { id } = unique()
  const names = ['Rita', 'Bruno', 'Carla', 'Davi', 'Elisa', 'Fábio'].map((name) => `${name} ${id}`)
  const phones = names.map((_, i) => `55${String(21 + i)}${id}`)
  const [organization] = await seedDirectory(
    baseURL,
    [{ name: `Prefeitura ${id}` }],
    names.map((name, i) => ({ name, phone: phones[i], organization: 0, sector: sector.id })),
  )

  const api = await request.newContext({ baseURL })
  ok(await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } }))
  ok(await api.post(`/api/sectors/${sector.id}/connection`))
  ok(await api.post(`/api/test/messaging/sectors/${sector.id}/pair`))
  const module = await json<{ id: number }>(
    await api.post(`/api/sectors/${sector.id}/modules`, { data: { name: 'Folha' } }),
  )
  for (const [i, phone] of phones.entries()) {
    ok(
      await api.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
        data: { externalMessageId: `E2E-${id}-${i}`, phone, contactName: 'Contato', body: 'Oi' },
      }),
    )
  }
  await api.dispose()

  const agentApi = await request.newContext({ baseURL })
  ok(await agentApi.post('/api/auth/login', { data: { email: agent, password: userPassword } }))
  const tickets = await json<{ id: number; contact: { name: string } }[]>(
    await agentApi.get(`/api/sectors/${sector.id}/tickets`),
  )
  expect(tickets).toHaveLength(names.length)
  for (const ticket of tickets) {
    ok(await agentApi.post(`/api/tickets/${ticket.id}/assign`))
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
  }
  await agentApi.dispose()
  const ticketOf = (name: string) => tickets.find((ticket) => ticket.contact.name === name)!.id
  return {
    agent,
    id,
    rita: names[0],
    bruno: names[1],
    ritaTicket: ticketOf(names[0]),
    brunoTicket: ticketOf(names[1]),
  }
}

test('voltar ao histórico, com um histórico aberto dentro de outro, chega à origem', async ({
  page,
  baseURL,
}) => {
  const { agent, id, rita, bruno, ritaTicket, brunoTicket } = await seedOrganizationHistory(
    baseURL!,
  )
  await signIn(page, agent, userPassword)
  const history = page.getByRole('dialog', { name: 'Histórico' })
  const back = page.getByRole('link', { name: 'Voltar ao histórico' })

  await page.goto(`/contatos?busca=${encodeURIComponent(rita)}`)
  await page.getByRole('button', { name: `Histórico de ${rita}` }).click()
  await expect(history).toContainText(rita)
  await expect(page).toHaveURL(/\/contatos\?.*historico=contact/)
  const origin = page.url()

  await history.getByRole('link').first().click()
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${ritaTicket}$`))
  await expect(back).toBeVisible()

  await page.getByRole('tab', { name: 'Histórico' }).click()
  await page.getByRole('button', { name: 'Ver os 6 chamados' }).click()
  await expect(history).toContainText(`Prefeitura ${id}`)
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${ritaTicket}\\?.*historico=organization`))
  const organizationHistory = page.url()

  await history.getByRole('row').filter({ hasText: bruno }).getByRole('link').click()
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${brunoTicket}$`))
  await expect(back).toBeVisible()

  await back.click()
  await expect(page).toHaveURL(organizationHistory)
  await expect(history).toContainText(`Prefeitura ${id}`)

  await page.keyboard.press('Escape')
  await expect(history).toBeHidden()
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${ritaTicket}$`))
  await back.click()
  await expect(page).toHaveURL(origin)
  await expect(history).toContainText(rita)
})

type ContactHistoryTicket = {
  id: number
  protocol: string
  status: string
  contact: { name: string }
}

async function seedContactHistoryPages(baseURL: string) {
  const { sector, agent } = await seedSector(baseURL)
  const { id, phone } = unique()
  const name = `Histórico ${id}`
  const [organization] = await seedDirectory(
    baseURL,
    [{ name: `Prefeitura ${id}` }],
    [{ name, phone, organization: 0, sector: sector.id }],
  )

  const api = await request.newContext({ baseURL })
  ok(await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } }))
  ok(await api.post(`/api/sectors/${sector.id}/connection`))
  ok(await api.post(`/api/test/messaging/sectors/${sector.id}/pair`))
  const module = await json<{ id: number }>(
    await api.post(`/api/sectors/${sector.id}/modules`, { data: { name: 'Folha' } }),
  )

  const agentApi = await request.newContext({ baseURL })
  ok(await agentApi.post('/api/auth/login', { data: { email: agent, password: userPassword } }))

  const protocols: string[] = []
  for (let index = 0; index < 21; index++) {
    ok(
      await api.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
        data: {
          externalMessageId: `E2E-${id}-${index}`,
          phone,
          contactName: name,
          body: `Mensagem ${index}`,
        },
      }),
    )
    const tickets = await json<ContactHistoryTicket[]>(
      await agentApi.get(`/api/sectors/${sector.id}/tickets`),
    )
    const ticket = tickets.find((item) => item.status === 'queued' && item.contact.name === name)!
    ok(await agentApi.post(`/api/tickets/${ticket.id}/assign`))
    ok(
      await agentApi.post(`/api/tickets/${ticket.id}/close`, {
        data: {
          subject: `Assunto ${index}`,
          resolution: 'Resolvido.',
          moduleIds: [module.id],
          organizationId: organization.id,
        },
      }),
    )
    protocols.push(ticket.protocol)
  }
  await api.dispose()
  await agentApi.dispose()
  return { agent, name, organization, lastProtocol: protocols.at(-1)! }
}

test('janela de Histórico devolve a mesma página e a mesma ordem ao voltar de um chamado', async ({
  page,
  baseURL,
}) => {
  const { agent, name, lastProtocol } = await seedContactHistoryPages(baseURL!)
  await signIn(page, agent, userPassword)
  await page.goto(`/contatos?busca=${encodeURIComponent(name)}`)
  await page.getByRole('button', { name: `Histórico de ${name}` }).click()
  const history = page.getByRole('dialog', { name: 'Histórico' })
  await expect(history.getByText('Página 1 de 2 · 21 chamados')).toBeVisible()

  await history.getByRole('button', { name: 'Protocolo' }).click()
  await expect(page).toHaveURL(/historicoOrdem=protocolo/)
  await history.getByRole('button', { name: 'Página 2' }).click()
  await expect(page).toHaveURL(/historicoPagina=2/)
  await expect(history.getByText('Página 2 de 2 · 21 chamados')).toBeVisible()

  await history.getByRole('link', { name: lastProtocol }).click()
  await expect(page).toHaveURL(/\/atendimentos\/\d+/)
  await page.getByRole('link', { name: 'Voltar ao histórico' }).click()
  await expect(page).toHaveURL(/historicoPagina=2/)
  await expect(page).toHaveURL(/historicoOrdem=protocolo/)
  await expect(history.getByText('Página 2 de 2 · 21 chamados')).toBeVisible()
  await expect(history.getByRole('link', { name: lastProtocol })).toBeVisible()
})

test('página além da última do histórico mostra a última válida e corrige ao navegar', async ({
  page,
  baseURL,
}) => {
  const { agent, name, organization } = await seedContactHistoryPages(baseURL!)
  const api = await request.newContext({ baseURL: baseURL! })
  expect(
    (await api.post('/api/auth/login', { data: { email: agent, password: userPassword } })).ok(),
  ).toBeTruthy()
  const secondPage = (await (
    await api.get(
      `/api/organizations/${organization.id}/tickets?page=2&sort=arrived&direction=desc`,
    )
  ).json()) as { items: { protocol: string }[] }
  await api.dispose()
  expect(secondPage.items).toHaveLength(1)
  const oldestProtocol = secondPage.items[0].protocol

  await signIn(page, agent, userPassword)
  const history = page.getByRole('dialog', { name: 'Histórico' })

  await page.goto(`/contatos?busca=${encodeURIComponent(name)}`)
  await page.getByRole('button', { name: `Histórico de ${name}` }).click()
  await expect(history.getByText('Página 1 de 2 · 21 chamados')).toBeVisible()
  const beyondContact = new URL(page.url())
  beyondContact.searchParams.set('historicoPagina', '9')
  await page.goto(beyondContact.toString())
  await expect(history.getByText('Página 2 de 2 · 21 chamados')).toBeVisible()
  await expect(history.getByRole('link', { name: oldestProtocol })).toBeVisible()
  await expect(page).toHaveURL(/historicoPagina=9/)
  await expect(page).toHaveURL(/historico=contact/)
  expect(new URL(page.url()).searchParams.get('busca')).toBe(name)

  await history.getByRole('button', { name: 'Anterior' }).click()
  await expect(history.getByText('Página 1 de 2 · 21 chamados')).toBeVisible()
  await expect(page).not.toHaveURL(/historicoPagina=/)
  await expect(page).toHaveURL(/historico=contact/)
  expect(new URL(page.url()).searchParams.get('busca')).toBe(name)

  await page.keyboard.press('Escape')
  await expect(history).toBeHidden()
  await page.goto(`/orgaos?busca=${encodeURIComponent(organization.name)}`)
  await page.getByRole('button', { name: `Histórico de ${organization.name}` }).click()
  await expect(history.getByText('Página 1 de 2 · 21 chamados')).toBeVisible()
  const beyondOrganization = new URL(page.url())
  beyondOrganization.searchParams.set('historicoPagina', '9')
  await page.goto(beyondOrganization.toString())
  await expect(history.getByText('Página 2 de 2 · 21 chamados')).toBeVisible()
  await expect(history.getByRole('link', { name: oldestProtocol })).toBeVisible()
  await expect(page).toHaveURL(/historicoPagina=9/)
  await expect(page).toHaveURL(/historico=organization/)

  await history.getByRole('button', { name: 'Anterior' }).click()
  await expect(history.getByText('Página 1 de 2 · 21 chamados')).toBeVisible()
  await expect(page).not.toHaveURL(/historicoPagina=/)
  await expect(page).toHaveURL(/historico=organization/)
})
