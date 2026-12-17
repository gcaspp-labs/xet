import { expect, type Locator, type Page, type Route } from '@playwright/test'
import { admin, seedSector, signIn, test, userPassword } from './fixtures'

test.describe.configure({ mode: 'serial' })

const pauseMessage =
  'O lançamento está pausado por falhas seguidas. Retome em Configurações › Sistema legado.'
const failedReason = 'Módulo não configurado: Social sem Sistema no legado'
const refusalMessage =
  'Só um atendimento Não enviado ou com Erro pode ser marcado como Lançado manualmente.'

type State = 'notSent' | 'queued' | 'sending' | 'launched' | 'manual' | 'failed' | 'notApplicable'

type Row = {
  id: number
  protocol: string
  name: string
  state: State
  legacyNumber?: string
  markedBy?: string
  // The API only sends the block to whoever may see the column for that ticket.
  hasLaunch?: boolean
}

function ticketRow(row: Row, sectorId: number, sectorName: string) {
  return {
    id: row.id,
    protocol: row.protocol,
    closureType: row.state === 'notApplicable' ? 'cancelled' : 'resolved',
    channel: 'whatsapp',
    closedAt: '2026-12-08T12:00:00-03:00',
    subject: `Assunto ${row.name}`,
    contact: {
      id: row.id,
      name: row.name,
      phone: `55119999900${String(row.id).padStart(2, '0')}`,
      registered: true,
      photoVersion: null,
    },
    organizationName: 'Prefeitura de Itu',
    municipalityName: 'Itu',
    sector: { id: sectorId, name: sectorName },
    assignee: null,
    transferredTo: null,
    mergedInto: null,
    modules: ['Folha'],
    match: null,
    legacyLaunch:
      row.hasLaunch === false
        ? null
        : {
            state: row.state,
            legacyNumber:
              row.state === 'launched'
                ? '458721'
                : row.state === 'manual'
                  ? (row.legacyNumber ?? null)
                  : null,
            launchedAt: row.state === 'launched' ? '2026-12-07T15:10:00-03:00' : null,
            errorReason: row.state === 'failed' ? failedReason : null,
            markedBy:
              row.state === 'manual' ? { id: 9, name: row.markedBy ?? 'Ana Paula Souza' } : null,
            markedAt: row.state === 'manual' ? '2026-12-08T14:32:00-03:00' : null,
            canRetry: row.state === 'failed',
          },
  }
}

async function mockLegacyList(
  page: Page,
  rows: Row[],
  sector: { id: number; name: string },
  options: { paused?: boolean } = {},
) {
  const state = { paused: options.paused ?? false, refuse: false }
  const withState = () => rows.map((row) => ticketRow(row, sector.id, sector.name))

  const handle = async (route: Route) => {
    const url = new URL(route.request().url())
    const path = url.pathname
    if (path === '/api/closed-tickets') {
      const statuses = url.searchParams.getAll('legacyStatus').flatMap((value) => value.split(','))
      const items = withState().filter(
        (item) =>
          statuses.length === 0 ||
          (item.legacyLaunch !== null && statuses.includes(item.legacyLaunch.state)),
      )
      await route.fulfill({
        json: { items, total: items.length, page: 1, pageSize: 20 },
      })
      return
    }
    const manual = path.match(/^\/api\/legacy-launch\/(\d+)\/manual$/)
    if (manual) {
      const row = rows.find((item) => item.id === Number(manual[1]))!
      if (route.request().method() === 'DELETE') {
        row.state = 'notSent'
        row.legacyNumber = undefined
        row.markedBy = undefined
        await route.fulfill({ status: 204, body: '' })
        return
      }
      if (state.refuse) {
        row.state = 'launched'
        row.legacyNumber = '458721'
        row.markedBy = undefined
        await route.fulfill({ status: 409, json: { error: refusalMessage } })
        return
      }
      const body = route.request().postDataJSON() as { legacyNumber?: string }
      row.state = 'manual'
      row.legacyNumber = body.legacyNumber
      row.markedBy = 'Ana Paula Souza'
      await route.fulfill({ status: 204, body: '' })
      return
    }
    const action = path.match(/^\/api\/legacy-launch\/(\d+)\/(enqueue|retry)$/)
    if (!action) {
      await route.continue()
      return
    }
    const id = Number(action[1])
    if (action[2] === 'retry' && state.paused) {
      await route.fulfill({ status: 409, json: { error: pauseMessage } })
      return
    }
    const row = rows.find((item) => item.id === id)!
    row.state = 'queued'
    await route.fulfill({ status: 204, body: '' })
  }

  await page.route('**/api/closed-tickets**', handle)
  await page.route('**/api/legacy-launch/**', handle)
  return state
}

const rowsOf = (page: Page) => page.getByRole('table').locator('tbody').getByRole('row')
const rowOf = (page: Page, row: Row) => rowsOf(page).filter({ hasText: row.name })
const actionsTrigger = (scope: Locator) =>
  scope.getByRole('button', { name: 'Ações do status no legado' })

async function chooseAction(page: Page, scope: Locator, name: string) {
  await actionsTrigger(scope).click()
  await page.getByRole('menuitem', { name, exact: true }).click()
  await expect(page.getByRole('menu')).toHaveCount(0)
}

function legacyRows(): Row[] {
  return [
    { id: 1, protocol: '2026-000001', name: 'Rita Não Enviado', state: 'notSent' },
    { id: 2, protocol: '2026-000002', name: 'Paulo Na Fila', state: 'queued' },
    { id: 3, protocol: '2026-000003', name: 'Lúcia Enviando', state: 'sending' },
    { id: 4, protocol: '2026-000004', name: 'Marcos Lançado', state: 'launched' },
    { id: 5, protocol: '2026-000005', name: 'Regina Erro', state: 'failed' },
    { id: 6, protocol: '2026-000006', name: 'Aline Cancelado', state: 'notApplicable' },
    { id: 7, protocol: '2026-000007', name: 'Bruno Não Enviado', state: 'notSent' },
    {
      id: 8,
      protocol: '2026-000008',
      name: 'Sônia Manual',
      state: 'manual',
      legacyNumber: '4754',
      markedBy: 'Carlos Menezes',
    },
  ]
}

test('supervisor vê e opera os seis estados no computador e no celular', async ({
  page,
  baseURL,
}) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  const rows = legacyRows()
  const state = await mockLegacyList(page, rows, sector)

  await signIn(page, supervisor, userPassword)
  await page.goto('/atendimentos')
  await expect(page.getByRole('heading', { name: 'Atendimentos' })).toBeVisible()
  await expect(
    page.getByRole('table').getByRole('columnheader', { name: 'Status no legado' }),
  ).toBeVisible()
  await expect(
    page.getByRole('table').getByRole('button', { name: 'Status no legado', exact: true }),
  ).toBeVisible()

  const [notSent, queued, sending, launched, failed, notApplicable] = rows
  await expect(rowOf(page, notSent)).toContainText('Não enviado')
  await expect(rowOf(page, queued)).toContainText('Na fila')
  await expect(rowOf(page, sending)).toContainText('Enviando')
  await expect(rowOf(page, launched)).toContainText('Lançado')
  await expect(rowOf(page, launched).getByText('nº 458721', { exact: true })).toHaveCount(0)
  await expect(rowOf(page, launched).getByText('07/12/2026 15:10', { exact: true })).toHaveCount(0)
  await expect(rowOf(page, failed)).toContainText('Erro')
  await expect(rowOf(page, notApplicable)).toContainText('Não se aplica')
  await expect(actionsTrigger(rowOf(page, notSent))).toBeVisible()
  await expect(rowOf(page, queued).getByRole('button')).toHaveCount(0)
  await expect(rowOf(page, sending).getByRole('button')).toHaveCount(0)
  await expect(actionsTrigger(rowOf(page, launched))).toHaveCount(0)
  await expect(rowOf(page, launched).getByRole('button')).toHaveCount(1)
  await expect(rowOf(page, notApplicable).getByRole('button')).toHaveCount(0)
  await expect(
    rowOf(page, failed).getByRole('button', {
      name: 'Erro no lançamento no legado, ver motivo',
    }),
  ).toBeVisible()
  await expect(actionsTrigger(rowOf(page, failed))).toBeVisible()

  await actionsTrigger(rowOf(page, failed)).click()
  await expect(page.getByRole('menuitem', { name: 'Tentar de novo' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Lançado manualmente' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Colocar na fila' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)
  await actionsTrigger(rowOf(page, notSent)).click()
  await expect(page.getByRole('menuitem', { name: 'Colocar na fila' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Lançado manualmente' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)

  const trigger = rowOf(page, failed).getByRole('button', {
    name: 'Erro no lançamento no legado, ver motivo',
  })
  const reasonCard = page.getByText('Motivo do erro')

  await trigger.hover()
  await expect(reasonCard).toBeVisible()
  await expect(page.getByText(failedReason).last()).toBeVisible()
  await page.getByRole('heading', { name: 'Atendimentos' }).hover()
  await expect(reasonCard).toHaveCount(0)

  await trigger.focus()
  await expect(reasonCard).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(reasonCard).toHaveCount(0)

  await page.getByRole('heading', { name: 'Atendimentos' }).click()
  await trigger.focus()
  await expect(reasonCard).toBeVisible()
  const box = await reasonCard.boundingBox()
  expect(box).not.toBeNull()
  await page.mouse.click(box!.x + box!.width / 2, box!.y + box!.height / 2)
  await expect(page).toHaveURL(/\/atendimentos$/)
  await expect(reasonCard).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Atendimentos' })).toBeVisible()

  await trigger.click()
  await expect(reasonCard).toBeVisible()
  await page.getByRole('heading', { name: 'Atendimentos' }).click()
  await expect(reasonCard).toHaveCount(0)

  await rowOf(page, queued).getByText('Na fila', { exact: true }).click()
  await expect(page).toHaveURL(/\/atendimentos$/)
  await chooseAction(page, rowOf(page, failed), 'Tentar de novo')
  await expect(page).toHaveURL(/\/atendimentos$/)
  await expect(rowOf(page, failed)).toContainText('Na fila')

  state.paused = true
  failed.state = 'failed'
  await page.reload()
  await expect(rowOf(page, failed)).toContainText('Erro')
  await chooseAction(page, rowOf(page, failed), 'Tentar de novo')
  await expect(page.getByText(pauseMessage)).toBeVisible()
  await expect(rowOf(page, failed)).toContainText('Erro')

  await chooseAction(page, rowOf(page, notSent), 'Colocar na fila')
  await expect(rowOf(page, notSent)).toContainText('Na fila')

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('table')).toHaveCount(0)
  const cards = page.getByRole('list', { name: 'Atendimentos' })
  await expect(cards).toContainText('Rita Não Enviado')
  await expect(cards).toContainText('Lúcia Enviando')
  await expect(cards).toContainText('Marcos Lançado')
  await expect(cards).toContainText('Regina Erro')
  await expect(cards).toContainText('Aline Cancelado')
  const failedCard = cards.locator('li').filter({ hasText: 'Regina Erro' })
  const extraCard = cards.locator('li').filter({ hasText: 'Bruno Não Enviado' })
  const launchedCard = cards.locator('li').filter({ hasText: 'Marcos Lançado' })
  const manualCard = cards.locator('li').filter({ hasText: 'Sônia Manual' })
  await expect(failedCard).toContainText('No legado')
  await expect(failedCard).toContainText('Erro')
  await expect(extraCard).toContainText('Não enviado')

  await expect(launchedCard.getByText('nº 458721', { exact: true })).toHaveCount(0)
  await launchedCard.getByRole('button', { name: 'Lançado no legado, ver detalhes' }).click()
  await expect(launchedCard.locator('[data-inline-detail]')).toContainText('nº 458721')
  await expect(launchedCard.locator('[data-inline-detail]')).toContainText('07/12/2026 15:10')
  await launchedCard.getByRole('button', { name: 'Lançado no legado, ver detalhes' }).click()
  await expect(launchedCard.locator('[data-inline-detail]')).toHaveCount(0)

  await expect(manualCard.getByText('nº 4754', { exact: true })).toHaveCount(0)
  await manualCard
    .getByRole('button', { name: 'Lançado manualmente no legado, ver detalhes' })
    .click()
  await expect(manualCard.locator('[data-inline-detail]')).toContainText('nº 4754')
  await expect(manualCard.locator('[data-inline-detail]')).toContainText(
    'Marcado por Carlos Menezes',
  )
  await expect(manualCard.locator('[data-inline-detail]')).toContainText('08/12/2026 14:32')

  await failedCard.getByRole('button', { name: 'Erro no lançamento no legado, ver motivo' }).click()
  await expect(failedCard.getByText('Motivo do erro')).toBeVisible()
  await expect(failedCard).toContainText(failedReason)
  await chooseAction(page, failedCard, 'Tentar de novo')
  await expect(failedCard.getByText(pauseMessage)).toBeVisible()
  await expect(failedCard).toContainText('Erro')

  await chooseAction(page, extraCard, 'Colocar na fila')
  await expect(extraCard).toContainText('Na fila')
})

test('Lançado e Lançado manualmente mostram nº, quem marcou e a data só no detalhe da etiqueta', async ({
  page,
  baseURL,
}) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  const rows = legacyRows()
  await mockLegacyList(page, rows, sector)
  await signIn(page, supervisor, userPassword)
  await page.goto('/atendimentos')

  const launched = rows[3]
  const manual = rows[7]
  const launchedRow = rowOf(page, launched)
  const manualRow = rowOf(page, manual)
  const heading = page.getByRole('heading', { name: 'Atendimentos' })
  const detailCard = page.locator('[data-detail-card]')

  await expect(launchedRow.getByText('nº 458721', { exact: true })).toHaveCount(0)
  await expect(launchedRow.getByText('07/12/2026 15:10', { exact: true })).toHaveCount(0)
  await expect(manualRow.getByText('nº 4754', { exact: true })).toHaveCount(0)
  await expect(manualRow.getByText('Marcado por Carlos Menezes', { exact: true })).toHaveCount(0)
  await expect(manualRow.getByText('08/12/2026 14:32', { exact: true })).toHaveCount(0)

  const launchedBadge = launchedRow.getByRole('button', {
    name: 'Lançado no legado, ver detalhes',
  })
  await launchedBadge.hover()
  await expect(detailCard).toBeVisible()
  await expect(detailCard).toContainText('Lançamento no legado')
  await expect(detailCard).toContainText('nº 458721')
  await expect(detailCard).toContainText('07/12/2026 15:10')
  await expect(detailCard).not.toContainText('Marcado por')
  await heading.hover()
  await expect(detailCard).toHaveCount(0)

  await launchedBadge.focus()
  await expect(detailCard).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(detailCard).toHaveCount(0)

  await heading.click()
  await launchedBadge.focus()
  await expect(detailCard).toBeVisible()
  await heading.click()
  await expect(detailCard).toHaveCount(0)
  await expect(page).toHaveURL(/\/atendimentos$/)

  await launchedBadge.click()
  await expect(detailCard).toBeVisible()
  await heading.click()
  await expect(detailCard).toHaveCount(0)

  const manualBadge = manualRow.getByRole('button', {
    name: 'Lançado manualmente no legado, ver detalhes',
  })
  await manualBadge.hover()
  await expect(detailCard).toBeVisible()
  await expect(detailCard).toContainText('Lançamento no legado')
  await expect(detailCard).toContainText('nº 4754')
  await expect(detailCard).toContainText('Marcado por Carlos Menezes')
  await expect(detailCard).toContainText('08/12/2026 14:32')
  await heading.hover()
  await expect(detailCard).toHaveCount(0)
})

test('o menu ⋯ abre e fecha pelo teclado e executa a ação com Enter', async ({ page, baseURL }) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  const rows = legacyRows()
  await mockLegacyList(page, rows, sector)
  await signIn(page, supervisor, userPassword)
  await page.goto('/atendimentos')

  const notSent = rows[0]
  const trigger = actionsTrigger(rowOf(page, notSent))
  await trigger.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menuitem', { name: 'Colocar na fila', exact: true })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(
    page.getByRole('menuitem', { name: 'Lançado manualmente', exact: true }),
  ).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)

  await trigger.focus()
  await page.keyboard.press(' ')
  await expect(page.getByRole('menuitem', { name: 'Colocar na fila', exact: true })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Colocar na fila', exact: true })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(rowOf(page, notSent)).toContainText('Na fila')
})

test('o filtro Status no legado escolhe vários, fica no endereço e recorta a lista', async ({
  page,
  baseURL,
}) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  const rows = legacyRows()
  await mockLegacyList(page, rows, sector)
  await signIn(page, supervisor, userPassword)
  await page.goto('/atendimentos')
  await expect(rowsOf(page)).toHaveCount(rows.length)

  const open = () =>
    page.getByRole('table').getByRole('button', { name: 'Status no legado', exact: true }).click()
  const apply = () => page.getByRole('button', { name: 'Aplicar', exact: true }).click()

  await open()
  await page.getByRole('checkbox', { name: 'Erro' }).click()
  await page.getByRole('checkbox', { name: 'Não enviado' }).click()
  await expect(page).not.toHaveURL(/status-legado/)
  await apply()
  await expect(page).toHaveURL(/status-legado=notSent%2Cfailed/)
  await expect(page.getByText('Status no legado: Não enviado, Erro')).toBeVisible()
  await expect(rowsOf(page)).toHaveCount(3)
  await expect(page.getByRole('table')).toContainText('Regina Erro')
  await expect(page.getByRole('table')).toContainText('Rita Não Enviado')
  await expect(page.getByRole('table')).not.toContainText('Marcos Lançado')

  await page.reload()
  await expect(page).toHaveURL(/status-legado=notSent%2Cfailed/)
  await expect(page.getByText('Status no legado: Não enviado, Erro')).toBeVisible()
  await expect(rowsOf(page)).toHaveCount(3)

  await open()
  await expect(page.getByRole('checkbox', { name: 'Erro' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Não enviado' })).toBeChecked()
  await page.getByRole('checkbox', { name: 'Erro' }).click()
  await page.getByRole('checkbox', { name: 'Não enviado' }).click()
  await apply()
  await expect(page).not.toHaveURL(/status-legado/)
  await expect(rowsOf(page)).toHaveCount(rows.length)
})

test('o resto da linha continua abrindo a ficha; o status não', async ({ page, baseURL }) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  await mockLegacyList(page, legacyRows(), sector)
  await signIn(page, supervisor, userPassword)
  await page.goto('/atendimentos')

  await rowsOf(page)
    .filter({ hasText: 'Marcos Lançado' })
    .getByRole('cell')
    .filter({ hasText: 'Encerrado' })
    .click({ force: true })
  await expect(page).toHaveURL(/\/atendimentos\/4$/)
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Atendimentos' })).toBeVisible()

  await rowOf(page, legacyRows()[1]).getByText('Na fila', { exact: true }).click()
  await expect(page).toHaveURL(/\/atendimentos$/)
})

test('administrador vê a coluna e as ações', async ({ page, baseURL }) => {
  const { sector } = await seedSector(baseURL!)
  await mockLegacyList(page, legacyRows(), sector)
  await signIn(page, admin.email, admin.password)
  await page.goto('/atendimentos')
  await expect(
    page.getByRole('table').getByRole('columnheader', { name: 'Status no legado' }),
  ).toBeVisible()
  await expect(
    page.getByRole('table').getByRole('button', { name: 'Status no legado', exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('button', { name: 'Ações do status no legado' }).first(),
  ).toBeVisible()
})

test('supervisor vê o Lançado manualmente, marca e desfaz', async ({ page, baseURL }) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  const rows = legacyRows()
  await mockLegacyList(page, rows, sector)
  await signIn(page, supervisor, userPassword)
  await page.goto('/atendimentos')

  const manual = rows[7]
  const manualRow = rowOf(page, manual)
  const detailCard = page.locator('[data-detail-card]')
  await expect(manualRow).toContainText('Lançado manualmente')
  await expect(manualRow.getByText('nº 4754', { exact: true })).toHaveCount(0)
  await expect(manualRow.getByText('Marcado por Carlos Menezes', { exact: true })).toHaveCount(0)
  await expect(manualRow.getByText('08/12/2026 14:32', { exact: true })).toHaveCount(0)
  await manualRow
    .getByRole('button', { name: 'Lançado manualmente no legado, ver detalhes' })
    .hover()
  await expect(detailCard).toContainText('nº 4754')
  await expect(detailCard).toContainText('Marcado por Carlos Menezes')
  await expect(detailCard).toContainText('08/12/2026 14:32')
  await page.getByRole('heading', { name: 'Atendimentos' }).hover()
  await actionsTrigger(manualRow).click()
  await expect(page.getByRole('menuitem', { name: 'Desfazer', exact: true })).toBeVisible()
  await expect(
    page.getByRole('menuitem', { name: 'Lançado manualmente', exact: true }),
  ).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)

  const notSent = rows[0]
  await expect(rowOf(page, notSent).getByRole('button', { name: 'Colocar na fila' })).toHaveCount(0)
  await chooseAction(page, rowOf(page, notSent), 'Lançado manualmente')
  const markDialog = page.getByRole('dialog')
  await expect(markDialog.getByRole('heading', { name: 'Lançado manualmente' })).toBeVisible()
  await markDialog.getByLabel('Número no 4R (opcional)').fill('9001')
  await markDialog.getByRole('button', { name: 'Marcar como lançado' }).click()
  await expect(markDialog).toHaveCount(0)
  const markedRow = rowOf(page, notSent)
  await expect(markedRow).toContainText('Lançado manualmente')
  await expect(markedRow.getByText('nº 9001', { exact: true })).toHaveCount(0)
  await expect(markedRow.getByText('Marcado por Ana Paula Souza', { exact: true })).toHaveCount(0)
  await expect(markedRow).not.toContainText('Não enviado')
  await markedRow
    .getByRole('button', { name: 'Lançado manualmente no legado, ver detalhes' })
    .hover()
  await expect(detailCard).toContainText('nº 9001')
  await expect(detailCard).toContainText('Marcado por Ana Paula Souza')
  await expect(detailCard).toContainText('08/12/2026 14:32')
  await page.getByRole('heading', { name: 'Atendimentos' }).hover()
  await expect(actionsTrigger(markedRow)).toBeVisible()

  await chooseAction(page, markedRow, 'Desfazer')
  const undoDialog = page.getByRole('dialog')
  await expect(
    undoDialog.getByRole('heading', { name: 'Desfazer Lançado manualmente' }),
  ).toBeVisible()
  await undoDialog.getByRole('button', { name: 'Voltar para Não enviado' }).click()
  await expect(undoDialog).toHaveCount(0)
  await expect(markedRow).toContainText('Não enviado')
  await expect(actionsTrigger(markedRow)).toBeVisible()

  const failed = rows[4]
  await chooseAction(page, rowOf(page, failed), 'Lançado manualmente')
  await page.getByRole('dialog').getByRole('button', { name: 'Marcar como lançado' }).click()
  const failedRow = rowOf(page, failed)
  await expect(failedRow).toContainText('Lançado manualmente')
  await expect(failedRow.getByText(/^nº \d+$/)).toHaveCount(0)
  await expect(failedRow.getByText('Marcado por Ana Paula Souza', { exact: true })).toHaveCount(0)
  await expect(failedRow.getByText('08/12/2026 14:32', { exact: true })).toHaveCount(0)
  await failedRow
    .getByRole('button', { name: 'Lançado manualmente no legado, ver detalhes' })
    .hover()
  await expect(detailCard).not.toContainText('nº')
  await expect(detailCard).toContainText('Marcado por Ana Paula Souza')
  await expect(detailCard).toContainText('08/12/2026 14:32')
  await page.getByRole('heading', { name: 'Atendimentos' }).hover()
  await expect(actionsTrigger(failedRow)).toBeVisible()
})

test('a recusa da API aparece na linha, com o motivo em português', async ({ page, baseURL }) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  const rows = legacyRows()
  const state = await mockLegacyList(page, rows, sector)
  await signIn(page, supervisor, userPassword)
  await page.goto('/atendimentos')

  state.refuse = true
  const notSent = rows[0]
  await chooseAction(page, rowOf(page, notSent), 'Lançado manualmente')
  await page.getByRole('dialog').getByRole('button', { name: 'Marcar como lançado' }).click()
  await expect(page.getByText(refusalMessage)).toBeVisible()
  const row = rowOf(page, notSent)
  await expect(row).toContainText('Lançado')
  await expect(row.getByText('nº 458721', { exact: true })).toHaveCount(0)
  await expect(actionsTrigger(row)).toHaveCount(0)
  await expect(row.getByRole('button')).toHaveCount(1)
  await row.getByRole('button', { name: 'Lançado no legado, ver detalhes' }).hover()
  await expect(page.locator('[data-detail-card]')).toContainText('nº 458721')
  await expect(page).toHaveURL(/\/atendimentos$/)
})

test('atendente vê a coluna só nos chamados que ele encerrou, com Tentar de novo em Erro', async ({
  page,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const rows = legacyRows().map((row) => ({ ...row, hasLaunch: row.id <= 2 }))
  rows[0].state = 'notSent'
  rows[1].state = 'failed'
  await mockLegacyList(page, rows, sector)
  await signIn(page, agent, userPassword)
  await page.goto('/atendimentos')

  await expect(page.getByRole('columnheader', { name: 'Status no legado' })).toBeVisible()
  await expect(
    page.getByRole('table').getByRole('button', { name: 'Status no legado', exact: true }),
  ).toBeVisible()
  const [manual, failed] = rows
  await expect(rowOf(page, manual)).toContainText('Não enviado')
  await actionsTrigger(rowOf(page, manual)).click()
  await expect(
    page.getByRole('menuitem', { name: 'Lançado manualmente', exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Colocar na fila', exact: true })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await chooseAction(page, rowOf(page, manual), 'Lançado manualmente')
  await page.getByRole('dialog').getByRole('button', { name: 'Marcar como lançado' }).click()
  const manualRow = rowOf(page, manual)
  await expect(manualRow).toContainText('Lançado manualmente')
  await expect(manualRow.getByText('Marcado por Ana Paula Souza', { exact: true })).toHaveCount(0)
  await expect(actionsTrigger(manualRow)).toHaveCount(0)
  await expect(
    manualRow.getByRole('button', { name: 'Lançado manualmente no legado, ver detalhes' }),
  ).toBeVisible()
  await expect(rowOf(page, failed)).toContainText('Erro')
  const failedRow = rowOf(page, failed)
  await expect(actionsTrigger(failedRow)).toBeVisible()
  await actionsTrigger(failedRow).click()
  await expect(page.getByRole('menuitem', { name: 'Tentar de novo', exact: true })).toBeVisible()
  await expect(
    page.getByRole('menuitem', { name: 'Lançado manualmente', exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Colocar na fila', exact: true })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toHaveCount(0)

  const other = rows[3]
  await expect(rowOf(page, other).getByRole('cell').last()).toBeEmpty()
  await expect(rowOf(page, other).getByRole('button')).toHaveCount(0)

  await chooseAction(page, failedRow, 'Tentar de novo')
  await expect(failedRow).toContainText('Na fila')

  await page.setViewportSize({ width: 390, height: 844 })
  const cards = page.getByRole('list', { name: 'Atendimentos' })
  await expect(cards).toContainText('Rita Não Enviado')
  const otherCard = cards.locator('li').filter({ hasText: 'Marcos Lançado' })
  await expect(otherCard).not.toContainText('No legado')
  const manualCard = cards.locator('li').filter({ hasText: 'Rita Não Enviado' })
  await expect(manualCard).toContainText('No legado')
  await expect(manualCard).toContainText('Lançado manualmente')
  await expect(actionsTrigger(manualCard)).toHaveCount(0)
})

test('ao rolar, a coluna Status no legado passa por baixo do cabeçalho fixo', async ({
  page,
  baseURL,
}) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  await mockLegacyList(page, legacyRows(), sector)
  await page.setViewportSize({ width: 1620, height: 480 })
  await signIn(page, supervisor, userPassword)
  await page.goto('/atendimentos')
  await expect(page.getByRole('table')).toBeVisible()

  const covered = await page.evaluate(() => {
    const container = document.querySelector<HTMLElement>('[data-slot="table-container"]')
    if (!container) return false
    container.scrollTop = container.scrollHeight
    const thead = container.querySelector('thead')
    if (!thead) return false
    const head = thead.getBoundingClientRect()
    for (const row of container.querySelectorAll('tbody tr')) {
      const cell = row.querySelector('td:last-child')
      if (!cell) continue
      const rect = cell.getBoundingClientRect()
      if (rect.top < head.bottom && rect.bottom > head.top) {
        const y = Math.max(rect.top, head.top) + 2
        const hit = document.elementFromPoint(rect.left + 8, y)
        return Boolean(hit?.closest('thead'))
      }
    }
    return false
  })
  expect(covered).toBe(true)
})
