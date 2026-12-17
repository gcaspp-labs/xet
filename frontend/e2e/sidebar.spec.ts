import { expect, type Page } from '@playwright/test'
import {
  admin,
  login,
  seedClosedTicket,
  seedPendingWithNewTicket,
  seedSector,
  signIn,
  test,
  topbarMetrics,
  userPassword,
} from './fixtures'

const sidebar = '[data-slot=sidebar-inner]'

test('barra lateral acompanha o tema escolhido', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await signIn(page, admin.email, admin.password)
  const inner = page.locator(sidebar)
  await expect(inner).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  const brand = page.getByRole('banner').locator('img:visible')
  await expect(brand).toHaveAttribute('src', /gcaspp-simbolo(?!-escuro)/)

  await page.getByRole('button', { name: 'Configurações' }).click()
  await page.getByRole('menuitemradio', { name: 'Escuro' }).click()
  await page.keyboard.press('Escape')
  await expect(inner).toHaveCSS('background-color', 'rgb(24, 24, 27)')
  await expect(brand).toHaveAttribute('src', /gcaspp-simbolo-escuro/)
})

test('cabeçalho fica fixo com a marca e o sino de notificações, acima da barra lateral', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 400 })
  await login(page, admin.email, admin.password)
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()
  const header = page.getByRole('banner')
  await expect(header).toContainText('GCASPP')
  await expect(header).toContainText('Central de Atendimento')
  await expect(header.getByRole('button', { name: 'Notificações' })).toBeEnabled()

  const height = (await header.boundingBox())!.height
  expect((await page.locator(sidebar).boundingBox())!.y).toBe(height)

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  expect((await header.boundingBox())!.y).toBe(0)
  expect((await page.locator(sidebar).boundingBox())!.y).toBe(height)
})

test('barra lateral recolhe para os ícones, com o botão à direita ou no centro, e lembra a escolha', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  await signIn(page, admin.email, admin.password)
  const inner = page.locator(sidebar)
  const content = page.locator('[data-slot=sidebar-inset]')
  const openWidth = (await content.boundingBox())!.width
  const collapse = inner.getByRole('button', { name: 'Recolher menu' })
  const place = (await collapse.boundingBox())!
  const openBar = (await inner.boundingBox())!
  expect(openBar.x + openBar.width - (place.x + place.width)).toBeCloseTo(place.y - openBar.y, 0)
  expect(place.x).toBeGreaterThan(openBar.x + openBar.width / 2)
  const brand = await page.getByRole('banner').getByText('GCASPP').boundingBox()
  const settings = await inner.getByRole('button', { name: 'Configurações' }).boundingBox()
  const contacts = await inner.getByRole('link', { name: 'Contatos' }).boundingBox()

  await collapse.click()
  const expand = inner.getByRole('button', { name: 'Abrir menu' })
  await expect(expand).toBeVisible()
  await expect.poll(async () => (await inner.boundingBox())!.width).toBeLessThanOrEqual(49)
  await expect
    .poll(async () => (await content.boundingBox())!.width)
    .toBeGreaterThan(openWidth + 150)
  await expect(inner.getByText('Administrador E2E')).toBeHidden()

  expect((await inner.getByRole('link', { name: 'Contatos' }).boundingBox())!.y).toBe(contacts!.y)
  const centered = (await expand.boundingBox())!
  const closedBar = (await inner.boundingBox())!
  expect(centered.y).toBe(place.y)
  expect(centered.height).toBe(place.height)
  expect(centered.x + centered.width / 2).toBeCloseTo(closedBar.x + closedBar.width / 2, 0)
  expect(await page.getByRole('banner').getByText('GCASPP').boundingBox()).toEqual(brand)
  expect((await inner.getByRole('button', { name: 'Configurações' }).boundingBox())!.y).toBe(
    settings!.y,
  )

  await inner.getByRole('link', { name: 'Contatos' }).click()
  await expect(page).toHaveURL(/\/contatos$/)
  await inner.getByRole('button', { name: 'Configurações' }).click()
  await expect(page.getByRole('menuitem', { name: 'Sair' })).toBeVisible()
  await page.keyboard.press('Escape')

  await page.reload()
  await expect(expand).toBeVisible()
  await expect(inner.getByText('Administrador E2E')).toBeHidden()

  await expand.click()
  await expect(inner.getByText('Administrador E2E')).toBeVisible()
  await expect
    .poll(() => inner.getByRole('button', { name: 'Recolher menu' }).boundingBox())
    .toEqual(place)
})

async function menuGroups(page: Page) {
  const groups = page.locator('[data-slot=sidebar-inner] [data-slot=sidebar-group]')
  return groups.evaluateAll((items) =>
    items.map((group) => [
      group.querySelector('[data-slot=sidebar-group-label]')?.textContent,
      ...Array.from(group.querySelectorAll('a')).map((link) => link.textContent),
    ]),
  )
}

test('atendente vê só os itens do seu papel, sem Usuários em Configurações', async ({
  page,
  baseURL,
}) => {
  const { agent } = await seedSector(baseURL!)
  await signIn(page, agent, userPassword)

  await expect
    .poll(() => menuGroups(page))
    .toEqual([
      ['Helpdesk', 'Atendimentos', 'Chamados', 'Contatos'],
      ['Cadastro', 'Órgãos'],
    ])
  await page.getByRole('button', { name: 'Configurações' }).click()
  await expect(page.getByRole('menuitem', { name: 'Sair' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Sistema legado' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Usuários' })).toHaveCount(0)
})

test('supervisor vê também Conexão, Módulos, Assuntos e Setores, sem o breadcrumb do grupo', async ({
  page,
  baseURL,
}) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  await signIn(page, supervisor, userPassword)

  await expect
    .poll(() => menuGroups(page))
    .toEqual([
      [undefined, 'Dashboard'],
      ['Helpdesk', 'Atendimentos', 'Chamados', 'Contatos', 'Conexão'],
      ['Cadastro', 'Órgãos', 'Módulos', 'Assuntos', 'Setores'],
    ])
  await page.getByRole('button', { name: 'Configurações' }).click()
  await expect(page.getByRole('menuitem', { name: 'Sair' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Sistema legado' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Usuários' })).toHaveCount(0)
  await page.keyboard.press('Escape')

  const content = page.locator('[data-slot=sidebar-inset]')
  await page.getByRole('link', { name: 'Conexão' }).click()
  await expect(page.getByRole('heading', { name: 'Conexão do WhatsApp' })).toBeVisible()
  await expect(content.getByText(`Helpdesk · ${sector.name}`, { exact: true })).toHaveCount(0)
  await page.getByRole('link', { name: 'Módulos' }).click()
  await expect(page.getByRole('heading', { name: 'Módulos' })).toBeVisible()
  await expect(content.getByText(`Cadastro · ${sector.name}`, { exact: true })).toHaveCount(0)
  await page.getByRole('link', { name: 'Assuntos' }).click()
  await expect(page.getByRole('heading', { name: 'Assuntos' })).toBeVisible()
  await expect(content.getByText(`Cadastro · ${sector.name}`, { exact: true })).toHaveCount(0)
})

test('administrador vê tudo, com Usuários só em Configurações, e sem o breadcrumb do grupo', async ({
  page,
}) => {
  await signIn(page, admin.email, admin.password)

  await expect
    .poll(() => menuGroups(page))
    .toEqual([
      [undefined, 'Dashboard'],
      ['Helpdesk', 'Atendimentos', 'Chamados', 'Contatos', 'Conexão'],
      ['Cadastro', 'Órgãos', 'Módulos', 'Assuntos', 'Setores'],
    ])
  await expect(page.getByRole('link', { name: 'Usuários' })).toHaveCount(0)

  const content = page.locator('[data-slot=sidebar-inset]')
  for (const [name, breadcrumb] of [
    ['Contatos', 'Helpdesk'],
    ['Órgãos', 'Cadastro'],
    ['Setores', 'Cadastro'],
  ]) {
    await page.getByRole('link', { name }).click()
    await expect(content.getByRole('heading', { name })).toBeVisible()
    await expect(content.getByText(breadcrumb, { exact: true })).toHaveCount(0)
  }

  await page.getByRole('button', { name: 'Configurações' }).click()
  const items = page.getByRole('menu').getByRole('menuitem')
  await expect(items).toHaveText([
    'Usuários',
    'Classificações',
    'Sistema legado',
    'Alterar senha',
    'Sair',
  ])
  await items.first().click()
  await expect(page).toHaveURL(/\/admin\/usuarios$/)
  await expect(content.getByRole('heading', { name: 'Usuários' })).toBeVisible()
  await expect(content.getByText('Configurações', { exact: true })).toHaveCount(0)
})

const topbarScreens = [
  { path: '/atendimentos', title: 'Atendimentos' },
  { path: '/chamados', title: 'Chamados' },
  { path: '/contatos', title: 'Contatos' },
  { path: '/dashboard', title: 'Dashboard' },
  { path: '/orgaos', title: 'Órgãos' },
  { path: '/modulos', title: 'Módulos' },
  { path: '/assuntos', title: 'Assuntos' },
  { path: '/classificacoes', title: 'Classificações' },
  { path: '/admin/setores', title: 'Setores' },
  { path: '/admin/usuarios', title: 'Usuários' },
  { path: '/conexao', title: 'Conexão do WhatsApp' },
  { path: '/admin/legado', title: 'Sistema legado' },
  { path: '/rota-inexistente', title: 'Não encontrado' },
] as const

test('a Topbar não tem breadcrumb e mantém título e primeiro bloco no padrão em todas as telas', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await signIn(page, admin.email, admin.password)
  for (const screen of topbarScreens) {
    await page.goto(screen.path)
    const heading = page.getByRole('heading', { name: screen.title, exact: true })
    await expect(heading).toBeVisible()
    const metrics = await topbarMetrics(heading)
    expect(metrics.hasTextBeforeTitle).toBe(false)
    expect(metrics.titleTop).toBeCloseTo(30, 0)
    expect(metrics.contentGap).toBeCloseTo(16, 0)
    const headerText = await heading.evaluate((element) => element.closest('header')!.innerText)
    for (const old of ['Helpdesk', 'Cadastro', 'Configurações']) {
      expect(headerText).not.toContain(old)
    }
  }

  const opened = await seedPendingWithNewTicket(baseURL!)
  await page.goto(`/chamados/${opened.ticketId}`)
  const openedHeading = page.getByRole('heading', { name: opened.contact, exact: true })
  await expect(openedHeading).toBeVisible()
  const openedMetrics = await topbarMetrics(openedHeading)
  expect(openedMetrics.hasTextBeforeTitle).toBe(false)
  expect(openedMetrics.titleTop).toBeCloseTo(30, 0)
  expect(openedMetrics.contentGap).toBeCloseTo(16, 0)
  const openedHeader = await openedHeading.evaluate(
    (element) => element.closest('header')!.innerText,
  )
  expect(openedHeader).toContain(opened.sector.name)
  expect(openedHeader).toMatch(/\d{4}-\d{6}/)

  const closed = await seedClosedTicket(baseURL!)
  await page.goto(`/atendimentos/${closed.ticketId}`)
  const closedHeading = page.getByRole('heading', { level: 1 })
  await expect(closedHeading).toBeVisible()
  const closedMetrics = await topbarMetrics(closedHeading)
  expect(closedMetrics.hasTextBeforeTitle).toBe(false)
  expect(closedMetrics.titleTop).toBeCloseTo(30, 0)
  expect(closedMetrics.contentGap).toBeCloseTo(16, 0)
  const closedHeader = await closedHeading.evaluate(
    (element) => element.closest('header')!.innerText,
  )
  expect(closedHeader).toContain(closed.sector.name)
  expect(closedHeader).toMatch(/\d{4}-\d{6}/)
})

test('no celular a Topbar começa o título a 16px e o conteúdo 16px abaixo do bloco do título', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await signIn(page, admin.email, admin.password)
  for (const screen of topbarScreens) {
    await page.goto(screen.path)
    const heading = page.getByRole('heading', { name: screen.title, exact: true })
    await expect(heading).toBeVisible()
    const metrics = await topbarMetrics(heading)
    expect(metrics.hasTextBeforeTitle).toBe(false)
    expect(metrics.titleTop).toBeCloseTo(16, 0)
    expect(metrics.contentGap).toBeCloseTo(16, 0)
  }
})

test('a ação do cabeçalho fica centrada na linha do título sem aumentar a altura da faixa', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await seedSector(baseURL!)
  await signIn(page, admin.email, admin.password)
  const cases = [
    {
      path: '/contatos',
      title: 'Contatos',
      action: page.getByRole('button', { name: 'Importar contatos' }),
    },
    {
      path: '/chamados',
      title: 'Chamados',
      action: page.getByRole('combobox', { name: 'Setor', exact: true }),
    },
    {
      path: '/modulos',
      title: 'Módulos',
      action: page.getByRole('button', { name: 'Novo módulo' }),
    },
  ]
  for (const item of cases) {
    await page.goto(item.path)
    const heading = page.getByRole('heading', { name: item.title, exact: true })
    await expect(heading).toBeVisible()
    await expect(item.action).toBeVisible()
    const metrics = await topbarMetrics(heading)
    const box = (await item.action.boundingBox())!
    expect(Math.abs(box.y + box.height / 2 - metrics.titleCenter)).toBeLessThanOrEqual(1)
    expect(
      Math.abs(metrics.headerHeight - (metrics.titleTop + metrics.titleHeight + 16)),
    ).toBeLessThanOrEqual(1)
  }
})

test('no celular, Usuários em Configurações fecha a gaveta', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await signIn(page, admin.email, admin.password)

  await page.getByRole('banner').getByRole('button', { name: 'Abrir menu' }).click()
  await page.getByRole('button', { name: 'Configurações' }).click()
  await page.getByRole('menuitem', { name: 'Usuários' }).click()
  await expect(page).toHaveURL(/\/admin\/usuarios$/)
  await expect(page.getByRole('heading', { name: 'Usuários' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Contatos' })).toBeHidden()
})

test('botão de voltar leva do chamado encerrado à lista de atendimentos', async ({
  page,
  baseURL,
}) => {
  const { ticketId, agent } = await seedClosedTicket(baseURL!)

  await signIn(page, agent, userPassword)
  await page.goto(`/atendimentos/${ticketId}`)
  for (const name of ['Detalhes', 'Histórico']) {
    await expect(page.getByRole('tab', { name, exact: true })).toBeVisible()
  }
  await expect(page.getByRole('tab', { name: 'Notas', exact: true })).toHaveCount(0)
  await expect(page.getByText('Falou com', { exact: true })).toHaveCount(0)
  await expect(page.locator(sidebar).getByRole('link', { name: 'Atendimentos' })).toHaveAttribute(
    'data-active',
    '',
  )
  await expect(
    page.locator(sidebar).getByRole('link', { name: 'Chamados', exact: true }),
  ).not.toHaveAttribute('data-active')

  await page.getByRole('link', { name: 'Voltar à lista' }).click()
  await expect(page).toHaveURL(/\/atendimentos$/)
  await expect(page.getByRole('heading', { name: 'Atendimentos' })).toBeVisible()
})
