import { expect, request as apiRequest, type Page } from '@playwright/test'
import {
  adminApi,
  json,
  ok,
  seedDirectory,
  seedSector,
  signIn,
  test,
  unique,
  userPassword,
} from './fixtures'

// A janela do × da Fila (#683, spec #681): mesclar o chamado novo no último atendimento encerrado
// do mesmo contato, setor e canal WhatsApp, ou cancelar com o motivo opcional da #395. O cartão
// mostra a situação do único lançamento do destino no lugar do resumo por estado do protótipo.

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

const sheetOf = (page: Page) => page.getByRole('dialog', { name: 'Mesclar com o último encerrado' })

// Um contato cadastrado com um atendimento encerrado e um chamado novo na fila, do mesmo setor e
// canal: é o caso que a janela do × resolve. O encerrado é da atendente do teste, com um módulo e
// um órgão, e o chamado novo chega depois dele.
async function seedClosedThenQueued(baseURL: string) {
  const { sector, agent, supervisor } = await seedSector(baseURL)
  const { id, phone } = unique()
  const contact = `Cliente ${id}`
  const [organization] = await seedDirectory(
    baseURL,
    [{ name: `Prefeitura ${id}` }],
    [{ name: contact, phone, organization: 0, sector: sector.id }],
  )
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

  await receive('Preciso da segunda via do contracheque')
  const closed = await queued()
  ok(await api.post(`/api/tickets/${closed.id}/assign`))
  ok(
    await api.post(`/api/tickets/${closed.id}/close`, {
      data: {
        subject: 'Segunda via do contracheque',
        resolution: 'Enviada por e-mail.',
        moduleIds: [module.id],
        organizationId: organization.id,
      },
    }),
  )
  await receive('Deu certo, obrigado! Só preciso confirmar uma coisa.')
  const newTicket = await queued()
  await api.dispose()
  return { sector, agent, supervisor, contact, phone, module, organization, closed, newTicket }
}

type Seed = Awaited<ReturnType<typeof seedClosedThenQueued>>

// A listagem de destinos com a situação do lançamento do encerrado do teste, para a tela mostrar
// Lançado, Erro, Enviando e um segundo encerrado sem tocar na fila real do 4R dos testes.
type MockLaunch = {
  status: string
  legacyNumber?: string | null
  launchedAt?: string | null
  errorReason?: string | null
}

function targetJSON(seed: Seed, launch: MockLaunch = { status: 'pending' }) {
  return {
    id: seed.closed.id,
    protocol: seed.closed.protocol,
    closedAt: new Date().toISOString(),
    subject: 'Segunda via do contracheque',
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

// Uma mensagem nova no setor faz o aviso em tempo real recarregar a janela aberta, como quando
// outro atendimento é encerrado (#683).
async function ticketEvent(baseURL: string, seed: Seed) {
  const api = await apiRequest.newContext({ baseURL })
  ok(
    await api.post(`/api/test/messaging/sectors/${seed.sector.id}/receive`, {
      data: {
        externalMessageId: `E2E-${unique().id}`,
        phone: seed.phone,
        contactName: seed.contact,
        body: 'Mais uma mensagem',
      },
    }),
  )
  await api.dispose()
}

test('a janela mostra o último encerrado e a mesclagem leva a conversa para ele', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedThenQueued(baseURL!)
  await signIn(page, seed.agent, userPassword)
  const queue = page.getByRole('region', { name: 'Fila, pendentes, assuntos e histórico' })
  await queue.getByRole('button', { name: `Cancelar chamado de ${seed.contact}` }).click()

  const sheet = sheetOf(page)
  await expect(sheet).toBeVisible()
  await expect(sheet).toContainText('Último encerrado')
  await expect(sheet).toContainText(seed.closed.protocol)
  await expect(sheet).toContainText('Segunda via do contracheque')
  await expect(sheet).toContainText(seed.module.name)
  await expect(sheet).toContainText(agentNameOf(seed.agent))
  // Sem lançamento no legado, o chip diz Sem lançamento.
  await expect(sheet.getByText('Sem lançamento')).toBeVisible()
  await expect(sheet).toContainText(`A conversa deste chamado passa para o ${seed.closed.protocol}`)
  await expect(sheet).toContainText('A mesclagem não pode ser desfeita.')

  await sheet.getByRole('button', { name: 'Mesclar com este atendimento' }).click()
  await expect(page.getByText('Chamado mesclado', { exact: true })).toBeVisible()

  // A ficha do destino abre, com a conversa do chamado novo incorporada e o encerramento intacto.
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${seed.closed.id}$`))
  const details = page.getByRole('region', { name: 'Atendimento', exact: true })
  await expect(details).toContainText('Encerrado')
  await expect(details).toContainText('Segunda via do contracheque')
  await expect(page.getByText('Deu certo, obrigado! Só preciso confirmar uma coisa.')).toBeVisible()

  // O chamado novo some da fila.
  await page.goto('/chamados')
  await expect(queue.getByText(seed.contact)).toHaveCount(0)
})

test('a janela mostra a situação do lançamento e bloqueia o envio ao 4R', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedThenQueued(baseURL!)
  let launch: MockLaunch = { status: 'pending' }
  await page.route(`**/api/tickets/${seed.newTicket.id}/merge-targets`, (route) =>
    route.fulfill({ json: [targetJSON(seed, launch)] }),
  )
  await signIn(page, seed.agent, userPassword)
  const queue = page.getByRole('region', { name: 'Fila, pendentes, assuntos e histórico' })
  await queue.getByRole('button', { name: `Cancelar chamado de ${seed.contact}` }).click()
  const sheet = sheetOf(page)
  await expect(sheet.getByText('A lançar', { exact: true })).toBeVisible()

  // Lançado leva o número e a data do lançamento.
  launch = {
    status: 'launched',
    legacyNumber: '004821',
    // Sem fuso: a tela mostra no fuso do navegador, e o teste não depende do fuso do CI.
    launchedAt: '2026-12-05T18:06:00',
  }
  await ticketEvent(baseURL!, seed)
  await expect(sheet).toContainText('Lançado')
  await expect(sheet).toContainText('nº 004821')
  await expect(sheet).toContainText('Lançado em 05/12/2026 18:06')

  // Erro leva o motivo.
  launch = { status: 'failed', errorReason: 'O 4R não respondeu a tempo na última tentativa.' }
  await ticketEvent(baseURL!, seed)
  await expect(sheet.getByText('Erro', { exact: true })).toBeVisible()
  await expect(sheet).toContainText('Motivo: O 4R não respondeu a tempo na última tentativa.')

  // Enviando: o aviso aparece e a mesclagem fica desabilitada, mas cancelar continua.
  launch = { status: 'sending' }
  await ticketEvent(baseURL!, seed)
  await expect(sheet.getByText('Enviando', { exact: true })).toBeVisible()
  await expect(sheet).toContainText('Aguarde o envio ao 4R')
  await expect(sheet.getByRole('button', { name: 'Mesclar com este atendimento' })).toBeDisabled()
  await expect(sheet.getByRole('button', { name: 'Cancelar chamado', exact: true })).toBeEnabled()
})

test('outro atendimento encerrado com a janela aberta só avisa, e a mesclagem usa o destino mostrado', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedThenQueued(baseURL!)
  const target = targetJSON(seed)
  // O outro foi encerrado de fato depois do destino fixado, pelo horário de encerramento.
  const other = {
    ...target,
    id: target.id + 1_000_000,
    protocol: '2026-999999',
    closedAt: new Date(Date.now() + 60_000).toISOString(),
  }
  let targetList = [target]
  await page.route(`**/api/tickets/${seed.newTicket.id}/merge-targets`, (route) =>
    route.fulfill({ json: targetList }),
  )
  await signIn(page, seed.agent, userPassword)
  const queue = page.getByRole('region', { name: 'Fila, pendentes, assuntos e histórico' })
  await queue.getByRole('button', { name: `Cancelar chamado de ${seed.contact}` }).click()

  const sheet = sheetOf(page)
  await expect(sheet).toBeVisible()
  await expect(sheet).toContainText(seed.closed.protocol)

  // Outro atendimento do contato é encerrado com a janela aberta: a mensagem em tempo real
  // recarrega a lista, o aviso aparece e o cartão continua no destino que estava na tela.
  targetList = [other, target]
  const api = await apiRequest.newContext({ baseURL })
  ok(
    await api.post(`/api/test/messaging/sectors/${seed.sector.id}/receive`, {
      data: {
        externalMessageId: `E2E-${unique().id}`,
        phone: seed.phone,
        contactName: seed.contact,
        body: 'Outro assunto',
      },
    }),
  )
  await api.dispose()
  await expect(sheet).toContainText('outro atendimento')
  await expect(sheet).toContainText('O destino continua o ' + seed.closed.protocol)
  // O cartão e a lista de efeitos continuam no destino que estava na tela.
  await expect(sheet).toContainText(`A conversa deste chamado passa para o ${seed.closed.protocol}`)

  // A mesclagem manda o id mostrado, e o backend aceita mesmo com o outro encerrado depois.
  await sheet.getByRole('button', { name: 'Mesclar com este atendimento' }).click()
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${seed.closed.id}$`))
})

test('se o destino sair da lista, o aviso de outro encerrado some', async ({ page, baseURL }) => {
  const seed = await seedClosedThenQueued(baseURL!)
  const target = targetJSON(seed)
  // Encerrado de fato depois do destino fixado, pelo horário de encerramento.
  const other = {
    ...target,
    id: target.id + 1_000_000,
    protocol: '2026-888888',
    closedAt: new Date(Date.now() + 60_000).toISOString(),
  }
  let targetList = [target]
  await page.route(`**/api/tickets/${seed.newTicket.id}/merge-targets`, (route) =>
    route.fulfill({ json: targetList }),
  )
  const nextList = async () =>
    page.waitForResponse((response) =>
      response.url().includes(`/api/tickets/${seed.newTicket.id}/merge-targets`),
    )
  await signIn(page, seed.agent, userPassword)
  const queue = page.getByRole('region', { name: 'Fila, pendentes, assuntos e histórico' })
  await queue.getByRole('button', { name: `Cancelar chamado de ${seed.contact}` }).click()
  const sheet = sheetOf(page)
  await expect(sheet).toBeVisible()
  await expect(sheet).toContainText(seed.closed.protocol)

  // Outro encerrado depois do destino: o aviso aparece.
  targetList = [other, target]
  let refreshed = nextList()
  await ticketEvent(baseURL!, seed)
  await refreshed
  await expect(sheet).toContainText('Enquanto esta janela estava aberta')

  // O destino sai da lista por outro motivo, mesmo com o outro ainda na frente: o aviso não pode
  // continuar dizendo que outro atendimento foi encerrado.
  targetList = [other]
  refreshed = nextList()
  await ticketEvent(baseURL!, seed)
  await refreshed
  await expect(sheet).not.toContainText('Enquanto esta janela estava aberta')
  // O cartão e a lista de efeitos continuam no destino que estava na tela.
  await expect(sheet).toContainText(`A conversa deste chamado passa para o ${seed.closed.protocol}`)
})

test('cancelar pela janela: com motivo, a conversa registra quem, quando e o motivo', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedThenQueued(baseURL!)
  await signIn(page, seed.agent, userPassword)
  const queue = page.getByRole('region', { name: 'Fila, pendentes, assuntos e histórico' })
  await queue.getByRole('button', { name: `Cancelar chamado de ${seed.contact}` }).click()
  await sheetOf(page).getByRole('button', { name: 'Cancelar chamado', exact: true }).click()

  const confirm = page.getByRole('dialog', { name: 'Cancelar chamado' })
  await expect(confirm.getByLabel('Motivo (opcional)')).toBeFocused()
  await confirm.getByLabel('Motivo (opcional)').fill('Spam: mensagem repetida.')
  await confirm.getByRole('button', { name: 'Cancelar chamado', exact: true }).click()
  await expect(page.getByText('Chamado cancelado', { exact: true })).toBeVisible()
  await expect(queue.getByText(seed.contact)).toHaveCount(0)

  // Em Atendimentos, a conversa registra o cancelamento com o motivo e quem cancelou.
  await page.getByRole('link', { name: 'Atendimentos', exact: true }).click()
  await page
    .getByRole('row', { name: seed.contact })
    .getByRole('cell', { name: 'Cancelado' })
    .click({
      force: true,
    })
  const entry = page
    .getByRole('listitem', { name: 'Registro do chamado' })
    .filter({ hasText: 'cancelou o chamado' })
  await expect(entry).toContainText(agentNameOf(seed.agent))
  await expect(entry).toContainText('Motivo: Spam: mensagem repetida.')
})

test('cancelar pela janela: sem motivo, o chamado é cancelado e some da fila', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedThenQueued(baseURL!)
  await signIn(page, seed.agent, userPassword)
  const queue = page.getByRole('region', { name: 'Fila, pendentes, assuntos e histórico' })
  await queue.getByRole('button', { name: `Cancelar chamado de ${seed.contact}` }).click()
  await sheetOf(page).getByRole('button', { name: 'Cancelar chamado', exact: true }).click()
  await page
    .getByRole('dialog', { name: 'Cancelar chamado' })
    .getByRole('button', { name: 'Cancelar chamado', exact: true })
    .click()
  await expect(page.getByText('Chamado cancelado', { exact: true })).toBeVisible()
  await expect(queue.getByText(seed.contact)).toHaveCount(0)

  await page.getByRole('link', { name: 'Atendimentos', exact: true }).click()
  await page
    .getByRole('row', { name: seed.contact })
    .getByRole('cell', { name: 'Cancelado' })
    .click({
      force: true,
    })
  const entry = page
    .getByRole('listitem', { name: 'Registro do chamado' })
    .filter({ hasText: 'cancelou o chamado' })
  await expect(entry).toHaveCount(1)
  await expect(entry).not.toContainText('Motivo:')
})

test('a recusa do robô aparece na janela e nada muda', async ({ page, baseURL }) => {
  const seed = await seedClosedThenQueued(baseURL!)
  await page.route(`**/api/tickets/${seed.newTicket.id}/merge-into-closed`, (route) =>
    route.fulfill({
      status: 409,
      json: {
        error:
          'Este atendimento está sendo enviado ao sistema legado agora. Tente mesclar de novo em alguns minutos.',
      },
    }),
  )
  await signIn(page, seed.agent, userPassword)
  const queue = page.getByRole('region', { name: 'Fila, pendentes, assuntos e histórico' })
  await queue.getByRole('button', { name: `Cancelar chamado de ${seed.contact}` }).click()
  const sheet = sheetOf(page)
  await sheet.getByRole('button', { name: 'Mesclar com este atendimento' }).click()

  await expect(sheet).toContainText('sendo enviado ao sistema legado agora')
  await expect(sheet).toBeVisible()
  await expect(page).toHaveURL(/\/chamados$/)

  // A janela continua aberta e nada mudou; fechada, o chamado ainda está na Fila.
  await sheet.getByRole('button', { name: 'Fechar', exact: true }).click()
  await expect(queue.getByText(seed.contact)).toBeVisible()
})

test('se outra pessoa assumir o chamado, a mesclagem é recusada e nada muda', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedThenQueued(baseURL!)
  await signIn(page, seed.agent, userPassword)
  const queue = page.getByRole('region', { name: 'Fila, pendentes, assuntos e histórico' })
  await queue.getByRole('button', { name: `Cancelar chamado de ${seed.contact}` }).click()
  const sheet = sheetOf(page)

  // A supervisora assume o chamado enquanto a janela do × está aberta.
  const api = await apiRequest.newContext({ baseURL })
  ok(
    await api.post('/api/auth/login', { data: { email: seed.supervisor, password: userPassword } }),
  )
  ok(await api.post(`/api/tickets/${seed.newTicket.id}/assign`))
  await api.dispose()

  await sheet.getByRole('button', { name: 'Mesclar com este atendimento' }).click()
  await expect(sheet).toContainText('Este chamado não está mais na fila')
  await expect(sheet).toBeVisible()
  await expect(page).toHaveURL(/\/chamados$/)
})

test('a janela cabe no celular, no tema escuro e com o texto maior', async ({
  browser,
  baseURL,
}) => {
  const seed = await seedClosedThenQueued(baseURL!)
  const context = await browser.newContext({ viewport: { width: 375, height: 700 } })
  await context.addInitScript(() => {
    localStorage.setItem('theme', 'dark')
    localStorage.setItem('text-size', 'larger')
  })
  const page = await context.newPage()
  await signIn(page, seed.agent, userPassword)
  // Abaixo de xl, a Fila fica na aba "Mostrar"; sem chamado aberto, a tela começa em Meus.
  await page.getByRole('tab', { name: /^Fila/ }).click()
  await page.getByRole('button', { name: `Cancelar chamado de ${seed.contact}` }).click()
  const sheet = sheetOf(page)
  await expect(sheet).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Mesclar com este atendimento' })).toBeVisible()

  // Sem rolagem para o lado, e a janela dentro da tela.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
  const box = (await sheet.boundingBox())!
  expect(box.x).toBeGreaterThanOrEqual(0)
  expect(box.x + box.width).toBeLessThanOrEqual(375)
  await context.close()
})
