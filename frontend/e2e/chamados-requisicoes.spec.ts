import { expect, type Page } from '@playwright/test'
import { admin, login, seedSector, signIn, test, unique, userPassword } from './fixtures'

const queueOf = (page: Page) =>
  page.getByRole('region', { name: 'Fila, pendentes, em atendimento e histórico' })

const isListRequest = (pathname: string) =>
  /^\/api\/(sectors\/\d+\/(tickets|pending-tickets)|tickets\/(queue|pending))$/.test(pathname)

const receive = (page: Page, sectorId: number, contactName: string) =>
  page.request.post(`/api/test/messaging/sectors/${sectorId}/receive`, {
    data: {
      externalMessageId: `E2E-${unique().id}`,
      phone: unique().phone,
      contactName,
      body: 'Olá',
    },
  })

test('Chamados busca a fila e os pendentes com uma requisição cada, qualquer que seja o número de setores', async ({
  page,
  baseURL,
}) => {
  await seedSector(baseURL!)
  await seedSector(baseURL!)
  const lists: string[] = []
  page.on('request', (request) => {
    if (request.method() !== 'GET') return
    const { pathname } = new URL(request.url())
    if (isListRequest(pathname)) lists.push(pathname)
  })
  await page.routeWebSocket(/\/api\/ws$/, () => {})
  await login(page, admin.email, admin.password)
  await expect(page).not.toHaveURL(/\/login$/)
  const queueResponse = page.waitForResponse(
    (response) => new URL(response.url()).pathname === '/api/tickets/queue',
  )
  const pendingResponse = page.waitForResponse(
    (response) => new URL(response.url()).pathname === '/api/tickets/pending',
  )
  await page.goto('/chamados')
  await Promise.all([queueResponse, pendingResponse])
  await expect(page.getByRole('heading', { name: 'Chamados' })).toBeVisible()
  await expect(queueOf(page)).toBeVisible()
  expect(lists).toEqual(['/api/tickets/queue', '/api/tickets/pending'])
})

test('administrador vê na fila o chamado recebido em outro setor sem recarregar a tela', async ({
  page,
  request,
  baseURL,
}) => {
  await seedSector(baseURL!)
  const { sector } = await seedSector(baseURL!)
  await signIn(page, admin.email, admin.password)
  await expect(queueOf(page).getByText('Nenhum chamado esperando.')).toBeVisible()

  const received = await request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
    data: {
      externalMessageId: `E2E-${unique().id}`,
      phone: unique().phone,
      contactName: 'Cliente de outro setor',
      body: 'Olá',
    },
  })
  expect(received.ok()).toBeTruthy()

  const item = queueOf(page).getByRole('listitem').filter({ hasText: 'Cliente de outro setor' })
  await expect(item).toHaveCount(1)
  await expect(item).toContainText('Olá')
})

test('atendente continua vendo só a fila do próprio setor na rota agregada', async ({
  page,
  request,
  baseURL,
}) => {
  const mine = await seedSector(baseURL!)
  const { sector: other } = await seedSector(baseURL!)
  const received = await request.post(`/api/test/messaging/sectors/${other.id}/receive`, {
    data: {
      externalMessageId: `E2E-${unique().id}`,
      phone: unique().phone,
      contactName: 'Cliente de outro setor',
      body: 'Olá',
    },
  })
  expect(received.ok()).toBeTruthy()

  await signIn(page, mine.agent, userPassword)
  await expect(queueOf(page).getByText('Nenhum chamado esperando.')).toBeVisible()
  await expect(queueOf(page).getByRole('listitem')).toHaveCount(0)
})

test('administrador vê a fila agrupada pelo nome do setor, com a chegada dentro de cada um', async ({
  page,
  baseURL,
}) => {
  // O nome manda na ordem: o setor ZZZ recebe primeiro e ainda assim aparece depois do AAA.
  const { sector: later } = await seedSector(baseURL!, `Setor ZZZ ${unique().id}`)
  const { sector: earlier } = await seedSector(baseURL!, `Setor AAA ${unique().id}`)
  await signIn(page, admin.email, admin.password)
  await expect(queueOf(page).getByText('Nenhum chamado esperando.')).toBeVisible()

  expect((await receive(page, later.id, 'Cliente Z')).ok()).toBeTruthy()
  expect((await receive(page, earlier.id, 'Cliente A1')).ok()).toBeTruthy()
  expect((await receive(page, earlier.id, 'Cliente A2')).ok()).toBeTruthy()

  const items = queueOf(page).getByRole('listitem')
  await expect(items).toHaveCount(3)
  await expect(items.nth(0)).toContainText('Cliente A1')
  await expect(items.nth(1)).toContainText('Cliente A2')
  await expect(items.nth(2)).toContainText('Cliente Z')
})
