import { expect, request as apiRequest, type Page } from '@playwright/test'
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

// A ação Mesclar em encerrado do chamado em atendimento (#684, spec #681): o responsável escolhe
// um atendimento encerrado do mesmo contato, setor e canal WhatsApp, com o último marcado, e a
// conversa do chamado novo passa para ele. Nada é reenviado ao 4R e a mesclagem não se desfaz.

type ListTicket = {
  id: number
  protocol: string
  status: string
  contact: { name: string }
}

// Nome de exibição criado por seedSector: agent.<id>@e2e.test → "agent <id>".
const agentNameOf = (email: string) => {
  const match = /^(agent2?)\.(\d+)@/.exec(email)
  return match ? `${match[1]} ${match[2]}` : email
}

const sheetOf = (page: Page) =>
  page.getByRole('dialog', { name: 'Mesclar com atendimento encerrado' })

// Um contato com dois atendimentos encerrados no WhatsApp, um registro por telefone e o chamado
// novo assume pelo atendente do teste: é o caso da janela depois de assumir. O registro por
// telefone nasce por último, para provar que ele não entra na escolha.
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
  const primeiro = await close('Acesso ao portal bloqueado')
  await receive('Segundo atendimento')
  const segundo = await close('Segunda via do boleto não gerada')

  // Registro por telefone do mesmo contato: nasce encerrado, e a janela não o oferece.
  const now = new Date()
  ok(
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
  const novo = await queued()
  ok(await api.post(`/api/tickets/${novo.id}/assign`))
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
    primeiro,
    segundo,
    novo,
  }
}

type Seed = Awaited<ReturnType<typeof seedClosedTargets>>

// A leitura de destinos com a situação do lançamento controlada pela tela, sem tocar na fila real
// do 4R dos testes (o robô é o do adaptador falso).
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
  return {
    id: protocolled.id,
    protocol: protocolled.protocol,
    closedAt: new Date().toISOString(),
    subject,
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
  await page.goto(`/chamados/${seed.novo.id}`)

  const action = page.getByRole('button', { name: 'Mesclar em encerrado', exact: true })
  await expect(action).toBeVisible()
  await action.click()

  const sheet = sheetOf(page)
  await expect(sheet).toBeVisible()
  // A lista é a dos encerrados do contato no setor e no WhatsApp: dois, sem o registro por telefone.
  await expect(sheet.getByRole('radio')).toHaveCount(2)
  await expect(sheet).toContainText('Registros por telefone não entram.')
  await expect(sheet).not.toContainText('Atendimento por telefone')
  await expect(sheet).toContainText(seed.segundo.protocol)
  await expect(sheet).toContainText(seed.primeiro.protocol)
  await expect(sheet).toContainText('Segunda via do boleto não gerada')
  await expect(sheet).toContainText(seed.module.name)
  await expect(sheet).toContainText(agentNameOf(seed.agent))
  await expect(sheet).toContainText('Sem lançamento')
  await expect(sheet).toContainText(
    'A mesclagem não cria outro atendimento e não pode ser desfeita.',
  )

  // O mais recente vem marcado e com a marca do último encerrado.
  const ultimo = sheet.locator('label').filter({ hasText: seed.segundo.protocol })
  await expect(ultimo).toContainText('Último encerrado')
  await expect(ultimo.getByRole('radio')).toBeChecked()
  await expect(
    sheet.locator('label').filter({ hasText: seed.primeiro.protocol }).getByRole('radio'),
  ).not.toBeChecked()

  await sheet.getByRole('button', { name: 'Mesclar', exact: true }).click()
  await expect(page.getByText('Chamado mesclado', { exact: true })).toBeVisible()

  // A ficha do destino abre com a conversa do chamado novo e o aviso da mesclagem.
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${seed.segundo.id}$`))
  const details = page.getByRole('region', { name: 'Atendimento', exact: true })
  await expect(details).toContainText('Encerrado')
  await expect(details).toContainText('Segunda via do boleto não gerada')
  await expect(page.getByText('Deu certo, obrigado! Só preciso confirmar uma coisa.')).toBeVisible()
  await expect(
    page.getByText(`mesclou o chamado ${seed.novo.protocol} neste atendimento`),
  ).toBeVisible()
})

test('o responsável escolhe outro destino e a ficha dele abre com a conversa', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedTargets(baseURL!)
  await signIn(page, seed.agent, userPassword)
  await page.goto(`/chamados/${seed.novo.id}`)
  await page.getByRole('button', { name: 'Mesclar em encerrado', exact: true }).click()

  const sheet = sheetOf(page)
  const outro = sheet.locator('label').filter({ hasText: seed.primeiro.protocol })
  await outro.getByRole('radio').check()
  await expect(outro.getByRole('radio')).toBeChecked()
  await expect(
    sheet.locator('label').filter({ hasText: seed.segundo.protocol }).getByRole('radio'),
  ).not.toBeChecked()

  await sheet.getByRole('button', { name: 'Mesclar', exact: true }).click()
  await expect(page.getByText('Chamado mesclado', { exact: true })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${seed.primeiro.id}$`))
  await expect(
    page.getByText(`mesclou o chamado ${seed.novo.protocol} neste atendimento`),
  ).toBeVisible()
})

test('cada destino mostra a situação do lançamento, de Lançado a Sem lançamento', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedTargets(baseURL!)
  const alvo = seed.segundo
  const lancado = targetJSON(seed, alvo, 'Lançado com número', {
    status: 'launched',
    legacyNumber: '004821',
    launchedAt: '2026-12-05T21:06:00Z',
  })
  const erro = targetJSON(seed, seed.primeiro, 'Erro no lançamento', {
    status: 'failed',
    errorReason: 'O 4R não respondeu a tempo na última tentativa.',
  })
  const aLancar = targetJSON(
    seed,
    { ...alvo, id: alvo.id + 1000, protocol: '2026-000901' },
    'A lançar',
    {
      status: 'pending',
    },
  )
  const semLancamento = targetJSON(
    seed,
    { ...alvo, id: alvo.id + 2000, protocol: '2026-000902' },
    'Sem lançamento no legado',
    { status: 'none' },
  )
  await page.route(`**/api/tickets/${seed.novo.id}/merge-targets`, (route) =>
    route.fulfill({ json: [lancado, erro, aLancar, semLancamento] }),
  )

  await signIn(page, seed.agent, userPassword)
  await page.goto(`/chamados/${seed.novo.id}`)
  await page.getByRole('button', { name: 'Mesclar em encerrado', exact: true }).click()

  const sheet = sheetOf(page)
  await expect(sheet).toContainText('Lançado')
  await expect(sheet).toContainText('nº 004821')
  await expect(sheet).toContainText('Lançado em')
  await expect(sheet).toContainText('A lançar')
  await expect(sheet).toContainText('Erro')
  await expect(sheet).toContainText('Motivo: O 4R não respondeu a tempo na última tentativa.')
  await expect(sheet).toContainText('Sem lançamento')
})

test('destino sendo enviado ao 4R: o aviso aparece e a confirmação fica desabilitada', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedTargets(baseURL!)
  const enviando = targetJSON(seed, seed.segundo, 'Segunda via do boleto não gerada', {
    status: 'sending',
  })
  await page.route(`**/api/tickets/${seed.novo.id}/merge-targets`, (route) =>
    route.fulfill({ json: [enviando] }),
  )

  await signIn(page, seed.agent, userPassword)
  await page.goto(`/chamados/${seed.novo.id}`)
  await page.getByRole('button', { name: 'Mesclar em encerrado', exact: true }).click()

  const sheet = sheetOf(page)
  await expect(sheet).toContainText('Enviando')
  await expect(sheet).toContainText(
    'Este atendimento está sendo enviado ao sistema legado agora. Tente mesclar de novo em alguns minutos.',
  )
  await expect(sheet.getByRole('button', { name: 'Mesclar', exact: true })).toBeDisabled()
})

test('se o chamado for encerrado antes da confirmação, a mesclagem é recusada e nada muda', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedTargets(baseURL!)
  await signIn(page, seed.agent, userPassword)
  await page.goto(`/chamados/${seed.novo.id}`)
  await page.getByRole('button', { name: 'Mesclar em encerrado', exact: true }).click()

  const sheet = sheetOf(page)
  await expect(sheet).toBeVisible()
  // Outra pessoa encerra o chamado com a janela aberta; a confirmação chega tarde.
  ok(
    await page.request.post(`/api/tickets/${seed.novo.id}/cancel`, {
      data: { reason: '' },
    }),
  )
  await sheet.getByRole('button', { name: 'Mesclar', exact: true }).click()
  await expect(sheet).toContainText('Este chamado já foi encerrado.')
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.novo.id}$`))
})

test('supervisor que não é o responsável não vê a ação, e a API recusa a leitura', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedTargets(baseURL!)
  await signIn(page, seed.supervisor, userPassword)
  await page.goto(`/chamados/${seed.novo.id}`)
  await expect(page.getByRole('heading', { name: seed.contact })).toBeVisible()

  await expect(page.getByRole('button', { name: 'Mesclar em encerrado', exact: true })).toHaveCount(
    0,
  )
  const response = await page.request.get(`/api/tickets/${seed.novo.id}/merge-targets`)
  expect(response.status()).toBe(403)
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
  await page.goto(`/chamados/${seed.novo.id}`)

  await page.getByRole('button', { name: 'Mesclar em encerrado', exact: true }).click()
  const sheet = sheetOf(page)
  await expect(sheet).toBeVisible()
  // O foco inicial entra na escolha, e Esc não fecha a janela com bloqueio.
  await expect(sheet.getByRole('radio').first()).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(sheet).toBeVisible()
  // Nada estoura a largura da tela no celular.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)

  await sheet.getByRole('button', { name: 'Mesclar', exact: true }).click()
  await expect(page.getByText('Chamado mesclado', { exact: true })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${seed.segundo.id}$`))
})
