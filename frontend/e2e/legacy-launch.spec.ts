import { expect, request as apiRequest, type Page } from '@playwright/test'
import {
  admin,
  adminApi,
  clearSession,
  e2eBackendURL,
  json,
  ok,
  seedClosedTicket,
  seedSector,
  signIn,
  test,
  unique,
  userPassword,
} from './fixtures'

// Os testes deste arquivo compartilham a fila do robô e a pausa do lançamento no
// mesmo banco: o lote pega os chamados encerrados de todos eles. Em série, um
// drain não responde a reserva do outro e não derruba o teste que está lançando.
test.describe.configure({ mode: 'serial' })

// A API interna com o robô não passa pelo proxy do frontend: fala direto com o
// backend da suíte, na mesma porta do playwright.config.ts.
const backendURL = e2eBackendURL
// Token fixo do ambiente de teste, o mesmo de playwright.config.ts e de
// internal/testapi: o teste faz o papel do robô.
const robotToken = 'xet-e2e-robot-token'

// Hoje no fuso de Brasília, o mesmo corte do lote. O input de data espera AAAA-MM-DD.
const today = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date())

type Status = {
  launched: number
  failed: number
  pending: number
  waitingRetry: number
  errors: { ticketId: number; protocol: string; reason: string; kind: string }[]
}

async function statusOf(page: Page) {
  const response = await page.request.get('/api/legacy-launch/status')
  expect(response.ok()).toBeTruthy()
  return (await response.json()) as Status
}

// Um lançamento com erro como o status devolve, para as rotas interceptadas dos
// testes de paginação, que precisam de mais itens do que o banco do teste teria.
type FakeLaunchError = {
  ticketId: number
  protocol: string
  contact: string
  organization: string
  reason: string
  kind: string
  attempts: number
  maxAttempts: number
}

const fakeLaunchError = (n: number): FakeLaunchError => ({
  ticketId: n,
  protocol: `2026120300${String(n).padStart(3, '0')}`,
  contact: `Contato ${n}`,
  organization: 'Prefeitura de Campinas',
  reason: 'Legado fora do ar.',
  kind: 'unavailable',
  attempts: 2,
  maxAttempts: 5,
})

// Deixa o setor do teste conectado, como o celular do setor: o sino do
// supervisor mostraria o número desconectado e a contagem deixaria de medir só
// a pausa do lançamento.
async function connectTestSector(baseURL: string, sectorId: number) {
  const api = await apiRequest.newContext({ baseURL })
  const login = await api.post('/api/auth/login', {
    data: { email: admin.email, password: admin.password },
  })
  expect(login.ok()).toBeTruthy()
  expect((await api.post(`/api/sectors/${sectorId}/connection`)).ok()).toBeTruthy()
  expect((await api.post(`/api/test/messaging/sectors/${sectorId}/pair`)).ok()).toBeTruthy()
  // O sino do supervisor considera desconectado enquanto a conexão não fecha.
  let status = ''
  for (let i = 0; i < 50 && status !== 'connected'; i++) {
    const sectors = (await (await api.get('/api/sectors')).json()) as {
      id: number
      connectionStatus: string
    }[]
    status = sectors.find((s) => s.id === sectorId)?.connectionStatus ?? ''
    if (status !== 'connected') await new Promise((resolve) => setTimeout(resolve, 100))
  }
  await api.dispose()
  expect(status).toBe('connected')
}

// Completa o de-para que o robô exige para entregar o lançamento de verdade: o
// código do órgão, o setor no legado, o sistema dos módulos do setor e o nome
// de quem encerrou. Só assim a fila entrega o chamado em vez de registrar o
// erro de cadastro (mapping_missing).
async function configureLegacyMappings(
  baseURL: string,
  seed: Awaited<ReturnType<typeof seedClosedTicket>>,
) {
  const api = await adminApi(baseURL)
  ok(
    await api.put(`/api/organizations/${seed.organization.id}`, {
      data: {
        name: seed.organization.name,
        cnpj: seed.organization.cnpj ?? '',
        municipalityId: seed.organization.municipality.id,
        legacyCode: 'CLI-1',
      },
    }),
  )
  ok(
    await api.put(`/api/sectors/${seed.sector.id}`, {
      data: { name: seed.sector.name, legacySector: 'SOCIAL' },
    }),
  )
  for (const [index, module] of seed.modules.entries()) {
    ok(
      await api.put(`/api/sectors/${seed.sector.id}/modules/${module.id}/legacy-system`, {
        data: { legacySystem: `SIS-${index + 1}` },
      }),
    )
  }
  // Quem encerra é o atendente do setor; o PUT substitui o cadastro, então o
  // corpo devolve os campos atuais junto do vínculo novo.
  type AdminUser = { id: number; name: string; email: string; role: string; sectorId: number }
  const users = await json<{ items: AdminUser[] }>(
    await api.get(`/api/users?q=${encodeURIComponent(seed.agent)}`),
  )
  const agent = users.items.find((user) => user.email === seed.agent)
  expect(agent).toBeTruthy()
  ok(
    await api.put(`/api/users/${agent!.id}`, {
      data: {
        name: agent!.name,
        email: agent!.email,
        role: agent!.role,
        sectorId: agent!.sectorId,
        active: true,
        legacyUser: 'ATENDENTE',
      },
    }),
  )
  await api.dispose()
}

// Faz o papel do robô até a fila não ter mais o que entregar: as reservas que
// saem e não são do teste recebem um erro de campo recusado, que não conta para
// a pausa por falhas seguidas (#422), para não ficarem presas. Com `launch`, a
// reserva do protocolo combinado volta como Lançado com o número do legado.
async function drainRobotQueue(launch?: { protocol: string; legacyNumber: string }) {
  const api = await apiRequest.newContext({
    baseURL: backendURL,
    extraHTTPHeaders: { Authorization: `Bearer ${robotToken}` },
  })
  let launched = false
  for (let i = 0; i < 20; i++) {
    const response = await api.post('/internal/legacy/next')
    if (response.status() === 204) {
      break
    }
    expect(response.status()).toBe(200)
    const claim = (await response.json()) as { claimId: string; protocol: string }
    if (launch && claim.protocol === launch.protocol) {
      const result = await api.post('/internal/legacy/results', {
        data: {
          claimId: claim.claimId,
          outcome: 'launched',
          legacyNumber: launch.legacyNumber,
        },
      })
      expect(result.status()).toBe(204)
      launched = true
      continue
    }
    const result = await api.post('/internal/legacy/results', {
      data: {
        claimId: claim.claimId,
        outcome: 'failed',
        errorKind: 'field_refused',
        errorReason: 'Teste ponta a ponta.',
      },
    })
    expect(result.status()).toBe(204)
  }
  await api.dispose()
  if (launch) expect(launched).toBe(true)
}

test('administrador sobe um lote e trata um erro pelo Tentar de novo', async ({
  page,
  baseURL,
}) => {
  const { ticketId } = await seedClosedTicket(baseURL!)
  await signIn(page, admin.email, admin.password)

  // O item novo fica no menu Configurações, logo depois de Usuários.
  await page.getByRole('button', { name: 'Configurações' }).click()
  await page.getByRole('menuitem', { name: 'Sistema legado' }).click()
  await expect(page).toHaveURL(/\/admin\/legado$/)
  await expect(page.getByRole('heading', { name: 'Sistema legado' })).toBeVisible()

  // Sem data, o Subir lote fica desabilitado e a tela convida a escolher.
  const upload = page.getByRole('button', { name: 'Subir lote' })
  await expect(upload).toBeDisabled()
  await expect(page.getByText('Escolha a data para ver quantos chamados')).toBeVisible()

  // Escolher a data mostra a contagem antes de confirmar.
  await page.getByLabel('Encerrados desde').fill(today())
  await expect(
    page.getByText(/chamado(s)? encerrado(s)? desde .* ainda não lançad[oa]s?\./),
  ).toBeVisible()
  await expect(upload).toBeEnabled()

  await upload.click()
  const dialog = page.getByRole('dialog', { name: 'Subir lote' })
  await expect(dialog).toContainText(/entrar na fila do robô/)
  await dialog.getByRole('button', { name: 'Subir lote' }).click()
  await expect(page.getByText('Lote enviado')).toBeVisible()
  await expect(dialog).toBeHidden()

  // O andamento passa a mostrar o lote, com tudo A lançar.
  await expect(page.getByText(/chamados? no lote/)).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('img', { name: /a lançar, de/ })).toBeVisible({ timeout: 15_000 })

  // O robô pega a fila: sem o de-para, o lançamento vira erro de cadastro.
  await drainRobotQueue()
  await expect
    .poll(async () => (await statusOf(page)).errors.some((item) => item.ticketId === ticketId), {
      timeout: 15_000,
    })
    .toBe(true)
  const withError = (await statusOf(page)).errors.find((item) => item.ticketId === ticketId)!
  expect(withError.kind).toBe('mapping_missing')
  expect(withError.reason).toContain('Usuário não encontrado no legado')

  // A lista de erros mostra o protocolo, o motivo e "—" nas tentativas.
  const row = page.getByRole('row', { name: new RegExp(withError.protocol) })
  await expect(row).toBeVisible({ timeout: 15_000 })
  await expect(row).toContainText(withError.reason)
  await expect(row.getByText('Não tentado no legado')).toHaveCount(1)

  // Tentar de novo devolve o chamado para A lançar e tira a linha da lista.
  await row
    .getByRole('button', { name: `Tentar de novo o protocolo ${withError.protocol}` })
    .click()
  await expect(page.getByText('Chamado de volta para A lançar')).toBeVisible()
  await expect(page.getByRole('row', { name: new RegExp(withError.protocol) })).toHaveCount(0)

  // Estado final pela API: o chamado saiu dos erros e voltou para A lançar.
  await expect
    .poll(async () => (await statusOf(page)).errors.some((item) => item.ticketId === ticketId))
    .toBe(false)
  expect((await statusOf(page)).pending).toBeGreaterThan(0)
})

test('a lista de erros pagina de 10 em 10 e recua quando a última página esvazia', async ({
  page,
}) => {
  // O status vem inteiro e a paginação é só da tela: a rota é interceptada para
  // montar 11 erros, mais do que um banco real teria num teste só.
  let errors = Array.from({ length: 11 }, (_, index) => fakeLaunchError(index + 1))
  let statusCalls = 0
  const status = () => ({
    launched: 0,
    failed: errors.length,
    pending: 0,
    waitingRetry: 0,
    waitingRetryAttempt: 0,
    errors,
    paused: null,
  })
  await page.route('**/api/legacy-launch/status', (route) => {
    statusCalls++
    return route.fulfill({ json: status() })
  })
  await page.route('**/api/legacy-launch/*/retry', async (route) => {
    const ticketId = Number(new URL(route.request().url()).pathname.split('/').at(-2))
    errors = errors.filter((item) => item.ticketId !== ticketId)
    await route.fulfill({ status: 204 })
  })
  const row = (n: number) => page.getByRole('row', { name: new RegExp(`Contato ${n}\\b`) })

  await signIn(page, admin.email, admin.password)
  await page.goto('/admin/legado')

  // 11 erros: a página 1 mostra 10 e o rodapé informa o total.
  await expect(row(1)).toBeVisible()
  await expect(row(10)).toBeVisible()
  await expect(row(11)).toHaveCount(0)
  await expect(page.getByText('Página 1 de 2 · 11 lançamentos')).toBeVisible()

  // A página 2 mostra o resto e fica no endereço.
  await page.getByRole('button', { name: 'Página 2' }).click()
  await expect(row(11)).toBeVisible()
  await expect(row(1)).toHaveCount(0)
  await expect(page.getByText('Página 2 de 2 · 11 lançamentos')).toBeVisible()
  await expect(page).toHaveURL(/[?&]pagina=2(&|$)/)

  // A atualização de 5 s não troca a página escolhida.
  const callsOnPage2 = statusCalls
  await expect.poll(() => statusCalls, { timeout: 10_000 }).toBeGreaterThan(callsOnPage2)
  await expect(row(11)).toBeVisible()
  await expect(page.getByText('Página 2 de 2 · 11 lançamentos')).toBeVisible()

  // No celular os cartões paginam com o mesmo rodapé e os mesmos 10 por página.
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(page.getByText('Contato 11', { exact: true })).toBeVisible()
  await expect(page.getByText('Página 2 de 2 · 11 lançamentos')).toBeVisible()
  await page.getByRole('button', { name: 'Página 1' }).click()
  await expect(page.getByText('Contato 10', { exact: true })).toBeVisible()
  await expect(page.getByText('Contato 11', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Página 2' }).click()
  await expect(page.getByText('Contato 11', { exact: true })).toBeVisible()

  // O Tentar de novo do único item da página 2 esvazia a última página: a tela
  // volta para a página 1 com os 10 restantes, sem rodapé de paginação.
  await page.getByRole('button', { name: 'Tentar de novo o protocolo 2026120300011' }).click()
  await expect(page.getByText('Contato 11', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Contato 10', { exact: true })).toBeVisible()
  await expect(page.getByText(/Página \d+ de \d+/)).toHaveCount(0)
  await expect(page).not.toHaveURL(/[?&]pagina=/)
})

test('a página pedida no endereço se mantém quando a primeira consulta falha', async ({ page }) => {
  // Abrir direto o link em ?pagina=2 com a primeira consulta falhando não pode
  // corrigir o endereço para a página 1 antes de qualquer dado chegar: a página
  // pedida fica, e a consulta seguinte já mostra a página 2.
  const errors = Array.from({ length: 11 }, (_, index) => fakeLaunchError(index + 1))
  let statusCalls = 0
  await page.route('**/api/legacy-launch/status', (route) => {
    statusCalls++
    if (statusCalls === 1) {
      return route.fulfill({ status: 500, json: { error: 'Legado indisponível.' } })
    }
    return route.fulfill({
      json: {
        launched: 0,
        failed: errors.length,
        pending: 0,
        waitingRetry: 0,
        waitingRetryAttempt: 0,
        errors,
        paused: null,
      },
    })
  })
  const row = (n: number) => page.getByRole('row', { name: new RegExp(`Contato ${n}\\b`) })

  await signIn(page, admin.email, admin.password)
  await page.goto('/admin/legado?pagina=2')

  // A falha aparece, e o endereço continua na página pedida.
  await expect(page.getByText('A lista de erros não pôde ser atualizada.')).toBeVisible()
  await expect(page).toHaveURL(/[?&]pagina=2(&|$)/)

  // A consulta volta sozinha na atualização de 5 s: a página 2 é a que aparece,
  // com o rodapé dela, sem o endereço pular para a 1.
  await expect(row(11)).toBeVisible({ timeout: 10_000 })
  await expect(row(1)).toHaveCount(0)
  await expect(page.getByText('Página 2 de 2 · 11 lançamentos')).toBeVisible()
  await expect(page).toHaveURL(/[?&]pagina=2(&|$)/)
})

test('a chave do automático salva na hora e funciona durante a pausa', async ({ page }) => {
  // A chave e a pausa são separadas: durante a pausa ela mostra o estado real e
  // continua funcionando. A rota é interceptada para não ligar o automático no
  // banco compartilhado pelos outros testes.
  type Settings = {
    automaticEnabled: boolean
    paused: boolean
    pausedReason: string | null
    consecutiveFailures: number
  }
  let settings: Settings = {
    automaticEnabled: false,
    paused: true,
    pausedReason: 'Legado fora do ar.',
    consecutiveFailures: 3,
  }
  const puts: { automaticEnabled?: boolean; resume?: boolean }[] = []
  await page.route('**/api/legacy-launch-settings', async (route) => {
    if (route.request().method() === 'PUT') {
      const body = route.request().postDataJSON() as {
        automaticEnabled?: boolean
        resume?: boolean
      }
      puts.push(body)
      if (body.automaticEnabled !== undefined) {
        settings = { ...settings, automaticEnabled: body.automaticEnabled }
      }
      await route.fulfill({ json: settings })
      return
    }
    await route.fulfill({ json: settings })
  })

  await signIn(page, admin.email, admin.password)
  await page.goto('/admin/legado')
  await expect(page.getByRole('heading', { name: 'Sistema legado' })).toBeVisible()

  // Pausada e desligada: a chave mostra o estado real e não fica travada.
  await expect(page.getByText('A chave salva assim que você muda.')).toBeVisible()
  const off = page.getByRole('switch', { name: 'Desligado' })
  await expect(off).toBeEnabled()

  // Ligar salva na hora, sem deploy.
  await off.click()
  await expect(page.getByRole('switch', { name: 'Ligado' })).toBeVisible()
  await expect.poll(() => puts.at(-1)).toEqual({ automaticEnabled: true })
  await expect(page.getByText('Lançamento automático ligado')).toBeVisible()

  // Desligar também, e o estado real continua à mostra durante a pausa.
  await page.getByRole('switch', { name: 'Ligado' }).click()
  await expect(page.getByRole('switch', { name: 'Desligado' })).toBeVisible()
  await expect.poll(() => puts.at(-1)).toEqual({ automaticEnabled: false })
  await expect(
    page.getByText('Os chamados encerrados antes de ligar a chave entram pelo lote.'),
  ).toBeVisible()
})

test('o andamento só conclui sem nada a lançar nem a tentar de novo', async ({ page }) => {
  // A etiqueta é decidida pelo estado que a API devolve; a rota é interceptada
  // para montar a espera de nova tentativa, que um teste com banco real não
  // consegue prender no momento certo.
  type Progress = {
    launched: number
    failed: number
    pending: number
    waitingRetry: number
    waitingRetryAttempt: number
    errors: {
      ticketId: number
      protocol: string
      contact: string
      organization: string
      reason: string
      kind: string
      attempts: number
      maxAttempts: number
    }[]
    paused: null
  }
  let progress: Progress = {
    launched: 2,
    failed: 0,
    pending: 1,
    waitingRetry: 0,
    waitingRetryAttempt: 0,
    errors: [],
    paused: null,
  }

  await signIn(page, admin.email, admin.password)
  await page.route('**/api/legacy-launch/status', (route) => route.fulfill({ json: progress }))
  await page.goto('/admin/legado')

  // Um chamado A lançar: em andamento.
  await expect(page.getByText('Em andamento', { exact: true })).toBeVisible()
  await expect(page.getByText('Concluído', { exact: true })).toHaveCount(0)

  // Nada A lançar, mas um erro passageiro ainda volta sozinho: continua em andamento.
  progress = {
    launched: 2,
    failed: 0,
    pending: 0,
    waitingRetry: 1,
    waitingRetryAttempt: 2,
    errors: [
      {
        ticketId: 1,
        protocol: '2026120300001',
        contact: 'Maria',
        organization: 'Prefeitura de Campinas',
        reason: 'Legado fora do ar.',
        kind: 'unavailable',
        attempts: 2,
        maxAttempts: 5,
      },
    ],
    paused: null,
  }
  await page.reload()
  await expect(page.getByText('Em andamento', { exact: true })).toBeVisible()
  await expect(page.getByText('1 aguardando nova tentativa automática (2ª de 5)')).toBeVisible()
  await expect(page.getByText('Concluído', { exact: true })).toHaveCount(0)

  // Sem A lançar e sem nova tentativa: concluído.
  progress = { ...progress, waitingRetry: 0, waitingRetryAttempt: 0, errors: [] }
  await page.reload()
  await expect(page.getByText('Concluído', { exact: true })).toBeVisible()
  await expect(page.getByText('Em andamento', { exact: true })).toHaveCount(0)
})

test('atendente e supervisor não abrem a tela do sistema legado', async ({ page, baseURL }) => {
  const { agent, supervisor } = await seedSector(baseURL!)

  await signIn(page, agent, userPassword)
  await page.goto('/admin/legado')
  await expect(page).toHaveURL(/\/chamados$/)

  await page.getByRole('button', { name: 'Configurações' }).click()
  await expect(page.getByRole('menuitem', { name: 'Sistema legado' })).toHaveCount(0)
  await page.keyboard.press('Escape')

  await clearSession(page)
  await signIn(page, supervisor, userPassword)
  await page.goto('/admin/legado')
  await expect(page).toHaveURL(/\/dashboard$/)

  // O backend recusa a API mesmo chamando direto.
  expect((await page.request.get('/api/legacy-launch/status')).status()).toBe(403)
})

test('a pausa do lançamento aparece só no sino do administrador, e o Retomar a limpa', async ({
  page,
  baseURL,
  onlySectors,
}) => {
  const { sector, agent, supervisor } = await seedSector(baseURL!)
  await connectTestSector(baseURL!, sector.id)

  // O estado da pausa é montado nas rotas: o banco é compartilhado pelos testes
  // em paralelo, e pausar de verdade aqui pararia o robô dos outros.
  type Settings = {
    automaticEnabled: boolean
    paused: boolean
    pausedReason: string | null
    consecutiveFailures: number
  }
  type Pause = { reason: string; at: string } | null
  const pausedAt = '2026-12-03T11:41:00.000Z'
  const date = new Date(pausedAt)
  const pad = (n: number) => String(n).padStart(2, '0')
  // A tela usa a data e a hora locais do navegador, como o resto do XET.
  const expectedPausedAt = `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} às ${pad(date.getHours())}:${pad(date.getMinutes())}`
  let settings: Settings = {
    automaticEnabled: false,
    paused: true,
    pausedReason: 'O login no legado foi recusado',
    consecutiveFailures: 1,
  }
  let pause: Pause = { reason: settings.pausedReason!, at: pausedAt }
  const puts: { automaticEnabled?: boolean; resume?: boolean }[] = []

  await page.route('**/api/legacy-launch-settings', async (route) => {
    if (route.request().method() === 'PUT') {
      const body = route.request().postDataJSON() as {
        automaticEnabled?: boolean
        resume?: boolean
      }
      puts.push(body)
      if (body.resume) {
        settings = { ...settings, paused: false, pausedReason: null, consecutiveFailures: 0 }
        pause = null
      }
      if (body.automaticEnabled !== undefined) {
        settings = { ...settings, automaticEnabled: body.automaticEnabled }
      }
      await route.fulfill({ json: settings })
      return
    }
    await route.fulfill({ json: settings })
  })
  await page.route('**/api/legacy-launch/status', (route) =>
    route.fulfill({
      json: {
        launched: 0,
        failed: 0,
        pending: 1,
        waitingRetry: 0,
        waitingRetryAttempt: 0,
        errors: [],
        paused: pause,
      },
    }),
  )
  // Só o setor do teste no sino: a pausa é o único item possível, e o
  // supervisor não vê número desconectado de outro teste.
  await onlySectors(sector.id)

  await signIn(page, admin.email, admin.password)
  const bell = page.getByRole('banner').getByRole('button', { name: /^Notificações/ })
  await expect(bell).toHaveAccessibleName('Notificações, 1 pendente')

  // O item fixo do sino leva à tela do sistema legado.
  await bell.click()
  const popover = page.getByRole('dialog')
  await popover.getByRole('link', { name: /Lançamento no legado pausado/ }).click()
  await expect(page).toHaveURL(/\/admin\/legado$/)

  // O alerta mostra o motivo e a data da pausa.
  const alert = page.getByRole('alert').filter({ hasText: 'Lançamento pausado' })
  await expect(alert).toContainText(`O login no legado foi recusado em ${expectedPausedAt}`)
  await expect(alert).toContainText('Nada foi perdido')

  // A pausa é só do administrador: o atendente não vê o item nem a contagem.
  await clearSession(page)
  await signIn(page, agent, userPassword)
  await expect(bell).toHaveAccessibleName('Notificações')
  await bell.click()
  await expect(page.getByRole('dialog').getByText('Nenhuma notificação.')).toBeVisible()
  await expect(
    page.getByRole('dialog').getByRole('link', { name: /Lançamento no legado pausado/ }),
  ).toHaveCount(0)
  await page.keyboard.press('Escape')

  // O supervisor também não, mesmo com o setor dele no sino.
  await clearSession(page)
  await signIn(page, supervisor, userPassword)
  await expect(bell).toHaveAccessibleName('Notificações')
  await bell.click()
  await expect(page.getByRole('dialog').getByText('Nenhuma notificação.')).toBeVisible()
  await expect(
    page.getByRole('dialog').getByRole('link', { name: /Lançamento no legado pausado/ }),
  ).toHaveCount(0)
  await page.keyboard.press('Escape')

  // O administrador volta e retoma: a pausa sai do alerta e do sino.
  await clearSession(page)
  await signIn(page, admin.email, admin.password)
  await page.goto('/admin/legado')
  await expect(alert).toBeVisible()
  await alert.getByRole('button', { name: 'Retomar lançamentos' }).click()
  await expect.poll(() => puts.at(-1)).toEqual({ resume: true })
  await expect(page.getByText('Lançamentos retomados')).toBeVisible()
  await expect(alert).toHaveCount(0)
  await expect(bell).toHaveAccessibleName('Notificações')
})

test('a ficha mostra a situação do lançamento e o Tentar de novo do supervisor', async ({
  page,
  baseURL,
}) => {
  const { ticketId, agent, supervisor } = await seedClosedTicket(baseURL!)

  // O administrador põe o chamado no lote e o robô (o teste) o pega: sem o
  // de-para, o lançamento vira erro de cadastro.
  await signIn(page, admin.email, admin.password)
  const batch = await page.request.post('/api/legacy-launch/batch', { data: { since: today() } })
  expect(batch.ok()).toBeTruthy()
  await drainRobotQueue()
  await expect
    .poll(
      async () => (await statusOf(page)).errors.find((item) => item.ticketId === ticketId)?.reason,
      { timeout: 15_000 },
    )
    .toBeTruthy()
  const reason = (await statusOf(page)).errors.find((item) => item.ticketId === ticketId)!.reason

  // O supervisor vê a faixa no topo de Detalhes, com o motivo e o Tentar de novo.
  await clearSession(page)
  await signIn(page, supervisor, userPassword)
  await page.goto(`/atendimentos/${ticketId}`)
  const banner = page.getByRole('status', { name: 'Lançamento no 4R' })
  await expect(banner).toBeVisible({ timeout: 15_000 })
  await expect(banner).toContainText('Erro')
  await expect(banner).toContainText(reason)
  await banner.getByRole('button', { name: 'Tentar de novo' }).click()

  // O item volta a A lançar na hora, sem recarregar a tela.
  await expect(banner).toContainText('A lançar')
  await expect(banner.getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0)

  // O atendente não vê a situação.
  await clearSession(page)
  await signIn(page, agent, userPassword)
  await page.goto(`/atendimentos/${ticketId}`)
  const ficha = page.getByRole('region', { name: 'Atendimento' })
  await expect(ficha).toBeVisible()
  await expect(ficha.getByRole('status', { name: 'Lançamento no 4R' })).toHaveCount(0)

  // O atendente e o supervisor de outro setor recebem 403 no retry, mesmo pela API.
  expect((await page.request.post(`/api/legacy-launch/${ticketId}/retry`)).status()).toBe(403)
  const other = await seedSector(baseURL!)
  await clearSession(page)
  await signIn(page, other.supervisor, userPassword)
  expect((await page.request.post(`/api/legacy-launch/${ticketId}/retry`)).status()).toBe(403)
})

test('a ficha mostra o número e a data do lançamento concluído', async ({ page, baseURL }) => {
  const seed = await seedClosedTicket(baseURL!)
  await configureLegacyMappings(baseURL!, seed)

  // O administrador põe o chamado no lote e o robô (o teste) o lança de verdade,
  // com o número que o legado devolveria.
  await signIn(page, admin.email, admin.password)
  const detail = await json<{ protocol: string }>(
    await page.request.get(`/api/tickets/${seed.ticketId}`),
  )
  const batch = await page.request.post('/api/legacy-launch/batch', { data: { since: today() } })
  expect(batch.ok()).toBeTruthy()
  // Número único por execução: o legado não repete número e o retry do teste
  // cria outro chamado no mesmo banco, que receberia o mesmo 9001 e colidiria
  // com o índice único de legacy_number (500 no robô).
  const legacyNumber = unique().id
  await drainRobotQueue({ protocol: detail.protocol, legacyNumber })
  await expect
    .poll(
      async () => {
        const body = await json<{
          legacyLaunch: { status: string; legacyNumber: string | null } | null
        }>(await page.request.get(`/api/tickets/${seed.ticketId}`))
        return body.legacyLaunch?.status === 'launched'
          ? body.legacyLaunch.legacyNumber
          : (body.legacyLaunch?.status ?? null)
      },
      { timeout: 15_000 },
    )
    .toBe(legacyNumber)

  // O supervisor vê a faixa verde com o número do legado e a data.
  await clearSession(page)
  await signIn(page, seed.supervisor, userPassword)
  await page.goto(`/atendimentos/${seed.ticketId}`)
  const banner = page.getByRole('status', { name: 'Lançamento no 4R' })
  await expect(banner).toBeVisible({ timeout: 15_000 })
  await expect(banner).toContainText('Lançado')
  await expect(banner).toContainText(
    new RegExp(`nº ${legacyNumber} em \\d{2}/\\d{2}/\\d{4} \\d{2}:\\d{2}`),
  )
  await expect(banner.getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0)
})
