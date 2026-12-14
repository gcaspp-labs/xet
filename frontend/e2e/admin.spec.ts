import { expect, request as apiRequest, type Page } from '@playwright/test'
import {
  admin,
  adminApi,
  json,
  login,
  seedSector,
  signIn,
  test,
  unique,
  userPassword,
} from './fixtures'

async function chooseOption(page: Page, label: string, option: string) {
  await page.getByRole('combobox', { name: label, exact: true }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

test('administrador cadastra a Contabilidade e seus usuários', async ({ page, browser }) => {
  const { id } = unique()
  const sectorName = `Contabilidade ${id}`

  await signIn(page, admin.email, admin.password)
  await page.getByRole('link', { name: 'Setores' }).click()
  await expect(page.getByRole('heading', { name: 'Setores' })).toBeVisible()

  await page.getByRole('button', { name: 'Novo setor' }).click()
  const drawer = page.getByRole('dialog', { name: 'Novo setor' })
  await drawer.getByLabel('Nome').fill(sectorName)
  await expect(drawer.getByLabel('Número do WhatsApp')).toBeHidden()
  await drawer.getByRole('button', { name: 'Cadastrar setor' }).click()
  await expect(page.getByText('Setor salvo')).toBeVisible()
  await expect(drawer).toBeHidden()
  const row = page.getByRole('row', { name: new RegExp(sectorName) })
  await expect(row).toContainText('Não conectado')
  await expect(row).toContainText('Desconectado')

  await page.getByRole('button', { name: 'Configurações' }).click()
  await page.getByRole('menuitem', { name: 'Usuários' }).click()
  await expect(page).toHaveURL(/\/admin\/usuarios$/)
  const people = [
    {
      name: `Supervisora ${id}`,
      email: `sup.${id}@e2e.test`,
      role: 'Supervisor',
      home: 'Dashboard',
    },
    {
      name: `Atendente ${id}`,
      email: `agente.${id}@e2e.test`,
      role: 'Atendente',
      home: 'Dashboard',
    },
  ]
  for (const person of people) {
    await page.getByRole('button', { name: 'Novo usuário' }).click()
    const userDrawer = page.getByRole('dialog', { name: 'Novo usuário' })
    await userDrawer.getByLabel('Nome').fill(person.name)
    await userDrawer.getByLabel('E-mail').fill(person.email)
    await chooseOption(page, 'Papel', person.role)
    await chooseOption(page, 'Setor', sectorName)
    await userDrawer.getByLabel('Senha inicial').fill(userPassword)
    await userDrawer.getByRole('button', { name: 'Cadastrar usuário' }).click()
    await expect(userDrawer).toBeHidden()
    await page.getByRole('searchbox', { name: 'Buscar usuários' }).fill(person.email)
    const userRow = page.getByRole('row', { name: new RegExp(person.email) })
    await expect(userRow).toContainText(person.role)
    await expect(userRow).toContainText(sectorName)
    await expect(userRow).toContainText('Ativo')
  }

  for (const person of people) {
    const context = await browser.newContext()
    const userPage = await context.newPage()
    await login(userPage, person.email, userPassword)
    await expect(userPage.getByRole('heading', { name: person.home, exact: true })).toBeVisible()
    await context.close()
  }
})

test('cadastro de setor exige o nome e recusa nome repetido', async ({ page, baseURL }) => {
  const { sector } = await seedSector(baseURL!)
  await signIn(page, admin.email, admin.password)
  await page.goto('/admin/setores')

  await page.getByRole('button', { name: 'Novo setor' }).click()
  const drawer = page.getByRole('dialog', { name: 'Novo setor' })
  await drawer.getByRole('button', { name: 'Cadastrar setor' }).click()
  await expect(drawer.getByText('Informe o nome do setor.')).toBeVisible()

  await drawer.getByLabel('Nome').fill(sector.name)
  await drawer.getByRole('button', { name: 'Cadastrar setor' }).click()
  await expect(drawer.getByRole('alert')).toHaveText('Já existe um setor com este nome.')
})

test('administrador cadastra, troca e limpa o e-mail do setor', async ({ page, baseURL }) => {
  const { id } = unique()
  const name = `Financeiro ${id}`
  const email = `financeiro.${id}@e2e.test`
  const otherEmail = `contas.${id}@e2e.test`

  await seedSector(baseURL!)
  await signIn(page, admin.email, admin.password)
  await page.goto('/admin/setores')
  await expect(page.getByRole('columnheader', { name: 'E-mail' })).toBeVisible()

  await page.getByRole('button', { name: 'Novo setor' }).click()
  const newDrawer = page.getByRole('dialog', { name: 'Novo setor' })
  await expect(newDrawer.getByText('Opcional. E-mail universal do setor.')).toBeVisible()
  await newDrawer.getByLabel('Nome').fill(name)
  await newDrawer.getByLabel('E-mail').fill('sem-arroba')
  await newDrawer.getByRole('button', { name: 'Cadastrar setor' }).click()
  await expect(newDrawer.getByText('Informe um e-mail válido.')).toBeVisible()
  await newDrawer.getByLabel('E-mail').fill(email)
  await newDrawer.getByRole('button', { name: 'Cadastrar setor' }).click()
  await expect(newDrawer).toBeHidden()

  const row = page.getByRole('row', { name: new RegExp(name) })
  await expect(row).toContainText(email)

  const editDrawer = page.getByRole('dialog', { name: 'Editar setor' })
  await page.getByRole('button', { name: `Editar ${name}` }).click()
  await expect(editDrawer.getByLabel('E-mail')).toHaveValue(email)
  await editDrawer.getByLabel('E-mail').fill(otherEmail)
  await editDrawer.getByRole('button', { name: 'Salvar' }).click()
  await expect(editDrawer).toBeHidden()
  await expect(row).toContainText(otherEmail)

  await page.getByRole('button', { name: `Editar ${name}` }).click()
  await expect(editDrawer.getByLabel('E-mail')).toHaveValue(otherEmail)
  await editDrawer.getByLabel('E-mail').fill('')
  await editDrawer.getByRole('button', { name: 'Salvar' }).click()
  await expect(editDrawer).toBeHidden()
  await expect(row.getByRole('cell').nth(1)).toHaveText('—')
})

test('e-mail repetido é recusado no cadastro e na edição do setor', async ({ page, baseURL }) => {
  const { sector } = await seedSector(baseURL!)
  const { id } = unique()
  const email = `setor.${id}@e2e.test`

  await signIn(page, admin.email, admin.password)
  await page.goto('/admin/setores')

  await page.getByRole('button', { name: 'Novo setor' }).click()
  const newDrawer = page.getByRole('dialog', { name: 'Novo setor' })
  await newDrawer.getByLabel('Nome').fill(`Primeiro ${id}`)
  await newDrawer.getByLabel('E-mail').fill(email)
  await newDrawer.getByRole('button', { name: 'Cadastrar setor' }).click()
  await expect(newDrawer).toBeHidden()

  await page.getByRole('button', { name: 'Novo setor' }).click()
  await newDrawer.getByLabel('Nome').fill(`Segundo ${id}`)
  await newDrawer.getByLabel('E-mail').fill(email.toUpperCase())
  await newDrawer.getByRole('button', { name: 'Cadastrar setor' }).click()
  await expect(newDrawer.getByRole('alert')).toHaveText('Já existe um setor com este e-mail.')
  await newDrawer.getByRole('button', { name: 'Cancelar' }).click()

  await page.getByRole('button', { name: `Editar ${sector.name}` }).click()
  const editDrawer = page.getByRole('dialog', { name: 'Editar setor' })
  await editDrawer.getByLabel('E-mail').fill(email.toUpperCase())
  await editDrawer.getByRole('button', { name: 'Salvar' }).click()
  await expect(editDrawer.getByRole('alert')).toHaveText('Já existe um setor com este e-mail.')
})

test('e-mail longo quebra na coluna e deixa à vista as ações do setor, com o texto "Maior"', async ({
  page,
}) => {
  const { id } = unique()
  const name = `Longo ${id}`
  await signIn(page, admin.email, admin.password)
  await page.evaluate(() => localStorage.setItem('text-size', 'larger'))
  await page.goto('/admin/setores')

  await page.getByRole('button', { name: 'Novo setor' }).click()
  const drawer = page.getByRole('dialog', { name: 'Novo setor' })
  await drawer.getByLabel('Nome').fill(name)
  await drawer.getByLabel('E-mail').fill(`atendimento.financeiro.${id}@prefeitura-exemplo.test`)
  await drawer.getByRole('button', { name: 'Cadastrar setor' }).click()
  await expect(drawer).toBeHidden()

  await expect(page.getByRole('button', { name: `Editar ${name}` })).toBeInViewport({ ratio: 1 })
})

test('senha comum é recusada ao cadastrar usuário', async ({ page, baseURL }) => {
  const { sector } = await seedSector(baseURL!)
  const { id } = unique()
  await signIn(page, admin.email, admin.password)
  await page.goto('/admin/usuarios')

  await page.getByRole('button', { name: 'Novo usuário' }).click()
  const drawer = page.getByRole('dialog', { name: 'Novo usuário' })
  await drawer.getByLabel('Nome').fill(`Atendente ${id}`)
  await drawer.getByLabel('E-mail').fill(`comum.${id}@e2e.test`)
  await chooseOption(page, 'Papel', 'Atendente')
  await chooseOption(page, 'Setor', sector.name)
  await drawer.getByLabel('Senha inicial').fill('Senha@123')
  await drawer.getByRole('button', { name: 'Cadastrar usuário' }).click()
  await expect(drawer.getByRole('alert')).toHaveText(
    'Senha muito comum. Escolha outra, mais difícil de adivinhar.',
  )

  await drawer.getByLabel('Senha inicial').fill(userPassword)
  await drawer.getByRole('button', { name: 'Cadastrar usuário' }).click()
  await expect(drawer).toBeHidden()
})

test('administrador edita setor e desativa usuário', async ({ page, browser, baseURL }) => {
  const { sector, agent } = await seedSector(baseURL!)
  await signIn(page, admin.email, admin.password)

  await page.goto('/admin/setores')
  await page.getByRole('button', { name: `Editar ${sector.name}` }).click()
  const drawer = page.getByRole('dialog', { name: 'Editar setor' })
  await expect(drawer.getByLabel('Nome')).toHaveValue(sector.name)
  await drawer.getByLabel('Nome').fill(`${sector.name} editado`)
  await drawer.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByRole('row', { name: new RegExp(`${sector.name} editado`) })).toBeVisible()

  await page.goto(`/admin/usuarios?busca=${encodeURIComponent(agent)}`)
  const row = page.getByRole('row', { name: new RegExp(agent) })
  await row.getByRole('button', { name: /^Editar/ }).click()
  const userDrawer = page.getByRole('dialog', { name: 'Editar usuário' })
  await userDrawer.getByRole('switch', { name: 'Ativo' }).click()
  await userDrawer.getByRole('button', { name: 'Salvar' }).click()
  await expect(userDrawer).toBeHidden()
  await expect(row).toContainText('Inativo')

  const context = await browser.newContext()
  const agentPage = await context.newPage()
  await login(agentPage, agent, userPassword)
  await expect(agentPage.getByRole('alert')).toHaveText('E-mail ou senha incorretos.')
  await context.close()
})

test('usuário com chamado em atendimento só é desativado ou trocado de setor depois de transferir', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent, supervisor } = await seedSector(baseURL!)
  const other = await seedSector(baseURL!)

  const api = await adminApi(baseURL!)
  expect((await api.post(`/api/sectors/${sector.id}/connection`)).ok()).toBeTruthy()
  expect((await api.post(`/api/test/messaging/sectors/${sector.id}/pair`)).ok()).toBeTruthy()
  await api.dispose()
  const received = await request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
    data: {
      externalMessageId: `E2E-${unique().id}`,
      phone: unique().phone,
      contactName: 'Joana Cliente',
      body: 'Preciso da segunda via da guia',
    },
  })
  expect(received.ok()).toBeTruthy()

  const agentApi = await apiRequest.newContext({ baseURL })
  await agentApi.post('/api/auth/login', { data: { email: agent, password: userPassword } })
  const tickets = (await (await agentApi.get(`/api/sectors/${sector.id}/tickets`)).json()) as {
    id: number
  }[]
  expect((await agentApi.post(`/api/tickets/${tickets[0].id}/assign`)).ok()).toBeTruthy()

  await signIn(page, admin.email, admin.password)
  await page.goto(`/admin/usuarios?busca=${encodeURIComponent(agent)}`)
  const row = page.getByRole('row', { name: new RegExp(agent) })
  await row.getByRole('button', { name: /^Editar/ }).click()
  const drawer = page.getByRole('dialog', { name: 'Editar usuário' })
  const refusal =
    'O usuário tem 1 chamado em atendimento. Transfira antes de desativar ou trocar de setor.'

  await drawer.getByRole('switch', { name: 'Ativo' }).click()
  await drawer.getByRole('button', { name: 'Salvar' }).click()
  await expect(drawer.getByRole('alert')).toHaveText(refusal)

  await drawer.getByRole('switch', { name: 'Ativo' }).click()
  await chooseOption(page, 'Setor', other.sector.name)
  await drawer.getByRole('button', { name: 'Salvar' }).click()
  await expect(drawer.getByRole('alert')).toHaveText(refusal)
  await drawer.getByRole('button', { name: 'Cancelar' }).click()
  await expect(row).toContainText('Ativo')
  await expect(row).toContainText(sector.name)

  await row.getByRole('button', { name: /^Editar/ }).click()
  await drawer.getByLabel('Nome').fill('Atendente renomeado')
  await drawer.getByRole('button', { name: 'Salvar' }).click()
  await expect(drawer).toBeHidden()
  const renamed = page.getByRole('row', { name: new RegExp(agent) })
  await expect(renamed).toContainText('Atendente renomeado')

  const workload = (await (await agentApi.get(`/api/sectors/${sector.id}/workload`)).json()) as {
    id: number
    name: string
  }[]
  const target = workload.find((u) => u.name === supervisor.replace('.', ' ').split('@')[0])
  expect(
    (
      await agentApi.post(`/api/tickets/${tickets[0].id}/transfer`, {
        data: { assigneeId: target!.id },
      })
    ).ok(),
  ).toBeTruthy()
  await agentApi.dispose()

  await renamed.getByRole('button', { name: /^Editar/ }).click()
  await drawer.getByRole('switch', { name: 'Ativo' }).click()
  await drawer.getByRole('button', { name: 'Salvar' }).click()
  await expect(drawer).toBeHidden()
  await expect(renamed).toContainText('Inativo')
})

test('administrador redefine a senha de um usuário', async ({ page, browser, baseURL }) => {
  const { agent } = await seedSector(baseURL!)
  await signIn(page, admin.email, admin.password)
  await page.goto(`/admin/usuarios?busca=${encodeURIComponent(agent)}`)
  await page
    .getByRole('row', { name: new RegExp(agent) })
    .getByRole('button', { name: /^Editar/ })
    .click()
  const drawer = page.getByRole('dialog', { name: 'Editar usuário' })
  await drawer.getByLabel('Nova senha').fill('fraca')
  await drawer.getByRole('button', { name: 'Redefinir senha' }).click()
  await expect(drawer.getByText(/no mínimo 8 caracteres/).last()).toBeVisible()

  await drawer.getByLabel('Nova senha').fill('Nova#Senha9')
  await drawer.getByRole('button', { name: 'Redefinir senha' }).click()
  await expect(page.getByText('Senha redefinida')).toBeVisible()

  const context = await browser.newContext()
  const agentPage = await context.newPage()
  await login(agentPage, agent, 'Nova#Senha9')
  await expect(agentPage).toHaveURL(/\/dashboard$/)
  await context.close()
})

test('o olho mostra e oculta a Senha inicial e a Nova senha', async ({ page, baseURL }) => {
  const { agent } = await seedSector(baseURL!)
  await signIn(page, admin.email, admin.password)
  await page.goto(`/admin/usuarios?busca=${encodeURIComponent(agent)}`)

  await page.getByRole('button', { name: 'Novo usuário' }).click()
  const create = page.getByRole('dialog', { name: 'Novo usuário' })
  const initial = create.getByLabel('Senha inicial')
  await initial.fill(userPassword)
  await expect(initial).toHaveAttribute('type', 'password')
  await create.getByRole('button', { name: 'Mostrar senha' }).click()
  await expect(initial).toHaveAttribute('type', 'text')
  await create.getByRole('button', { name: 'Ocultar senha' }).click()
  await expect(initial).toHaveAttribute('type', 'password')
  await page.keyboard.press('Escape')
  await expect(create).toBeHidden()

  await page
    .getByRole('row', { name: new RegExp(agent) })
    .getByRole('button', { name: /^Editar/ })
    .click()
  const edit = page.getByRole('dialog', { name: 'Editar usuário' })
  const reset = edit.getByLabel('Nova senha')
  await reset.fill('fraca')
  await expect(reset).toHaveAttribute('type', 'password')
  await edit.getByRole('button', { name: 'Mostrar senha' }).click()
  await expect(reset).toHaveAttribute('type', 'text')
  await edit.getByRole('button', { name: 'Ocultar senha' }).click()
  await expect(reset).toHaveAttribute('type', 'password')
})

test('administrador não desativa a própria conta', async ({ page }) => {
  await signIn(page, admin.email, admin.password)
  await page.goto(`/admin/usuarios?busca=${encodeURIComponent(admin.email)}`)
  await page.getByRole('button', { name: `Editar ${admin.name}` }).click()
  const drawer = page.getByRole('dialog', { name: 'Editar usuário' })
  await expect(drawer.getByRole('switch', { name: 'Ativo' })).toBeDisabled()
  await expect(drawer.getByLabel('Papel')).toBeDisabled()
  await expect(drawer.getByText('Você não pode desativar a própria conta.')).toBeVisible()
})

test('supervisor cadastra e desativa módulos do próprio setor', async ({ page, baseURL }) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  await signIn(page, supervisor, userPassword)

  await expect(page.getByRole('link', { name: 'Módulos' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Setores' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Usuários' })).toHaveCount(0)

  await page.getByRole('link', { name: 'Módulos' }).click()
  await expect(page.getByText(`Cadastro · ${sector.name}`)).toBeVisible()
  await expect(page.getByText('Nenhum módulo cadastrado.')).toBeVisible()

  for (const name of ['Folha de pagamento', 'Contabilidade geral']) {
    await page.getByRole('button', { name: 'Novo módulo' }).click()
    const drawer = page.getByRole('dialog', { name: 'Novo módulo' })
    await drawer.getByLabel('Nome').fill(name)
    await drawer.getByRole('button', { name: 'Cadastrar módulo' }).click()
    await expect(drawer).toBeHidden()
    await expect(page.getByRole('row', { name: new RegExp(name) })).toContainText('Ativo')
  }

  await page.getByRole('button', { name: 'Novo módulo' }).click()
  const duplicate = page.getByRole('dialog', { name: 'Novo módulo' })
  await duplicate.getByLabel('Nome').fill('FOLHA DE PAGAMENTO')
  await duplicate.getByRole('button', { name: 'Cadastrar módulo' }).click()
  await expect(duplicate.getByRole('alert')).toHaveText(
    'Já existe um módulo com este nome no setor.',
  )
  await duplicate.getByRole('button', { name: 'Cancelar' }).click()

  await page.getByRole('button', { name: 'Editar Folha de pagamento' }).click()
  const drawer = page.getByRole('dialog', { name: 'Editar módulo' })
  await drawer.getByRole('switch', { name: 'Ativo' }).click()
  await drawer.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByText('Módulo salvo').last()).toBeVisible()
  await expect(page.getByRole('row', { name: /Folha de pagamento/ })).toContainText('Inativo')

  await expect(page.getByRole('row').last()).toContainText('Folha de pagamento')

  await page.goto('/admin/usuarios')
  await expect(page).toHaveURL(/\/dashboard$/)
})

test('administrador gerencia módulos de qualquer setor', async ({ page, baseURL }) => {
  const { sector } = await seedSector(baseURL!)
  await signIn(page, admin.email, admin.password)
  await page.getByRole('link', { name: 'Módulos' }).click()
  await chooseOption(page, 'Setor', sector.name)
  await expect(page.getByText(`Cadastro · ${sector.name}`)).toBeVisible()

  await page.getByRole('button', { name: 'Novo módulo' }).click()
  const drawer = page.getByRole('dialog', { name: 'Novo módulo' })
  await drawer.getByLabel('Nome').fill('Prestação de contas')
  await drawer.getByRole('button', { name: 'Cadastrar módulo' }).click()
  await expect(page.getByRole('row', { name: /Prestação de contas/ })).toBeVisible()
})

test('atendente não acessa a administração', async ({ page, baseURL }) => {
  const { agent } = await seedSector(baseURL!)
  await signIn(page, agent, userPassword)
  await expect(page.getByRole('heading', { name: 'Chamados' })).toBeVisible()

  await expect(page.getByText('Administração')).toHaveCount(0)
  for (const name of ['Módulos', 'Setores', 'Usuários']) {
    await expect(page.getByRole('link', { name })).toHaveCount(0)
  }
  for (const path of ['/modulos', '/admin/setores', '/admin/usuarios']) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/dashboard$/)
  }
  // O Sistema legado passa a ser dos três perfis (spec #765).
  await page.goto('/admin/legado')
  await expect(page.getByRole('heading', { name: 'Sistema legado' })).toBeVisible()

  expect((await page.request.get('/api/users')).status()).toBe(403)
  expect((await page.request.post('/api/sectors', { data: { name: 'X' } })).status()).toBe(403)
})

for (const theme of [
  { scheme: 'light' as const, sidebar: 'rgb(255, 255, 255)' },
  { scheme: 'dark' as const, sidebar: 'rgb(24, 24, 27)' },
]) {
  test(`telas de administração usam o design system no tema ${theme.scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme.scheme })
    await signIn(page, admin.email, admin.password)
    await page.goto('/admin/setores')
    await expect(page.locator('[data-slot=sidebar-inner]')).toHaveCSS(
      'background-color',
      theme.sidebar,
    )
    await expect(page.getByRole('heading', { name: 'Setores' })).toHaveCSS(
      'font-family',
      /IBM Plex Serif/,
    )
    await expect(page.getByText('GCASPP')).toBeVisible()
  })
}

test('apelido acompanha o nome no cadastro e não muda na edição', async ({ page, baseURL }) => {
  const { sector } = await seedSector(baseURL!)
  const { id } = unique()
  await signIn(page, admin.email, admin.password)
  await page.goto('/admin/usuarios')

  await page.getByRole('button', { name: 'Novo usuário' }).click()
  const drawer = page.getByRole('dialog', { name: 'Novo usuário' })
  const nickname = drawer.getByLabel('Apelido')
  await expect(drawer.getByText('O cliente vê este nome nas mensagens.')).toBeVisible()

  await drawer.getByLabel('Nome').fill('Ana')
  await expect(nickname).toHaveValue('Ana')
  await drawer.getByLabel('Nome').fill(`Ana Maria ${id}`)
  await expect(nickname).toHaveValue(`Ana ${id}`)

  await nickname.fill(`Aninha ${id}`)
  await drawer.getByLabel('Nome').fill(`Ana Maria Souza ${id}`)
  await expect(nickname).toHaveValue(`Aninha ${id}`)
  await nickname.fill('')
  await drawer.getByLabel('Nome').fill(`Ana Clara ${id}`)
  await expect(nickname).toHaveValue('')

  await drawer.getByLabel('E-mail').fill(`ana.${id}@e2e.test`)
  await chooseOption(page, 'Setor', sector.name)
  await drawer.getByLabel('Senha inicial').fill(userPassword)
  await drawer.getByRole('button', { name: 'Cadastrar usuário' }).click()
  await expect(page.getByText('Usuário salvo')).toBeVisible()
  await page.getByRole('searchbox', { name: 'Buscar usuários' }).fill(`ana.${id}@e2e.test`)

  await page.getByRole('button', { name: `Editar Ana Clara ${id}` }).click()
  const edit = page.getByRole('dialog', { name: 'Editar usuário' })
  await expect(edit.getByLabel('Apelido')).toHaveValue(`Ana ${id}`)
  await edit.getByLabel('Nome').fill(`Ana Beatriz Lima ${id}`)
  await expect(edit.getByLabel('Apelido')).toHaveValue(`Ana ${id}`)
  await edit.getByRole('button', { name: 'Salvar' }).click()
  await expect(edit).toHaveCount(0)
  await page.getByRole('button', { name: `Editar Ana Beatriz Lima ${id}` }).click()
  await expect(
    page.getByRole('dialog', { name: 'Editar usuário' }).getByLabel('Apelido'),
  ).toHaveValue(`Ana ${id}`)
})

test('apelido repetido é recusado no formulário', async ({ page, baseURL }) => {
  const { sector } = await seedSector(baseURL!)
  const { id } = unique()
  await signIn(page, admin.email, admin.password)
  await page.goto('/admin/usuarios')

  const register = async (email: string) => {
    const drawer = page.getByRole('dialog', { name: 'Novo usuário' })
    await page.getByRole('button', { name: 'Novo usuário' }).click()
    await drawer.getByLabel('Nome').fill(`Rui Dias ${id}`)
    await drawer.getByLabel('E-mail').fill(email)
    await chooseOption(page, 'Setor', sector.name)
    await drawer.getByLabel('Senha inicial').fill(userPassword)
    await drawer.getByRole('button', { name: 'Cadastrar usuário' }).click()
    return drawer
  }

  await register(`rui.${id}@e2e.test`)
  await expect(page.getByText('Usuário salvo')).toBeVisible()
  await expect(page.getByRole('dialog', { name: 'Novo usuário' })).toHaveCount(0)

  const drawer = await register(`rui2.${id}@e2e.test`)
  await expect(drawer.getByText('Já existe um usuário com este apelido.')).toBeVisible()

  await drawer.getByLabel('Apelido').fill(`Rui D ${id}`)
  await drawer.getByRole('button', { name: 'Cadastrar usuário' }).click()
  await expect(drawer).toHaveCount(0)
})

test('lista de usuários em páginas de 10, com busca e ordem no endereço', async ({
  page,
  baseURL,
}) => {
  const { sector } = await seedSector(baseURL!)
  const { id } = unique()
  const api = await adminApi(baseURL!)
  const names = Array.from(
    { length: 23 },
    (_, i) => `Lista ${id} ${String(i + 1).padStart(2, '0')}`,
  )
  for (const [i, name] of names.entries()) {
    const created = await api.post('/api/users', {
      data: {
        name,
        email: `lista${i}.${id}@e2e.test`,
        role: 'agent',
        sectorId: sector.id,
        password: userPassword,
      },
    })
    expect(created.ok()).toBeTruthy()
    if (i >= 20) {
      const user = (await created.json()) as { id: number }
      const updated = await api.put(`/api/users/${user.id}`, {
        data: {
          name,
          email: `lista${i}.${id}@e2e.test`,
          role: 'agent',
          sectorId: sector.id,
          active: false,
        },
      })
      expect(updated.ok()).toBeTruthy()
    }
  }
  await api.dispose()

  await signIn(page, admin.email, admin.password)
  await page.goto('/admin/usuarios')
  const search = page.getByRole('searchbox', { name: 'Buscar usuários' })
  const rows = page.getByRole('row').filter({ hasText: `Lista ${id}` })
  const pagination = page.getByRole('navigation', { name: 'Paginação' })
  await expect(search).toHaveAttribute('placeholder', 'Nome, apelido ou e-mail')

  await search.fill(`LISTA ${id}`)
  await expect(page).toHaveURL(/busca=/)
  await expect(rows).toHaveCount(10)
  await expect(rows.first()).toContainText(names[0])
  await expect(page.getByText('Página 1 de 3 · 23 usuários')).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Usuário' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
  await expect(pagination.getByRole('button', { name: 'Anterior' })).toBeDisabled()

  await pagination.getByRole('button', { name: 'Próxima' }).click()
  await expect(page).toHaveURL(/pagina=2/)
  await expect(rows).toHaveCount(10)
  await expect(rows.first()).toContainText(names[10])
  await pagination.getByRole('button', { name: 'Próxima' }).click()
  await expect(page).toHaveURL(/pagina=3/)
  await expect(rows).toHaveCount(3)
  await expect(rows.last()).toContainText(names[22])
  await expect(rows.last()).toContainText('Inativo')
  await expect(pagination.getByRole('button', { name: 'Próxima' })).toBeDisabled()

  await page.getByRole('button', { name: 'Situação', exact: true }).click()
  await expect(page).toHaveURL(/ordem=situacao/)
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(search).toHaveValue(`LISTA ${id}`)
  await expect(rows.first()).toContainText(names[0])
  await page.getByRole('button', { name: 'Situação', exact: true }).click()
  await expect(page).toHaveURL(/direcao=desc/)
  await expect(rows.first()).toContainText(names[22])
  await expect(rows.first()).toContainText('Inativo')
  await expect(page.getByRole('columnheader', { name: 'Situação' })).toHaveAttribute(
    'aria-sort',
    'descending',
  )

  await page.goto(
    `/admin/usuarios?busca=${encodeURIComponent(`lista ${id}`)}&ordem=situacao&direcao=desc&pagina=9`,
  )
  await expect(page).toHaveURL(/pagina=9/)
  await expect(rows).toHaveCount(3)
  await expect(page.getByText('Página 3 de 3 · 23 usuários')).toBeVisible()

  await pagination.getByRole('button', { name: 'Anterior' }).click()
  await expect(page).toHaveURL(/pagina=2/)
  await expect(page.getByText('Página 2 de 3 · 23 usuários')).toBeVisible()
  await expect(rows).toHaveCount(10)

  await search.fill(`lista2.${id}@e2e`)
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(page).toHaveURL(/ordem=situacao/)
  await expect(page).toHaveURL(/direcao=desc/)
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(names[2])
  await expect(pagination).toBeHidden()

  await page.getByRole('button', { name: `Editar ${names[2]}` }).click()
  await expect(page.getByRole('dialog', { name: 'Editar usuário' })).toBeVisible()
  await page.keyboard.press('Escape')

  await search.fill(`ninguém ${id}`)
  await expect(page.getByText('Nenhum usuário encontrado.')).toBeVisible()
  await expect(rows).toHaveCount(0)

  await page.setViewportSize({ width: 390, height: 844 })
  await search.fill(`lista2.${id}@e2e`)
  await expect(rows.first()).toContainText(`Atendente · ${sector.name}`)
  await expect(page.getByRole('columnheader', { name: 'Papel' })).toBeHidden()
  await expect(page.getByRole('button', { name: `Editar ${names[2]}` })).toBeInViewport({
    ratio: 1,
  })
})

test('administrador grava, troca e limpa o Usuário no legado', async ({ page, baseURL }) => {
  const { id } = unique()
  const { sector } = await seedSector(baseURL!)
  const email = `legado.${id}@e2e.test`

  await signIn(page, admin.email, admin.password)
  await page.goto('/admin/usuarios')

  await page.getByRole('button', { name: 'Novo usuário' }).click()
  const drawer = page.getByRole('dialog', { name: 'Novo usuário' })
  await expect(
    drawer.getByText(
      'Opcional. Nome deste usuário na lista Usuário do legado; o robô lança no nome de quem encerrou.',
    ),
  ).toBeVisible()
  await drawer.getByLabel('Nome').fill(`Fulana ${id}`)
  await drawer.getByLabel('E-mail').fill(email)
  await chooseOption(page, 'Papel', 'Atendente')
  await chooseOption(page, 'Setor', sector.name)
  await drawer.getByLabel('Senha inicial').fill(userPassword)
  await drawer.getByLabel('Usuário no legado').fill('  fulana.legado  ')
  await drawer.getByRole('button', { name: 'Cadastrar usuário' }).click()
  await expect(drawer).toBeHidden()

  await page.getByRole('searchbox', { name: 'Buscar usuários' }).fill(email)
  const row = page.getByRole('row', { name: new RegExp(email) })
  await expect(row).toContainText('No legado: fulana.legado')

  await page.getByRole('button', { name: `Editar Fulana ${id}` }).click()
  const editDrawer = page.getByRole('dialog', { name: 'Editar usuário' })
  await expect(editDrawer.getByLabel('Usuário no legado')).toHaveValue('fulana.legado')
  await editDrawer.getByLabel('Usuário no legado').fill('   ')
  await editDrawer.getByRole('button', { name: 'Salvar' }).click()
  await expect(editDrawer.getByRole('alert')).toHaveText(
    'O Usuário no legado não pode ficar em branco.',
  )

  await editDrawer.getByLabel('Usuário no legado').fill('fulana.nova')
  await editDrawer.getByRole('button', { name: 'Salvar' }).click()
  await expect(editDrawer).toBeHidden()
  await expect(row).toContainText('No legado: fulana.nova')

  await page.getByRole('button', { name: `Editar Fulana ${id}` }).click()
  await expect(editDrawer.getByLabel('Usuário no legado')).toHaveValue('fulana.nova')
  await editDrawer.getByLabel('Usuário no legado').fill('')
  await editDrawer.getByRole('button', { name: 'Salvar' }).click()
  await expect(editDrawer).toBeHidden()
  await expect(row).not.toContainText('No legado')
})

test('administrador grava, troca e limpa o Setor no legado do setor', async ({ page }) => {
  const { id } = unique()
  const name = `Setor legado ${id}`

  await signIn(page, admin.email, admin.password)
  await page.goto('/admin/setores')

  await page.getByRole('button', { name: 'Novo setor' }).click()
  const drawer = page.getByRole('dialog', { name: 'Novo setor' })
  await expect(
    drawer.getByText('Opcional. Setor correspondente no legado; o robô preenche o campo Setor.'),
  ).toBeVisible()
  await drawer.getByLabel('Nome').fill(name)
  await drawer.getByLabel('Setor no legado').fill('  RECEITA  ')
  await drawer.getByRole('button', { name: 'Cadastrar setor' }).click()
  await expect(drawer).toBeHidden()

  const row = page.getByRole('row', { name: new RegExp(name) })
  await expect(row).toContainText('No legado: RECEITA')

  await page.getByRole('button', { name: `Editar ${name}` }).click()
  const edit = page.getByRole('dialog', { name: 'Editar setor' })
  await expect(edit.getByLabel('Setor no legado')).toHaveValue('RECEITA')
  await edit.getByLabel('Setor no legado').fill('   ')
  await edit.getByRole('button', { name: 'Salvar' }).click()
  await expect(edit.getByRole('alert')).toHaveText('O Setor no legado não pode ficar em branco.')
  await edit.getByLabel('Setor no legado').fill('Fazenda')
  await edit.getByRole('button', { name: 'Salvar' }).click()
  await expect(edit).toBeHidden()
  await expect(row).toContainText('No legado: Fazenda')

  await page.getByRole('button', { name: `Editar ${name}` }).click()
  await expect(edit.getByLabel('Setor no legado')).toHaveValue('Fazenda')
  await edit.getByLabel('Setor no legado').fill('')
  await edit.getByRole('button', { name: 'Salvar' }).click()
  await expect(edit).toBeHidden()
  await expect(row).not.toContainText('No legado')
})

test('administrador e supervisor gravam o de-para do módulo', async ({
  page,
  browser,
  baseURL,
}) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  const { id } = unique()
  const name = `Módulo legado ${id}`

  const otherApi = await adminApi(baseURL!)
  const otherSector = await json<{ id: number }>(
    await otherApi.post('/api/sectors', { data: { name: `Outro setor ${id}` } }),
  )
  await otherApi.dispose()

  await signIn(page, admin.email, admin.password)
  await page.goto('/modulos')
  await chooseOption(page, 'Setor', sector.name)

  await page.getByRole('button', { name: 'Novo módulo' }).click()
  const drawer = page.getByRole('dialog', { name: 'Novo módulo' })
  await expect(
    drawer.getByText('Opcional. Item da lista Sistema do legado; o robô preenche o campo Sistema.'),
  ).toBeVisible()
  await expect(
    drawer.getByText(
      'Opcional. Setor do módulo no legado; tem prioridade sobre o setor do chamado.',
    ),
  ).toBeVisible()
  await drawer.getByLabel('Nome').fill(name)
  await drawer.getByLabel('Sistema no legado').fill('  SISTEMA  ')
  await drawer.getByLabel('Setor no legado').fill(' SOCIAL ')
  await drawer.getByRole('button', { name: 'Cadastrar módulo' }).click()
  await expect(drawer).toBeHidden()

  const row = page.getByRole('row', { name: new RegExp(name) })
  await expect(row).toContainText('No legado: Sistema SISTEMA · Setor SOCIAL')

  await page.getByRole('button', { name: `Editar ${name}` }).click()
  const edit = page.getByRole('dialog', { name: 'Editar módulo' })
  await expect(edit.getByLabel('Sistema no legado')).toHaveValue('SISTEMA')
  await expect(edit.getByLabel('Setor no legado')).toHaveValue('SOCIAL')
  await edit.getByLabel('Setor no legado').fill('')
  await edit.getByRole('button', { name: 'Salvar' }).click()
  await expect(edit).toBeHidden()
  await expect(row).toContainText('No legado: Sistema SISTEMA')
  await expect(row).not.toContainText('SOCIAL')

  await page.getByRole('button', { name: `Editar ${name}` }).click()
  await edit.getByLabel('Sistema no legado').fill('   ')
  await edit.getByRole('button', { name: 'Salvar' }).click()
  await expect(edit.getByRole('alert')).toHaveText('O Sistema no legado não pode ficar em branco.')
  await edit.getByLabel('Sistema no legado').fill('')
  await edit.getByRole('button', { name: 'Salvar' }).click()
  await expect(edit).toBeHidden()
  await expect(row).not.toContainText('No legado')

  await page.getByRole('button', { name: `Editar ${name}` }).click()
  await edit.getByLabel('Sistema no legado').fill('SISTEMA')
  await edit.getByLabel('Setor no legado').fill('SOCIAL')
  await edit.getByRole('button', { name: 'Salvar' }).click()
  await expect(edit).toBeHidden()

  const modules = await page.request.get(`/api/sectors/${sector.id}/modules`)
  const list = (await modules.json()) as { id: number; name: string }[]
  const moduleID = list.find((module) => module.name === name)!.id

  const context = await browser.newContext()
  const supPage = await context.newPage()
  await signIn(supPage, supervisor, userPassword)
  await supPage.goto('/modulos')
  const supRow = supPage.getByRole('row', { name: new RegExp(name) })
  await expect(supRow).toContainText('No legado: Sistema SISTEMA · Setor SOCIAL')
  await supPage.getByRole('button', { name: `Editar ${name}` }).click()
  const supDrawer = supPage.getByRole('dialog', { name: 'Editar módulo' })
  await expect(supDrawer.getByLabel('Sistema no legado')).toHaveValue('SISTEMA')
  await expect(supDrawer.getByLabel('Setor no legado')).toHaveValue('SOCIAL')
  await supDrawer.getByLabel('Nome').fill(`${name} revisado`)
  await supDrawer.getByLabel('Sistema no legado').fill('SISTEMA SUP')
  await supDrawer.getByRole('button', { name: 'Salvar' }).click()
  await expect(supDrawer).toBeHidden()

  const supRenamed = supPage.getByRole('row', { name: new RegExp(`${name} revisado`) })
  await expect(supRenamed).toContainText('No legado: Sistema SISTEMA SUP · Setor SOCIAL')
  await supPage.getByRole('button', { name: `Editar ${name} revisado` }).click()
  await supDrawer.getByLabel('Setor no legado').fill('')
  await supDrawer.getByRole('button', { name: 'Salvar' }).click()
  await expect(supDrawer).toBeHidden()
  await expect(supRenamed).toContainText('No legado: Sistema SISTEMA SUP')
  await expect(supRenamed).not.toContainText('SOCIAL')

  await supPage.getByRole('button', { name: `Editar ${name} revisado` }).click()
  await supDrawer.getByLabel('Sistema no legado').fill('')
  await supDrawer.getByRole('button', { name: 'Salvar' }).click()
  await expect(supDrawer).toBeHidden()
  await expect(supRenamed).not.toContainText('No legado')

  const systemPath = `/api/sectors/${sector.id}/modules/${moduleID}/legacy-system`
  const sectorPath = `/api/sectors/${sector.id}/modules/${moduleID}/legacy-sector`
  expect(
    (await supPage.request.put(systemPath, { data: { legacySystem: 'OUTRO' } })).status(),
  ).toBe(200)
  expect(
    (await supPage.request.put(sectorPath, { data: { legacySector: 'OUTRO' } })).status(),
  ).toBe(200)
  expect(
    (
      await supPage.request.put(`/api/sectors/${sector.id}/legacy-sector`, {
        data: { legacySector: 'CONTABILIDADE' },
      })
    ).status(),
  ).toBe(200)
  expect(
    (
      await supPage.request.put(`/api/sectors/${otherSector.id}/legacy-sector`, {
        data: { legacySector: 'X' },
      })
    ).status(),
  ).toBe(403)
  expect(
    (
      await supPage.request.put(
        `/api/sectors/${otherSector.id}/modules/${moduleID}/legacy-system`,
        {
          data: { legacySystem: 'X' },
        },
      )
    ).status(),
  ).toBe(403)
  expect(
    (
      await supPage.request.put(`/api/sectors/${sector.id}`, {
        data: { name: 'Invadido' },
      })
    ).status(),
  ).toBe(403)
  expect((await supPage.request.post('/api/sectors', { data: { name: 'X' } })).status()).toBe(403)

  await page.reload()
  await chooseOption(page, 'Setor', sector.name)
  const renamed = page.getByRole('row', { name: new RegExp(`${name} revisado`) })
  await expect(renamed).toContainText('No legado: Sistema OUTRO · Setor OUTRO')
  await context.close()
})

test('supervisor edita só o Setor no legado do próprio setor', async ({ page, baseURL }) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  await signIn(page, supervisor, userPassword)

  await page.getByRole('link', { name: 'Setores' }).click()
  await expect(page.getByRole('heading', { name: 'Setores' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Novo setor' })).toHaveCount(0)
  await expect(page.getByRole('row')).toHaveCount(2)

  const row = page.getByRole('row', { name: new RegExp(sector.name) })
  await expect(row).toBeVisible()
  await page.getByRole('button', { name: `Editar ${sector.name}` }).click()
  const drawer = page.getByRole('dialog', { name: 'Editar setor' })
  await expect(drawer.getByLabel('Nome')).toBeDisabled()
  await expect(drawer.getByLabel('E-mail')).toBeDisabled()
  await drawer.getByLabel('Setor no legado').fill('  CONTABILIDADE  ')
  await drawer.getByRole('button', { name: 'Salvar' }).click()
  await expect(drawer).toBeHidden()
  await expect(row).toContainText('No legado: CONTABILIDADE')

  await page.getByRole('button', { name: `Editar ${sector.name}` }).click()
  await drawer.getByLabel('Setor no legado').fill('   ')
  await drawer.getByRole('button', { name: 'Salvar' }).click()
  await expect(drawer.getByRole('alert')).toHaveText('O Setor no legado não pode ficar em branco.')
  await drawer.getByLabel('Setor no legado').fill('')
  await drawer.getByRole('button', { name: 'Salvar' }).click()
  await expect(drawer).toBeHidden()
  await expect(row).not.toContainText('No legado')
})

test('salvar o módulo só chama o de-para quando o valor muda', async ({ page, baseURL }) => {
  const { sector } = await seedSector(baseURL!)
  const { id } = unique()
  const name = `Módulo sem mudança ${id}`

  let legacyCalls = 0
  page.on('request', (request) => {
    if (/\/legacy-(system|sector)$/.test(new URL(request.url()).pathname)) {
      legacyCalls += 1
    }
  })

  await signIn(page, admin.email, admin.password)
  await page.goto('/modulos')
  await chooseOption(page, 'Setor', sector.name)

  await page.getByRole('button', { name: 'Novo módulo' }).click()
  const drawer = page.getByRole('dialog', { name: 'Novo módulo' })
  await drawer.getByLabel('Nome').fill(name)
  await drawer.getByLabel('Sistema no legado').fill('SISTEMA')
  await drawer.getByRole('button', { name: 'Cadastrar módulo' }).click()
  await expect(drawer).toBeHidden()
  await expect.poll(() => legacyCalls).toBe(1)

  await page.getByRole('button', { name: `Editar ${name}` }).click()
  const edit = page.getByRole('dialog', { name: 'Editar módulo' })
  await edit.getByLabel('Nome').fill(`${name} revisado`)
  await edit.getByRole('button', { name: 'Salvar' }).click()
  await expect(edit).toBeHidden()
  await expect.poll(() => legacyCalls).toBe(1)
})

test('falha no de-para do módulo mantém a janela aberta e o reenvio completa', async ({
  page,
  baseURL,
}) => {
  const { sector } = await seedSector(baseURL!)
  const { id } = unique()
  const name = `Módulo com falha ${id}`

  await signIn(page, admin.email, admin.password)
  await page.goto('/modulos')
  await chooseOption(page, 'Setor', sector.name)

  let failNext = true
  await page.route('**/legacy-system', async (route) => {
    if (failNext) {
      failNext = false
      await route.abort('failed')
      return
    }
    await route.continue()
  })

  await page.getByRole('button', { name: 'Novo módulo' }).click()
  const drawer = page.getByRole('dialog')
  await drawer.getByLabel('Nome').fill(name)
  await drawer.getByLabel('Sistema no legado').fill('SISTEMA')
  await drawer.getByRole('button', { name: 'Cadastrar módulo' }).click()

  await expect(drawer.getByRole('alert')).toContainText(
    'O módulo foi salvo, mas o de-para com o legado não. Salve de novo para completar.',
  )
  await expect(drawer.getByLabel('Sistema no legado')).toHaveValue('SISTEMA')

  await drawer.getByRole('button', { name: 'Salvar' }).click()
  await expect(drawer).toBeHidden()
  const rows = page.getByRole('row', { name: new RegExp(name) })
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText('No legado: Sistema SISTEMA')
})
