import { expect, type Page } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { admin, login, seedSector, signIn, test, unique, userPassword } from './fixtures'

async function expectSectorListPreservesUnauthorized(page: Page) {
  expect((await page.request.post('/api/auth/logout')).ok()).toBeTruthy()
  await page.goto('/login')
  const direct = await page.request.get('/api/sectors')
  expect(direct.status()).toBe(401)
  const expected = { status: direct.status(), body: await direct.text() }
  const throughFixture = await page.evaluate(async () => {
    const response = await fetch('/api/sectors')
    return { status: response.status, body: await response.text() }
  })
  expect(throughFixture).toEqual(expected)
}

test('listagem de setores com sessão encerrada preserva o 401 e o corpo original', async ({
  page,
  baseURL,
}) => {
  await seedSector(baseURL!)
  await signIn(page, admin.email, admin.password)
  await expectSectorListPreservesUnauthorized(page)
})

test('onlySectors preserva o 401 e o corpo original da listagem de setores', async ({
  page,
  baseURL,
  onlySectors,
}) => {
  const { sector } = await seedSector(baseURL!)
  await onlySectors(sector.id)
  await signIn(page, admin.email, admin.password)
  await expectSectorListPreservesUnauthorized(page)
})

test('sem sessão, a página inicial leva ao login', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByRole('heading', { name: 'Central de Atendimento' })).toBeVisible()
})

test('senha incorreta mostra aviso', async ({ page }) => {
  await login(page, admin.email, 'Errada@123')
  await expect(page.getByRole('alert')).toHaveText('E-mail ou senha incorretos.')
  await expect(page).toHaveURL(/\/login$/)
})

test('o olho mostra e oculta a senha do login', async ({ page }) => {
  await page.goto('/login')
  const password = page.getByLabel('Senha')
  await password.fill('Qualquer@123')
  await expect(password).toHaveAttribute('type', 'password')

  await page.getByRole('button', { name: 'Mostrar senha' }).click()
  await expect(password).toHaveAttribute('type', 'text')
  await expect(page.getByRole('button', { name: 'Ocultar senha' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )

  await page.getByRole('button', { name: 'Ocultar senha' }).click()
  await expect(password).toHaveAttribute('type', 'password')
  await expect(page.getByRole('button', { name: 'Mostrar senha' })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
})

test('senha incorreta volta a esconder a senha mostrada', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('E-mail').fill(admin.email)
  const password = page.getByLabel('Senha')
  await password.fill('Errada@123')
  await page.getByRole('button', { name: 'Mostrar senha' }).click()
  await expect(password).toHaveAttribute('type', 'text')

  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('alert')).toHaveText('E-mail ou senha incorretos.')
  await expect(password).toHaveAttribute('type', 'password')
  await expect(page.getByRole('button', { name: 'Mostrar senha' })).toBeVisible()
})

test('login bloqueia depois de tentativas erradas seguidas', async ({ page }) => {
  const email = `bloqueio.${unique().id}@e2e.test`
  for (let attempt = 0; attempt < 5; attempt++) {
    await login(page, email, 'Errada@123')
    await expect(page.getByRole('alert')).toHaveText('E-mail ou senha incorretos.')
  }
  await login(page, email, 'Errada@123')
  await expect(page.getByRole('alert')).toHaveText(
    'Login bloqueado por excesso de tentativas. Aguarde até 15 minutos e tente novamente.',
  )
})

test('campos vazios são validados antes do envio', async ({ page }) => {
  await page.goto('/login')
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByText('Informe um e-mail válido.')).toBeVisible()
  await expect(page.getByText('Informe a senha.')).toBeVisible()
})

test('usuário entra, mantém a sessão ao recarregar e sai', async ({ page }) => {
  await login(page, admin.email, admin.password)
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible()

  await page.getByRole('button', { name: 'Configurações' }).click()
  await page.getByRole('menuitem', { name: 'Sair' }).click()
  await expect(page).toHaveURL(/\/login$/)

  await page.goto('/')
  await expect(page).toHaveURL(/\/login$/)
  const me = await page.request.get('/api/auth/me')
  expect(me.status()).toBe(401)
})

test('senha errada com resposta atrasada mantém o formulário, o foco e a senha mostrada', async ({
  page,
}) => {
  let startRequest!: () => void
  let release!: () => void
  const requestStarted = new Promise<void>((resolve) => {
    startRequest = resolve
  })
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/auth/login', async (route) => {
    startRequest()
    await gate
    await route.continue()
  })

  await page.goto('/login')
  await page.getByLabel('E-mail').fill(admin.email)
  const password = page.getByLabel('Senha')
  await password.fill('Errada@123')
  await page.getByRole('button', { name: 'Mostrar senha' }).click()
  await expect(password).toHaveAttribute('type', 'text')
  await password.focus()
  await password.press('Enter')
  await requestStarted

  await expect(page.getByLabel('E-mail')).toBeVisible()
  await expect(password).toBeVisible()
  await expect(password).toHaveValue('Errada@123')
  await expect(password).toHaveAttribute('type', 'password')
  await expect(password).toBeFocused()
  await expect(page.getByRole('button', { name: 'Mostrar senha' })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeDisabled()
  await expect(page.getByRole('status')).toHaveCount(0)

  await page.getByRole('button', { name: 'Mostrar senha' }).click()
  const hidePassword = page.getByRole('button', { name: 'Ocultar senha' })
  await expect(password).toHaveAttribute('type', 'text')
  await expect(hidePassword).toHaveAttribute('aria-pressed', 'true')

  release()
  await expect(page.getByRole('alert')).toHaveText('E-mail ou senha incorretos.')
  await expect(page).toHaveURL(/\/login$/)
  await expect(page.getByLabel('E-mail')).toHaveValue(admin.email)
  await expect(password).toHaveValue('Errada@123')
  await expect(password).toHaveAttribute('type', 'text')
  await expect(hidePassword).toHaveAttribute('aria-pressed', 'true')
  await expect(hidePassword).toBeFocused()
})

for (const theme of [
  {
    scheme: 'light' as const,
    paper: 'rgb(228, 228, 231)',
    accent: 'rgb(1, 70, 111)',
    logo: 'gcaspp-horizontal',
  },
  {
    scheme: 'dark' as const,
    paper: 'rgb(9, 9, 11)',
    accent: 'rgb(75, 174, 206)',
    logo: 'gcaspp-horizontal-escuro',
  },
]) {
  test(`tela de login usa o design system no tema ${theme.scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme.scheme })
    await page.goto('/login')
    await page.evaluate(() => document.fonts.ready)

    const body = page.locator('body')
    await expect(body).toHaveCSS('background-color', theme.paper)
    await expect(body).toHaveCSS('font-family', /IBM Plex Sans/)
    await expect(page.getByRole('heading', { name: 'Central de Atendimento' })).toHaveCSS(
      'font-family',
      /IBM Plex Serif/,
    )
    await expect(page.getByRole('button', { name: 'Entrar' })).toHaveCSS(
      'background-color',
      theme.accent,
    )
    expect(await page.evaluate(() => document.fonts.check('14px "IBM Plex Sans"'))).toBe(true)

    const logo = page.getByRole('img', { name: 'GCASPP' })
    await expect(logo).toHaveCount(1)
    await expect(logo).toBeVisible()
    await expect(logo).toHaveAttribute('src', new RegExp(`/${theme.logo}(-[\\w-]{8})?\\.svg$`))
  })
}

test('favicon é o símbolo GCASPP novo, num endereço com versão', async ({ page, request }) => {
  await page.goto('/')
  const href = await page.locator('link[rel="icon"]').getAttribute('href')
  expect(href).toMatch(/^\/favicon\.svg\?v=\d+$/)
  expect(href).not.toBeNull()

  const response = await request.get(href!)
  expect(response.ok()).toBeTruthy()
  const svg = (await response.text()).trim()
  expect(svg).toContain('aria-label="GCASPP"')
  expect(svg).not.toContain('GCASPP LAB')

  const designSystemIcon = new URL(
    '../node_modules/@gcaspp-labs/glab-design-system/assets/logos/favicon/favicon.svg',
    import.meta.url,
  )
  expect(
    existsSync(designSystemIcon),
    `o ícone de referência não existe em ${fileURLToPath(designSystemIcon)}; confira o caminho do pacote @gcaspp-labs/glab-design-system`,
  ).toBe(true)
  const designSystem = readFileSync(designSystemIcon, 'utf8').trim()
  expect(svg).toBe(designSystem)
})

for (const role of ['admin', 'supervisor', 'agent'] as const) {
  test(`início e navegação para ${role}`, async ({ page, baseURL }) => {
    const sector = await seedSector(baseURL!)
    const email = role === 'admin' ? admin.email : sector[role]
    await login(page, email, role === 'admin' ? admin.password : userPassword)
    const home = role === 'agent' ? '/atendimentos' : '/dashboard'
    const homeTitle = role === 'agent' ? 'Atendimentos' : 'Dashboard'
    await expect(page).toHaveURL(new RegExp(`${home}$`))
    await page.goto('/')
    await expect(page).toHaveURL(new RegExp(`${home}$`))
    await expect(page.getByRole('heading', { name: homeTitle, exact: true })).toBeVisible()
    if (role !== 'agent') {
      await page.getByRole('link', { name: 'Atendimentos', exact: true }).click()
      await expect(page).toHaveURL(/\/atendimentos$/)
      await expect(page.getByRole('heading', { name: 'Atendimentos' })).toBeVisible()
    }
    await page.goto('/contatos')
    await expect(page.getByRole('heading', { name: 'Contatos' })).toBeVisible()
    if (role === 'agent') {
      await expect(page.getByRole('link', { name: 'Dashboard' })).toHaveCount(0)
      await page.goto('/dashboard')
      await expect(page).toHaveURL(/\/atendimentos$/)
      await expect(page.getByRole('heading', { name: 'Atendimentos', exact: true })).toBeVisible()
      expect((await page.request.get('/api/dashboard')).status()).toBe(403)
      expect((await page.request.get('/api/dashboard/graphs')).status()).toBe(403)
      expect((await page.request.get('/api/dashboard/tickets')).status()).toBe(200)
      expect((await page.request.get('/api/dashboard/tickets?sectorId=9999')).status()).toBe(403)
    }
  })
}
