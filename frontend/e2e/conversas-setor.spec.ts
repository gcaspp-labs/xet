import { execFileSync } from 'node:child_process'
import { expect, type APIRequestContext, type Page, type Route } from '@playwright/test'
import {
  admin,
  adminApi,
  e2eDbContainer,
  json,
  ok,
  seedSector,
  signIn,
  test,
  unique,
  userPassword,
} from './fixtures'

async function receive(api: APIRequestContext, sectorId: number, contactName: string) {
  const { id, phone } = unique()
  ok(
    await api.post(`/api/test/messaging/sectors/${sectorId}/receive`, {
      data: {
        externalMessageId: `E2E-${id}`,
        phone,
        contactName,
        body: 'Mensagem de teste',
      },
    }),
  )
}

async function ticketOf(api: APIRequestContext, sectorId: number, contactName: string) {
  const tickets = await json<{ id: number; status: string; contact: { name: string } }[]>(
    await api.get(`/api/sectors/${sectorId}/tickets`),
  )
  const found = tickets.find((ticket) => ticket.contact.name === contactName)
  expect(found).toBeTruthy()
  return found!
}

async function seedSectorTickets(api: APIRequestContext, sectorId: number) {
  const { id } = unique()
  const queued = `Fila ${id}`
  const pending = `Pendente ${id}`
  const mine = `Meu chamado ${id}`

  await receive(api, sectorId, queued)

  await receive(api, sectorId, pending)
  const pendingTicket = await ticketOf(api, sectorId, pending)
  ok(await api.post(`/api/tickets/${pendingTicket.id}/assign`))
  ok(
    await api.post(`/api/tickets/${pendingTicket.id}/pending`, {
      data: { reason: 'Aguardando o retorno do órgão' },
    }),
  )

  await receive(api, sectorId, mine)
  const mineTicket = await ticketOf(api, sectorId, mine)
  ok(await api.post(`/api/tickets/${mineTicket.id}/assign`))

  return { queued, pending, mine, mineTicketId: mineTicket.id }
}

const pickerOf = (page: Page) => page.getByRole('combobox', { name: 'Setor', exact: true })
const myTicketsOf = (page: Page) => page.getByRole('navigation', { name: 'Meus chamados' })
const panelOf = (page: Page) =>
  page.getByRole('region', { name: 'Fila, pendentes, em atendimento e histórico' })

test('seletor de setor do administrador filtra a tela Chamados inteira', async ({
  page,
  browser,
  baseURL,
  onlySectors,
}) => {
  const first = await seedSector(baseURL!)
  const second = await seedSector(baseURL!)
  const inactive = await seedSector(baseURL!)
  await onlySectors(first.sector.id, second.sector.id, inactive.sector.id)

  const api = await adminApi(baseURL!)
  const inFirst = await seedSectorTickets(api, first.sector.id)
  const inSecond = await seedSectorTickets(api, second.sector.id)
  await api.dispose()

  await signIn(page, admin.email, admin.password)
  const picker = pickerOf(page)
  await expect(picker).toContainText('Todos os setores')
  await expect(page).toHaveURL(/\/chamados$/)
  await expect(page.getByText('Meus chamados (2)')).toBeVisible()
  await expect(myTicketsOf(page).getByRole('listitem')).toHaveCount(2)
  await expect(myTicketsOf(page)).toContainText(inFirst.mine)
  await expect(myTicketsOf(page)).toContainText(inSecond.mine)
  await expect(
    panelOf(page).getByRole('button', { name: `Assumir chamado de ${inFirst.queued}` }),
  ).toBeVisible()
  await expect(
    panelOf(page).getByRole('button', { name: `Assumir chamado de ${inSecond.queued}` }),
  ).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Fila, 2 a assumir' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Pendentes, 2 para retomar' })).toBeVisible()

  await picker.click()
  await page.getByRole('option', { name: first.sector.name, exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados\\?setor=${first.sector.id}$`))
  await expect(picker).toContainText(first.sector.name)
  await expect(page.getByText('Meus chamados (1)')).toBeVisible()
  await expect(myTicketsOf(page).getByRole('listitem')).toHaveCount(1)
  await expect(myTicketsOf(page)).toContainText(inFirst.mine)
  await expect(myTicketsOf(page)).not.toContainText(inSecond.mine)
  await expect(
    panelOf(page).getByRole('button', { name: `Assumir chamado de ${inFirst.queued}` }),
  ).toBeVisible()
  await expect(
    panelOf(page).getByRole('button', { name: `Assumir chamado de ${inSecond.queued}` }),
  ).toHaveCount(0)
  await expect(page.getByRole('tab', { name: 'Fila, 1 a assumir' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Pendentes, 1 para retomar' })).toBeVisible()
  await page.getByRole('tab', { name: /^Pendentes/ }).click()
  await expect(panelOf(page).getByText(inFirst.pending)).toBeVisible()
  await expect(panelOf(page).getByText(inSecond.pending)).toHaveCount(0)
  await page.getByRole('tab', { name: /^Fila/ }).click()

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('tab', { name: /^Fila \(1\)$/ })).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Pendentes \(1\)$/ })).toBeVisible()
  await expect(page.getByRole('tab', { name: /^Meus \(1\)$/ })).toBeVisible()
  await page.setViewportSize({ width: 1280, height: 720 })

  await page.reload()
  await expect(pickerOf(page)).toContainText(first.sector.name)
  await expect(page).toHaveURL(new RegExp(`/chamados\\?setor=${first.sector.id}$`))
  await expect(page.getByText('Meus chamados (1)')).toBeVisible()

  await page.goto(`/chamados?setor=${first.sector.id}&aba=pendentes`)
  await expect(page.getByText('Meus chamados (1)')).toBeVisible()
  await expect(panelOf(page).getByText(inFirst.pending)).toBeVisible()

  const historyBefore = await page.evaluate(() => history.length)
  await page.goto(`/chamados/${inSecond.mineTicketId}?setor=${first.sector.id}`)
  await expect(page.getByRole('heading', { name: inSecond.mine })).toBeVisible()
  await expect(page).toHaveURL(
    new RegExp(`/chamados/${inSecond.mineTicketId}\\?setor=${second.sector.id}$`),
  )
  expect(await page.evaluate(() => history.length)).toBe(historyBefore + 1)
  await expect(pickerOf(page)).toContainText(second.sector.name)

  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(new RegExp(`/chamados\\?setor=${second.sector.id}$`))
  await expect(pickerOf(page)).toContainText(second.sector.name)

  const historyBeforeAll = await page.evaluate(() => history.length)
  await pickerOf(page).click()
  await page.getByRole('option', { name: 'Todos os setores', exact: true }).click()
  await expect(page).toHaveURL(/\/chamados$/)
  expect(await page.evaluate(() => history.length)).toBe(historyBeforeAll)
  await expect(page.getByText('Meus chamados (2)')).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Fila, 2 a assumir' })).toBeVisible()

  await page.goto(`/chamados?setor=${first.sector.id}`)
  await expect(pickerOf(page)).toContainText(first.sector.name)
  const historyBeforePick = await page.evaluate(() => history.length)
  await pickerOf(page).click()
  await page.getByRole('option', { name: second.sector.name, exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados\\?setor=${second.sector.id}$`))
  await expect(myTicketsOf(page)).toContainText(inSecond.mine)
  expect(await page.evaluate(() => history.length)).toBe(historyBeforePick)

  await page.goto(`/chamados?setor=${first.sector.id}`)
  await page.goto(`/chamados?setor=${second.sector.id}`)
  await expect(pickerOf(page)).toContainText(second.sector.name)
  await page.goBack()
  await expect(page).toHaveURL(new RegExp(`/chamados\\?setor=${first.sector.id}$`))
  await expect(pickerOf(page)).toContainText(first.sector.name)
  await expect(myTicketsOf(page)).toContainText(inFirst.mine)
  await expect(myTicketsOf(page)).not.toContainText(inSecond.mine)
  await page.goForward()
  await expect(page).toHaveURL(new RegExp(`/chamados\\?setor=${second.sector.id}$`))
  await expect(pickerOf(page)).toContainText(second.sector.name)
  await expect(myTicketsOf(page)).toContainText(inSecond.mine)
  await expect(myTicketsOf(page)).not.toContainText(inFirst.mine)

  await page.goto(`/chamados/${inFirst.mineTicketId}`)
  await expect(page.getByRole('heading', { name: inFirst.mine })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/chamados/${inFirst.mineTicketId}$`))
  await expect(pickerOf(page)).toContainText('Todos os setores')
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/\/chamados$/)

  await page.getByRole('button', { name: 'Novo chamado' }).click()
  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  await expect(sheet.getByRole('combobox', { name: 'Setor', exact: true })).toBeVisible()
  await expect(sheet.getByRole('searchbox', { name: 'Buscar contato' })).toHaveCount(0)
  await expect(sheet.getByRole('button', { name: 'Enviar' })).toBeDisabled()
  await sheet.getByRole('combobox', { name: 'Setor', exact: true }).click()
  await page.getByRole('option', { name: second.sector.name, exact: true }).click()
  await expect(sheet.getByRole('searchbox', { name: 'Buscar contato' })).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Enviar' })).toBeDisabled()
  await sheet.getByRole('button', { name: 'Cancelar' }).click()
  await expect(sheet).toHaveCount(0)

  await pickerOf(page).click()
  await page.getByRole('option', { name: first.sector.name, exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados\\?setor=${first.sector.id}$`))
  await expect(pickerOf(page)).toContainText(first.sector.name)
  await page.getByRole('button', { name: 'Novo chamado' }).click()
  const filteredSheet = page.getByRole('dialog', { name: 'Novo chamado' })
  await expect(filteredSheet.getByRole('combobox', { name: 'Setor', exact: true })).toHaveCount(0)
  await expect(filteredSheet.getByRole('searchbox', { name: 'Buscar contato' })).toBeVisible()
  await filteredSheet.getByRole('button', { name: 'Cancelar' }).click()
  await expect(filteredSheet).toHaveCount(0)

  const holdSectors = async (route: Route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500))
    await route.fallback()
  }
  await page.route('**/api/sectors', holdSectors)
  const sectorsResponse = page.waitForResponse(
    (response) => response.url().endsWith('/api/sectors') && response.ok(),
  )
  await page.goto(`/chamados?setor=${first.sector.id}`)
  await expect(page.getByRole('button', { name: 'Novo chamado' })).toBeDisabled()
  await sectorsResponse
  await expect(page.getByRole('button', { name: 'Novo chamado' })).toBeEnabled()
  await page.unroute('**/api/sectors', holdSectors)

  await page.goto('/chamados?setor=999999999')
  await expect(pickerOf(page)).toContainText('Todos os setores')
  await expect(page).toHaveURL(/\/chamados\?setor=999999999$/)
  await expect(page.getByText('Meus chamados (2)')).toBeVisible()

  await page.goto(`/chamados?setor=${second.sector.id}`)
  await expect(pickerOf(page)).toContainText(second.sector.name)
  await myTicketsOf(page)
    .getByRole('link', { name: new RegExp(inSecond.mine) })
    .click()
  await expect(page).toHaveURL(
    new RegExp(`/chamados/${inSecond.mineTicketId}\\?setor=${second.sector.id}$`),
  )
  await pickerOf(page).click()
  await page.getByRole('option', { name: first.sector.name, exact: true }).click()
  await expect(page).toHaveURL(
    new RegExp(`/chamados/${inSecond.mineTicketId}\\?setor=${first.sector.id}$`),
  )
  await expect(page.getByRole('heading', { name: inSecond.mine })).toBeVisible()
  await expect(myTicketsOf(page)).toContainText(inFirst.mine)
  await expect(myTicketsOf(page)).not.toContainText(inSecond.mine)
  await expect(page.getByRole('tab', { name: 'Fila, 1 a assumir' })).toBeVisible()
  await expect(page.getByRole('tab', { name: 'Pendentes, 1 para retomar' })).toBeVisible()
  await pickerOf(page).click()
  await page.getByRole('option', { name: second.sector.name, exact: true }).click()
  await expect(page).toHaveURL(
    new RegExp(`/chamados/${inSecond.mineTicketId}\\?setor=${second.sector.id}$`),
  )
  await expect(page.getByRole('heading', { name: inSecond.mine })).toBeVisible()
  await page.getByRole('button', { name: 'Mais ações' }).click()
  await page.getByRole('menuitem', { name: 'Devolver à fila' }).click()
  const returnSheet = page.getByRole('dialog', { name: 'Devolver à fila' })
  await returnSheet.getByRole('button', { name: 'Devolver à fila' }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados\\?setor=${second.sector.id}$`))
  await expect(pickerOf(page)).toContainText(second.sector.name)

  await page.goto(`/chamados?setor=${first.sector.id}`)
  await expect(pickerOf(page)).toContainText(first.sector.name)
  await myTicketsOf(page)
    .getByRole('link', { name: new RegExp(inFirst.mine) })
    .click()
  await expect(page).toHaveURL(
    new RegExp(`/chamados/${inFirst.mineTicketId}\\?setor=${first.sector.id}$`),
  )
  await page.getByRole('button', { name: 'Mais ações' }).click()
  await page.getByRole('menuitem', { name: 'Cancelar chamado' }).click()
  const cancelSheet = page.getByRole('dialog', { name: 'Cancelar chamado' })
  await cancelSheet.getByRole('button', { name: 'Cancelar chamado' }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados\\?setor=${first.sector.id}$`))
  await expect(pickerOf(page)).toContainText(first.sector.name)

  const transferName = `Transferido ${unique().id}`
  const transferApi = await adminApi(baseURL!)
  await receive(transferApi, first.sector.id, transferName)
  const transferTicket = await ticketOf(transferApi, first.sector.id, transferName)
  ok(await transferApi.post(`/api/tickets/${transferTicket.id}/assign`))
  await transferApi.dispose()

  await page.goto(`/chamados?setor=${first.sector.id}`)
  await expect(pickerOf(page)).toContainText(first.sector.name)
  await myTicketsOf(page)
    .getByRole('link', { name: new RegExp(transferName) })
    .click()
  await expect(page).toHaveURL(
    new RegExp(`/chamados/${transferTicket.id}\\?setor=${first.sector.id}$`),
  )
  await page.getByRole('button', { name: 'Mais ações' }).click()
  await page.getByRole('menuitem', { name: 'Transferir', exact: true }).click()
  const transferSheet = page.getByRole('dialog', { name: 'Transferir chamado' })
  await transferSheet.getByRole('combobox', { name: 'Transferir para' }).click()
  await page.getByRole('option', { name: /^agent \d+ · Atendente/ }).click()
  await transferSheet.getByRole('button', { name: 'Transferir' }).click()
  await expect(page.getByText('Chamado transferido')).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/chamados\\?setor=${first.sector.id}$`))
  await expect(pickerOf(page)).toContainText(first.sector.name)

  expect(Number.isSafeInteger(inactive.sector.id)).toBeTruthy()
  execFileSync('docker', [
    'exec',
    e2eDbContainer,
    'psql',
    '-U',
    'xet',
    '-d',
    'xet',
    '-v',
    'ON_ERROR_STOP=1',
    '-c',
    `UPDATE sectors SET active = false WHERE id = ${inactive.sector.id}`,
  ])
  await page.goto(`/chamados?setor=${inactive.sector.id}`)
  await expect(pickerOf(page)).toContainText(inactive.sector.name)
  await page.getByRole('button', { name: 'Novo chamado' }).click()
  const inactiveSheet = page.getByRole('dialog', { name: 'Novo chamado' })
  await expect(inactiveSheet.getByRole('combobox', { name: 'Setor', exact: true })).toBeVisible()
  await expect(inactiveSheet.getByRole('searchbox', { name: 'Buscar contato' })).toHaveCount(0)
  await expect(inactiveSheet.getByRole('button', { name: 'Enviar' })).toBeDisabled()
  await inactiveSheet.getByRole('combobox', { name: 'Setor', exact: true }).click()
  await expect(page.getByRole('option', { name: inactive.sector.name, exact: true })).toHaveCount(0)
  await page.getByRole('option', { name: first.sector.name, exact: true }).click()
  await expect(inactiveSheet.getByRole('searchbox', { name: 'Buscar contato' })).toBeVisible()
  await inactiveSheet.getByRole('button', { name: 'Cancelar' }).click()
  await expect(inactiveSheet).toHaveCount(0)

  const agentContext = await browser.newContext()
  const agentPage = await agentContext.newPage()
  await signIn(agentPage, first.agent, userPassword)
  await expect(pickerOf(agentPage)).toHaveCount(0)
  await expect(
    agentPage.getByRole('button', { name: `Assumir chamado de ${inFirst.queued}` }),
  ).toBeVisible()
  await expect(
    agentPage.getByRole('button', { name: `Assumir chamado de ${inSecond.queued}` }),
  ).toHaveCount(0)
  await agentContext.close()
})
