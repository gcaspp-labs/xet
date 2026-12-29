import { expect, request as apiRequest, type Page } from '@playwright/test'
import {
  admin,
  adminApi,
  agentDisplayName,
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

test.describe.configure({ mode: 'serial' })

const backendURL = e2eBackendURL
const robotToken = 'xet-e2e-robot-token'

const today = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date())

type Status = {
  launched: number
  failed: number
  pending: number
  waitingRetry: number
  errors: { ticketId: number; protocol: string; reason: string; kind: string }[]
}

async function statusOf(page: Page, userId?: number) {
  const query = userId === undefined ? '' : `?userId=${userId}`
  const response = await page.request.get(`/api/legacy-launch/status${query}`)
  expect(response.ok()).toBeTruthy()
  return (await response.json()) as Status
}

type FakeLaunchError = {
  ticketId: number
  protocol: string
  contact: string
  organization: string
  closedBy: string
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
  closedBy: 'Ana Paula Souza',
  reason: 'Legado fora do ar.',
  kind: 'unavailable',
  attempts: 2,
  maxAttempts: 5,
})

async function connectTestSector(baseURL: string, sectorId: number) {
  const api = await apiRequest.newContext({ baseURL })
  const login = await api.post('/api/auth/login', {
    data: { email: admin.email, password: admin.password },
  })
  expect(login.ok()).toBeTruthy()
  expect((await api.post(`/api/sectors/${sectorId}/connection`)).ok()).toBeTruthy()
  expect((await api.post(`/api/test/messaging/sectors/${sectorId}/pair`)).ok()).toBeTruthy()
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

  await page.getByRole('button', { name: 'Configurações' }).click()
  await page.getByRole('menuitem', { name: 'Sistema legado' }).click()
  await expect(page).toHaveURL(/\/admin\/legado$/)
  await expect(page.getByRole('heading', { name: 'Sistema legado' })).toBeVisible()

  const upload = page.getByRole('button', { name: 'Subir lote' })
  await expect(upload).toBeDisabled()
  await expect(page.getByText('Escolha a data para ver quantos chamados')).toBeVisible()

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

  await expect(page.getByText(/chamados? no lote/)).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText('Na fila', { exact: true })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('img', { name: /na fila, de/ })).toBeVisible({ timeout: 15_000 })

  await drainRobotQueue()
  await expect
    .poll(async () => (await statusOf(page)).errors.some((item) => item.ticketId === ticketId), {
      timeout: 15_000,
    })
    .toBe(true)
  const withError = (await statusOf(page)).errors.find((item) => item.ticketId === ticketId)!
  expect(withError.kind).toBe('mapping_missing')
  expect(withError.reason).toContain('Usuário não encontrado no legado')

  const row = page.getByRole('row', { name: new RegExp(withError.protocol) })
  await expect(row).toBeVisible({ timeout: 15_000 })
  await expect(row).toContainText(withError.reason)
  await expect(row.getByText('Não tentado no legado')).toHaveCount(1)

  await row
    .getByRole('button', { name: `Tentar de novo o protocolo ${withError.protocol}` })
    .click()
  await expect(page.getByText('Chamado de volta para Na fila')).toBeVisible()
  await expect(page.getByRole('row', { name: new RegExp(withError.protocol) })).toHaveCount(0)

  await expect
    .poll(async () => (await statusOf(page)).errors.some((item) => item.ticketId === ticketId))
    .toBe(false)
  expect((await statusOf(page)).pending).toBeGreaterThan(0)
})

test('a lista de erros pagina de 10 em 10 e recua quando a última página esvazia', async ({
  page,
}) => {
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

  await expect(row(1)).toBeVisible()
  await expect(row(10)).toBeVisible()
  await expect(row(11)).toHaveCount(0)
  await expect(page.getByText('Página 1 de 2 · 11 lançamentos')).toBeVisible()

  await page.getByRole('button', { name: 'Página 2' }).click()
  await expect(row(11)).toBeVisible()
  await expect(row(1)).toHaveCount(0)
  await expect(page.getByText('Página 2 de 2 · 11 lançamentos')).toBeVisible()
  await expect(page).toHaveURL(/[?&]pagina=2(&|$)/)

  const callsOnPage2 = statusCalls
  await expect.poll(() => statusCalls, { timeout: 10_000 }).toBeGreaterThan(callsOnPage2)
  await expect(row(11)).toBeVisible()
  await expect(page.getByText('Página 2 de 2 · 11 lançamentos')).toBeVisible()

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(page.getByText('Contato 11', { exact: true })).toBeVisible()
  await expect(page.getByText('Página 2 de 2 · 11 lançamentos')).toBeVisible()
  await page.getByRole('button', { name: 'Página 1' }).click()
  await expect(page.getByText('Contato 10', { exact: true })).toBeVisible()
  await expect(page.getByText('Contato 11', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Página 2' }).click()
  await expect(page.getByText('Contato 11', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Tentar de novo o protocolo 2026120300011' }).click()
  await expect(page.getByText('Contato 11', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Contato 10', { exact: true })).toBeVisible()
  await expect(page.getByText('Página 1 de 1 · 10 lançamentos')).toBeVisible()
  await expect(page).toHaveURL(/[?&]pagina=2(&|$)/)

  await page.getByLabel('Encerrados desde').fill('2026-12-01')
  await expect(page).not.toHaveURL(/[?&]pagina=/)
})

test('a lista de erros filtra por protocolo e contato, escolhe o tamanho e mantém o estado no endereço', async ({
  page,
}) => {
  const base = Array.from({ length: 25 }, (_, index) => fakeLaunchError(index + 1))
  base[0] = { ...base[0], protocol: '2026-ABC-0001', contact: 'José da Silva' }
  base[1] = { ...base[1], protocol: '2026-ABC-0002', contact: 'MARIA Souza' }
  base[2] = { ...base[2], protocol: '2026-XYZ-0003', contact: 'joão pereira' }
  const errors = base
  let statusCalls = 0
  const statusRequests: string[] = []
  await page.route('**/api/legacy-launch/status', (route) => {
    statusCalls++
    statusRequests.push(route.request().url())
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
  const rows = () => page.locator('tbody tr')
  const column = (name: string) =>
    page.getByRole('table').getByRole('button', { name, exact: true })
  const apply = () => page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  const sizeSelect = () => page.getByRole('combobox', { name: 'Por página' })
  const chooseSize = async (size: number) => {
    await sizeSelect().click()
    await page.getByRole('option', { name: String(size), exact: true }).click()
  }

  await signIn(page, admin.email, admin.password)
  await page.goto('/admin/legado')

  await expect(column('Protocolo')).toBeVisible()
  await expect(column('Contato')).toBeVisible()
  await expect(page.getByRole('table').getByRole('button', { name: 'Ações' })).toHaveCount(0)
  await expect(rows()).toHaveCount(10)
  await expect(page.getByText('Página 1 de 3 · 25 lançamentos')).toBeVisible()
  await expect(sizeSelect()).toContainText('10')
  await expect(page.getByRole('button', { name: /^Remover filtro/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Limpar filtros' })).toHaveCount(0)

  // Espera a atualização automática para medir logo depois se o filtro não dispara consulta nova.
  const callsAtStart = statusCalls
  await expect.poll(() => statusCalls, { timeout: 10_000 }).toBeGreaterThan(callsAtStart)
  const callsBeforeFilter = statusCalls

  await column('Protocolo').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.getByLabel('Contém', { exact: true }).fill('abc')
  await apply()
  expect(statusCalls).toBe(callsBeforeFilter)
  await expect(page).toHaveURL(/[?&]protocolo=abc(&|$)/)
  await expect(rows()).toHaveCount(2)
  await expect(rows().first()).toContainText('2026-ABC-0001')
  await expect(rows().last()).toContainText('2026-ABC-0002')
  await expect(column('Protocolo')).toHaveAttribute('data-filtered', 'true')
  await expect(column('Protocolo')).toHaveClass(/bg-accent-soft/)
  await expect(page.getByText('Protocolo: abc')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Limpar filtros' })).toBeVisible()

  // Contato sem diferenciar maiúsculas nem acentos, somando com o filtro de Protocolo.
  await column('Contato').click()
  await page.getByLabel('Contém', { exact: true }).fill('JOSE')
  await apply()
  await expect(page).toHaveURL(/[?&]contato=JOSE(&|$)/)
  await expect(rows()).toHaveCount(1)
  await expect(rows().first()).toContainText('José da Silva')
  await expect(column('Contato')).toHaveAttribute('data-filtered', 'true')
  await expect(page.getByText('Contato: JOSE')).toBeVisible()
  await expect(page.getByText('Protocolo: abc')).toBeVisible()

  // Remover só Contato pela etiqueta.
  await page.getByRole('button', { name: 'Remover filtro Contato' }).click()
  await expect(page).not.toHaveURL(/[?&]contato=/)
  await expect(rows()).toHaveCount(2)
  await expect(column('Contato')).toHaveAttribute('data-filtered', 'false')
  await expect(page.getByText('Contato: JOSE')).toHaveCount(0)
  await expect(page.getByText('Protocolo: abc')).toBeVisible()

  // Limpar dentro do menu da coluna.
  await column('Protocolo').click()
  await page.getByRole('button', { name: 'Limpar', exact: true }).click()
  await expect(page).not.toHaveURL(/[?&]protocolo=/)
  await expect(rows()).toHaveCount(10)
  await expect(column('Protocolo')).toHaveAttribute('data-filtered', 'false')
  await expect(page.getByText('Página 1 de 3 · 25 lançamentos')).toBeVisible()

  // Tamanho de página no rodapé e no endereço.
  await chooseSize(20)
  await expect(page).toHaveURL(/[?&]tamanho=20(&|$)/)
  await expect(rows()).toHaveCount(20)
  await expect(page.getByText('Página 1 de 2 · 25 lançamentos')).toBeVisible()
  await page.getByRole('button', { name: 'Página 2' }).click()
  await expect(page).toHaveURL(/[?&]pagina=2(&|$)/)
  await expect(rows()).toHaveCount(5)

  // Trocar filtro estando na página 2 volta à página 1 e mantém o tamanho.
  await column('Contato').click()
  await page.getByLabel('Contém', { exact: true }).fill('contato 2')
  await apply()
  await expect(page).not.toHaveURL(/[?&]pagina=/)
  await expect(page).toHaveURL(/[?&]tamanho=20(&|$)/)
  await expect(page).toHaveURL(/[?&]contato=contato/)
  await expect(rows()).toHaveCount(6)
  await expect(page.getByText('Página 1 de 1 · 6 lançamentos')).toBeVisible()

  // Recarregar mantém filtro e tamanho.
  await page.reload()
  await expect(rows()).toHaveCount(6)
  await expect(page).toHaveURL(/[?&]contato=contato/)
  await expect(page).toHaveURL(/[?&]tamanho=20(&|$)/)
  await expect(page.getByText('Página 1 de 1 · 6 lançamentos')).toBeVisible()
  await expect(page.getByText('Contato: contato 2')).toBeVisible()
  await expect(sizeSelect()).toContainText('20')

  // A atualização de 5 s mantém filtro, tamanho e a página visível.
  const callsBeforeReload = statusCalls
  await expect.poll(() => statusCalls, { timeout: 12_000 }).toBeGreaterThan(callsBeforeReload)
  await expect(rows()).toHaveCount(6)
  await expect(page.getByText('Página 1 de 1 · 6 lançamentos')).toBeVisible()

  await page.getByRole('button', { name: 'Limpar filtros' }).click()
  await expect(page).not.toHaveURL(/[?&]contato=/)
  await expect(page).not.toHaveURL(/[?&]protocolo=/)
  await expect(page.getByRole('button', { name: /^Remover filtro/ })).toHaveCount(0)
  await expect(rows()).toHaveCount(20)
  await expect(page.getByText('Página 1 de 2 · 25 lançamentos')).toBeVisible()

  await page.getByRole('button', { name: 'Página 2' }).click()
  await expect(rows()).toHaveCount(5)
  const callsOnPage2 = statusCalls
  await expect.poll(() => statusCalls, { timeout: 12_000 }).toBeGreaterThan(callsOnPage2)
  await expect(rows()).toHaveCount(5)
  await expect(page).toHaveURL(/[?&]pagina=2(&|$)/)
  await expect(page).toHaveURL(/[?&]tamanho=20(&|$)/)
  await expect(page.getByText('Página 2 de 2 · 25 lançamentos')).toBeVisible()

  await chooseSize(10)
  await expect(page).not.toHaveURL(/[?&]tamanho=/)
  await expect(page).not.toHaveURL(/[?&]pagina=/)
  await expect(rows()).toHaveCount(10)

  // Página além da última mostra a última válida e o endereço só muda na próxima navegação.
  await page.goto('/admin/legado?protocolo=abc&tamanho=10&pagina=9')
  await expect(page).toHaveURL(/[?&]pagina=9(&|$)/)
  await expect(page).toHaveURL(/[?&]protocolo=abc(&|$)/)
  await expect(rows()).toHaveCount(2)
  await expect(page.getByText('Página 1 de 1 · 2 lançamentos')).toBeVisible()
  await page.getByRole('button', { name: 'Página 1' }).click()
  await expect(page).not.toHaveURL(/[?&]pagina=/)

  // Nenhuma consulta ao servidor leva filtro: o recorte é local e a API não mudou.
  expect(statusRequests.length).toBeGreaterThan(0)
  expect(statusRequests.every((url) => new URL(url).search === '')).toBe(true)

  // No celular, o botão Filtros abre o painel com as mesmas colunas, sem ordenação.
  await page.goto('/admin/legado')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('table')).toHaveCount(0)
  await page.getByRole('button', { name: 'Filtros' }).click()
  const panel = page.getByRole('dialog')
  await expect(panel).toBeVisible()
  await expect(panel.getByText('Ordenar por')).toHaveCount(0)
  await panel.getByRole('button', { name: /Protocolo/ }).click()
  await panel.getByLabel('Contém', { exact: true }).fill('xyz')
  await panel.getByRole('button', { name: 'Aplicar' }).click()
  await expect(page).toHaveURL(/[?&]protocolo=xyz(&|$)/)
  await expect(page.getByText('2026-XYZ-0003')).toBeVisible()
  await expect(page.getByText('Encerrado por Ana Paula Souza')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Filtros, 1 ativo' })).toBeVisible()
})

test('o aviso de recusa some quando o chamado sai da lista ou outra ação dá certo', async ({
  page,
}) => {
  let errors = [fakeLaunchError(1), fakeLaunchError(2)]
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
    if (ticketId === 1) {
      await route.fulfill({
        status: 409,
        json: {
          error:
            'O lançamento está pausado por falhas seguidas. Retome em Configurações › Sistema legado.',
        },
      })
      return
    }
    errors = errors.filter((item) => item.ticketId !== ticketId)
    await route.fulfill({ status: 204 })
  })
  await page.route('**/api/legacy-launch/*/manual', async (route) => {
    const ticketId = Number(new URL(route.request().url()).pathname.split('/').at(-2))
    if (ticketId === 1) {
      await route.fulfill({ status: 409, json: { error: 'O chamado já está lançado no legado.' } })
      return
    }
    errors = errors.filter((item) => item.ticketId !== ticketId)
    await route.fulfill({ status: 204 })
  })

  await signIn(page, admin.email, admin.password)
  await page.goto('/admin/legado')
  const row = (n: number) => page.getByRole('row', { name: new RegExp(`Contato ${n}\\b`) })
  await expect(row(1)).toBeVisible()
  await expect(row(2)).toBeVisible()

  // A recusa do Tentar de novo fica na tela enquanto o chamado continua na lista, mesmo
  // com a atualização automática do andamento.
  await page.getByRole('button', { name: 'Tentar de novo o protocolo 2026120300001' }).click()
  const pauseRefusal = page
    .getByRole('alert')
    .filter({ hasText: 'O lançamento está pausado por falhas seguidas.' })
  await expect(pauseRefusal).toBeVisible()
  const callsAfterRefusal = statusCalls
  await expect.poll(() => statusCalls, { timeout: 10_000 }).toBeGreaterThan(callsAfterRefusal)
  await expect(pauseRefusal).toBeVisible()

  // Outra ação que dá certo limpa o aviso, sem esperar o chamado sair da lista.
  await page.getByRole('button', { name: 'Lançado manualmente o protocolo 2026120300002' }).click()
  const otherDialog = page.getByRole('dialog', { name: 'Lançado manualmente' })
  await otherDialog.getByRole('button', { name: 'Marcar como lançado' }).click()
  await expect(page.getByText('Chamado marcado como Lançado manualmente')).toBeVisible()
  await expect(pauseRefusal).toHaveCount(0)
  await expect(row(1)).toBeVisible()

  // A recusa do Lançado manualmente some quando o chamado sai da lista de erros.
  await page.getByRole('button', { name: 'Lançado manualmente o protocolo 2026120300001' }).click()
  const manualDialog = page.getByRole('dialog', { name: 'Lançado manualmente' })
  await manualDialog.getByRole('button', { name: 'Marcar como lançado' }).click()
  const manualRefusal = page
    .getByRole('alert')
    .filter({ hasText: 'O chamado já está lançado no legado.' })
  await expect(manualRefusal).toBeVisible()

  errors = []
  await expect(manualRefusal).toHaveCount(0, { timeout: 15_000 })
  await expect(row(1)).toHaveCount(0)
})

test('a página pedida no endereço se mantém quando a primeira consulta falha', async ({ page }) => {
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

  await expect(page.getByText('A lista de erros não pôde ser atualizada.')).toBeVisible()
  await expect(page).toHaveURL(/[?&]pagina=2(&|$)/)

  await expect(row(11)).toBeVisible({ timeout: 10_000 })
  await expect(row(1)).toHaveCount(0)
  await expect(page.getByText('Página 2 de 2 · 11 lançamentos')).toBeVisible()
  await expect(page).toHaveURL(/[?&]pagina=2(&|$)/)
})

test('a chave do automático salva na hora e funciona durante a pausa', async ({ page }) => {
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

  await expect(page.getByText('A chave salva assim que você muda.')).toBeVisible()
  const off = page.getByRole('switch', { name: 'Desligado' })
  await expect(off).toBeEnabled()

  await off.click()
  await expect(page.getByRole('switch', { name: 'Ligado' })).toBeVisible()
  await expect.poll(() => puts.at(-1)).toEqual({ automaticEnabled: true })
  await expect(page.getByText('Lançamento automático ligado')).toBeVisible()

  await page.getByRole('switch', { name: 'Ligado' }).click()
  await expect(page.getByRole('switch', { name: 'Desligado' })).toBeVisible()
  await expect.poll(() => puts.at(-1)).toEqual({ automaticEnabled: false })
  await expect(
    page.getByText('Os chamados encerrados antes de ligar a chave entram pelo lote.'),
  ).toBeVisible()
})

test('o andamento só conclui sem nada a lançar nem a tentar de novo', async ({ page }) => {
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

  await expect(page.getByText('Em andamento', { exact: true })).toBeVisible()
  await expect(page.getByText('Concluído', { exact: true })).toHaveCount(0)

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

  progress = { ...progress, waitingRetry: 0, waitingRetryAttempt: 0, errors: [] }
  await page.reload()
  await expect(page.getByText('Concluído', { exact: true })).toBeVisible()
  await expect(page.getByText('Em andamento', { exact: true })).toHaveCount(0)
})

test('a tela do sistema legado abre nos três perfis, com o filtro e o Lançado manualmente nos erros', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedTicket(baseURL!)

  // Administrador: a tela completa, com a chave do automático e o filtro de qualquer usuário.
  await signIn(page, admin.email, admin.password)
  const users = await json<{ id: number; name: string }[]>(
    await page.request.get('/api/legacy-launch/users'),
  )
  const agentUser = users.find((item) => item.name === agentDisplayName(seed.agent))
  expect(agentUser).toBeTruthy()
  const otherAgentUser = users.find(
    (item) => item.name === seed.otherAgent.replace(/^agent2\.(\d+)@.*$/, 'agent2 $1'),
  )
  expect(otherAgentUser).toBeTruthy()
  ok(
    await page.request.put(`/api/users/${otherAgentUser!.id}`, {
      data: {
        name: otherAgentUser!.name,
        email: seed.otherAgent,
        role: 'agent',
        sectorId: seed.sector.id,
        active: false,
      },
    }),
  )

  await page.goto('/admin/legado')
  await expect(page.getByRole('heading', { name: 'Sistema legado' })).toBeVisible()
  await expect(page.getByText('Você vê os chamados de todos os usuários.')).toBeVisible()
  await expect(page.getByText('Lançamento automático')).toBeVisible()
  const filter = page.getByLabel('Quem encerrou')
  await expect(filter).toBeVisible()

  await filter.click()
  await expect(
    page.getByRole('option', { name: `${otherAgentUser!.name} (inativo)`, exact: true }),
  ).toBeVisible()
  await page.getByRole('option', { name: agentDisplayName(seed.agent), exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`[?&]usuario=${agentUser!.id}(&|$)`))
  await expect(
    page.getByText(`Você vê os chamados que ${agentDisplayName(seed.agent)} encerrou.`),
  ).toBeVisible()

  await page.getByLabel('Encerrados desde').fill(today())
  await expect(page.getByText(/1 chamado encerrado desde .* ainda não lançado\./)).toBeVisible()
  await page.getByRole('button', { name: 'Subir lote' }).click()
  const subir = page.getByRole('dialog', { name: 'Subir lote' })
  await subir.getByRole('button', { name: 'Subir lote' }).click()
  await expect(page.getByText('Lote enviado')).toBeVisible()

  await expect
    .poll(
      async () => {
        await drainRobotQueue()
        return (await statusOf(page, agentUser!.id)).errors.some(
          (item) => item.ticketId === seed.ticketId,
        )
      },
      { timeout: 30_000 },
    )
    .toBe(true)
  const protocol = (await statusOf(page, agentUser!.id)).errors.find(
    (item) => item.ticketId === seed.ticketId,
  )!.protocol

  // A tabela de erros mostra os títulos em português.
  const adminRow = page.getByRole('row', { name: new RegExp(protocol) })
  await expect(adminRow).toBeVisible({ timeout: 15_000 })
  await expect(adminRow.getByText(`Encerrado por ${agentDisplayName(seed.agent)}`)).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Tentativas' })).toBeVisible()

  // Supervisor: abre a tela, vê o filtro do setor e o Tentar de novo nos erros.
  await clearSession(page)
  await signIn(page, seed.supervisor, userPassword)
  await page.goto('/admin/legado')
  await expect(page).toHaveURL(/\/admin\/legado$/)
  await expect(page.getByRole('heading', { name: 'Sistema legado' })).toBeVisible()
  await expect(page.getByText(`Você vê os chamados do setor ${seed.sector.name}.`)).toBeVisible()
  await expect(page.getByText('Lançamento automático')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Retomar lançamentos' })).toHaveCount(0)
  await page.getByLabel('Quem encerrou').click()
  await page.getByRole('option', { name: agentDisplayName(seed.agent), exact: true }).click()
  await expect(
    page.getByText(
      `Você vê os chamados que ${agentDisplayName(seed.agent)} encerrou, no setor ${seed.sector.name}.`,
    ),
  ).toBeVisible()
  expect((await page.request.get('/api/legacy-launch/status')).status()).toBe(200)
  expect((await page.request.get('/api/legacy-launch/users')).status()).toBe(200)
  expect((await page.request.get('/api/legacy-launch-settings')).status()).toBe(403)

  const supervisorRow = page.getByRole('row', { name: new RegExp(protocol) })
  await expect(supervisorRow).toBeVisible({ timeout: 15_000 })
  await expect(
    supervisorRow.getByRole('button', { name: `Tentar de novo o protocolo ${protocol}` }),
  ).toBeVisible()
  await expect(
    supervisorRow.getByRole('button', { name: `Lançado manualmente o protocolo ${protocol}` }),
  ).toBeVisible()

  // Atendente: só os chamados dele, sem filtro, sem automático e com o Lançado manualmente.
  await clearSession(page)
  await signIn(page, seed.agent, userPassword)
  await page.goto('/admin/legado')
  await expect(page).toHaveURL(/\/admin\/legado$/)
  await expect(page.getByText('Meus chamados')).toBeVisible()
  await expect(page.getByText('Você vê só os chamados que você encerrou.')).toBeVisible()
  await expect(page.getByLabel('Quem encerrou')).toHaveCount(0)
  await expect(page.getByText('Lançamento automático')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Retomar lançamentos' })).toHaveCount(0)
  expect((await page.request.get('/api/legacy-launch/status')).status()).toBe(200)
  expect((await page.request.get('/api/legacy-launch/users')).status()).toBe(403)

  const agentRow = page.getByRole('row', { name: new RegExp(protocol) })
  await expect(agentRow).toBeVisible({ timeout: 15_000 })
  await expect(
    agentRow.getByRole('button', { name: `Tentar de novo o protocolo ${protocol}` }),
  ).toHaveCount(0)
  await agentRow
    .getByRole('button', { name: `Lançado manualmente o protocolo ${protocol}` })
    .click()
  const manual = page.getByRole('dialog', { name: 'Lançado manualmente' })
  await expect(manual).toBeVisible()
  const legacyNumber = unique().id
  await manual.getByLabel('Número no 4R (opcional)').fill(legacyNumber)
  await manual.getByRole('button', { name: 'Marcar como lançado' }).click()
  await expect(page.getByText('Chamado marcado como Lançado manualmente')).toBeVisible()
  await expect(page.getByRole('row', { name: new RegExp(protocol) })).toHaveCount(0)

  const afterMark = await statusOf(page)
  expect(afterMark.errors.some((item) => item.ticketId === seed.ticketId)).toBe(false)
  expect(afterMark.launched).toBeGreaterThanOrEqual(1)

  // De volta ao administrador: o filtro recorta o Andamento e os erros.
  await clearSession(page)
  await signIn(page, admin.email, admin.password)
  await page.goto(`/admin/legado?usuario=${agentUser!.id}`)
  await expect(page.getByText('Nenhum lançamento com erro.')).toBeVisible({ timeout: 15_000 })
  const agentStatus = await statusOf(page, agentUser!.id)
  expect(agentStatus.launched).toBeGreaterThanOrEqual(1)
  expect(agentStatus.errors).toHaveLength(0)

  const none = await statusOf(page, otherAgentUser!.id)
  expect(none.launched + none.pending + none.failed).toBe(0)

  // Desktop: Lançar em lote e Andamento lado a lado; no celular, empilhados.
  await page.setViewportSize({ width: 1280, height: 900 })
  const lote = page.getByRole('region', { name: 'Lançar em lote' })
  const andamento = page.getByRole('region', { name: 'Andamento' })
  await expect
    .poll(async () => {
      const [first, second] = [await lote.boundingBox(), await andamento.boundingBox()]
      return first !== null && second !== null && Math.abs(first.y - second.y) < 2
    })
    .toBe(true)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect
    .poll(async () => {
      const [first, second] = [await lote.boundingBox(), await andamento.boundingBox()]
      return first !== null && second !== null && second.y >= first.y + first.height - 1
    })
    .toBe(true)
})

test('a pausa do lançamento aparece só no sino do administrador, e o Retomar a limpa', async ({
  page,
  baseURL,
  onlySectors,
}) => {
  const { sector, agent, supervisor } = await seedSector(baseURL!)
  await connectTestSector(baseURL!, sector.id)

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
  await onlySectors(sector.id)

  await signIn(page, admin.email, admin.password)
  const bell = page.getByRole('banner').getByRole('button', { name: /^Notificações/ })
  await expect(bell).toHaveAccessibleName('Notificações, 1 pendente')

  await bell.click()
  const popover = page.getByRole('dialog')
  await popover.getByRole('link', { name: /Lançamento no legado pausado/ }).click()
  await expect(page).toHaveURL(/\/admin\/legado$/)

  const alert = page.getByRole('alert').filter({ hasText: 'Lançamento pausado' })
  await expect(alert).toContainText(`O login no legado foi recusado em ${expectedPausedAt}`)
  await expect(alert).toContainText('Nada foi perdido')
  await expect(alert).toContainText('continua Na fila')

  await clearSession(page)
  await signIn(page, agent, userPassword)
  await expect(bell).toHaveAccessibleName('Notificações')
  await bell.click()
  await expect(page.getByRole('dialog').getByText('Nenhuma notificação.')).toBeVisible()
  await expect(
    page.getByRole('dialog').getByRole('link', { name: /Lançamento no legado pausado/ }),
  ).toHaveCount(0)
  await page.keyboard.press('Escape')

  await clearSession(page)
  await signIn(page, supervisor, userPassword)
  await expect(bell).toHaveAccessibleName('Notificações')
  await bell.click()
  await expect(page.getByRole('dialog').getByText('Nenhuma notificação.')).toBeVisible()
  await expect(
    page.getByRole('dialog').getByRole('link', { name: /Lançamento no legado pausado/ }),
  ).toHaveCount(0)
  await page.keyboard.press('Escape')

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

test('o alerta e o sino mostram a hora da retomada automática e o esgotamento', async ({
  page,
  baseURL,
  onlySectors,
}) => {
  const { sector } = await seedSector(baseURL!)
  await connectTestSector(baseURL!, sector.id)

  const pad = (n: number) => String(n).padStart(2, '0')
  const expectedDateTime = (iso: string) => {
    const date = new Date(iso)
    return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} às ${pad(date.getHours())}:${pad(date.getMinutes())}`
  }
  const pausedAt = '2026-12-03T11:41:00.000Z'
  const resumeAt = '2026-12-03T11:56:00.000Z'
  const exhaustedReason =
    'O legado ficou fora do ar; as tentativas automáticas acabaram e a fila precisa de ação manual'

  type Settings = {
    automaticEnabled: boolean
    paused: boolean
    pausedReason: string | null
    pausedResumeAt: string | null
    consecutiveFailures: number
  }
  type Pause = { reason: string; at: string; resumeAt: string | null } | null
  let settings: Settings = {
    automaticEnabled: false,
    paused: true,
    pausedReason: 'O legado ficou fora do ar',
    pausedResumeAt: resumeAt,
    consecutiveFailures: 3,
  }
  let pause: Pause = {
    reason: settings.pausedReason!,
    at: pausedAt,
    resumeAt,
  }

  await page.route('**/api/legacy-launch-settings', (route) => route.fulfill({ json: settings }))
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
  await onlySectors(sector.id)

  await signIn(page, admin.email, admin.password)
  const bell = page.getByRole('banner').getByRole('button', { name: /^Notificações/ })
  await bell.click()
  const popover = page.getByRole('dialog')
  const item = popover.getByRole('link', { name: /Lançamento no legado pausado/ })
  await expect(item).toContainText('O legado ficou fora do ar')
  await expect(item).toContainText(`Retomada automática em ${expectedDateTime(resumeAt)}.`)
  await item.click()
  await expect(page).toHaveURL(/\/admin\/legado$/)

  const alert = page.getByRole('alert').filter({ hasText: 'Lançamento pausado' })
  await expect(alert).toContainText(
    `O legado ficou fora do ar em ${expectedDateTime(pausedAt)}. O robô retoma sozinho em ${expectedDateTime(resumeAt)}.`,
  )

  settings = {
    ...settings,
    pausedReason: exhaustedReason,
    pausedResumeAt: null,
    consecutiveFailures: 3,
  }
  pause = { reason: exhaustedReason, at: pausedAt, resumeAt: null }
  await page.reload()
  await expect(alert).toContainText(exhaustedReason)
  await expect(alert).toContainText('O robô não vai retomar sozinho; use Retomar lançamentos.')
  await bell.click()
  await expect(item).toContainText(exhaustedReason)
  await expect(item).toContainText('Retome em Configurações › Sistema legado.')
})

test('a ficha mostra a situação do lançamento e o Tentar de novo do supervisor', async ({
  page,
  baseURL,
}) => {
  const { ticketId, agent, otherAgent, supervisor } = await seedClosedTicket(baseURL!)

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

  await clearSession(page)
  await signIn(page, supervisor, userPassword)
  await page.goto(`/atendimentos/${ticketId}`)
  const banner = page.getByRole('status', { name: 'Lançamento no 4R' })
  await expect(banner).toBeVisible({ timeout: 15_000 })
  await expect(banner).toContainText('Erro')
  await expect(banner).toContainText(reason)
  await banner.getByRole('button', { name: 'Tentar de novo' }).click()

  await expect(banner).toContainText('Na fila')
  await expect(banner.getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0)

  await clearSession(page)
  await signIn(page, agent, userPassword)
  await page.goto(`/atendimentos/${ticketId}`)
  const ficha = page.getByRole('region', { name: 'Atendimento' })
  await expect(ficha).toBeVisible()
  await expect(ficha.getByRole('status', { name: 'Lançamento no 4R' })).toHaveCount(0)

  const closerRetry = await page.request.post(`/api/legacy-launch/${ticketId}/retry`)
  expect(closerRetry.status()).toBe(409)
  expect(await closerRetry.json()).toEqual({
    error: 'O lançamento não está com erro ou já está sendo tentado.',
  })
  await clearSession(page)
  await signIn(page, otherAgent, userPassword)
  expect((await page.request.post(`/api/legacy-launch/${ticketId}/retry`)).status()).toBe(403)
  const other = await seedSector(baseURL!)
  await clearSession(page)
  await signIn(page, other.supervisor, userPassword)
  expect((await page.request.post(`/api/legacy-launch/${ticketId}/retry`)).status()).toBe(403)
})

test('a ficha mostra o número e a data do lançamento concluído', async ({ page, baseURL }) => {
  const seed = await seedClosedTicket(baseURL!)
  await configureLegacyMappings(baseURL!, seed)

  await signIn(page, admin.email, admin.password)
  const detail = await json<{ protocol: string }>(
    await page.request.get(`/api/tickets/${seed.ticketId}`),
  )
  const batch = await page.request.post('/api/legacy-launch/batch', { data: { since: today() } })
  expect(batch.ok()).toBeTruthy()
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

test('a ficha mostra o Lançado manualmente com o número, quem marcou e a data', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedTicket(baseURL!)

  await signIn(page, admin.email, admin.password)
  const manual = await page.request.post(`/api/legacy-launch/${seed.ticketId}/manual`, {
    data: { legacyNumber: '005432' },
  })
  expect(manual.status()).toBe(204)

  await clearSession(page)
  await signIn(page, seed.supervisor, userPassword)
  await page.goto(`/atendimentos/${seed.ticketId}`)
  const banner = page.getByRole('status', { name: 'Lançamento no 4R' })
  await expect(banner).toBeVisible({ timeout: 15_000 })
  await expect(banner).toContainText('Lançado manualmente')
  await expect(banner).toContainText('nº 005432')
  await expect(banner).toContainText('Administrador E2E')
  await expect(banner).toContainText(/\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/)
  await expect(banner.getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0)
})

test('a ficha mostra o Lançado manualmente sem número, sem o nº solto', async ({
  page,
  baseURL,
}) => {
  const seed = await seedClosedTicket(baseURL!)

  await signIn(page, admin.email, admin.password)
  const manual = await page.request.post(`/api/legacy-launch/${seed.ticketId}/manual`)
  expect(manual.status()).toBe(204)

  await clearSession(page)
  await signIn(page, seed.supervisor, userPassword)
  await page.goto(`/atendimentos/${seed.ticketId}`)
  const banner = page.getByRole('status', { name: 'Lançamento no 4R' })
  await expect(banner).toBeVisible({ timeout: 15_000 })
  await expect(banner).toContainText('Lançado manualmente')
  await expect(banner).not.toContainText('nº')
  await expect(banner).toContainText(
    /Marcado por Administrador E2E em \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/,
  )
  await expect(banner.getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0)
})
