import { execFileSync } from 'node:child_process'
import { expect, request as apiRequest, type Page } from '@playwright/test'
import {
  addSolutions,
  admin,
  adminApi,
  clearSession,
  e2eDbContainer,
  json,
  login,
  openColumnFilter,
  seedSector,
  signIn,
  test,
  topbarMetrics,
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
      home: 'Atendimentos',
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
  await expect(agentPage).toHaveURL(/\/atendimentos$/)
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
  await expect(page.getByRole('heading', { name: 'Módulos' })).toBeVisible()
  await expect(page.getByText(`Cadastro · ${sector.name}`)).toHaveCount(0)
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
  await expect(page.getByRole('heading', { name: 'Módulos' })).toBeVisible()
  await expect(page.getByText(`Cadastro · ${sector.name}`)).toHaveCount(0)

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
    await expect(page).toHaveURL(/\/atendimentos$/)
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
  const sizeSelect = () => page.getByRole('combobox', { name: 'Por página' })
  const chooseSize = async (size: number) => {
    await sizeSelect().click()
    await page.getByRole('option', { name: String(size), exact: true }).click()
  }
  const sortBy = async (column: string, direction: 'Crescente' | 'Decrescente') => {
    await page.getByRole('table').getByRole('button', { name: column, exact: true }).click()
    await page.getByRole('radio', { name: direction, exact: true }).click()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('radio', { name: direction, exact: true })).toHaveCount(0)
  }
  await expect(search).toHaveAttribute('placeholder', 'Nome, apelido ou e-mail')

  await search.fill(`LISTA ${id}`)
  await expect(page).toHaveURL(/busca=/)
  await expect(rows).toHaveCount(10)
  await expect(sizeSelect()).toContainText('10')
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

  await chooseSize(20)
  await expect(page).toHaveURL(/tamanho=20/)
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(rows).toHaveCount(20)
  await expect(page.getByText('Página 1 de 2 · 23 usuários')).toBeVisible()
  await pagination.getByRole('button', { name: 'Próxima' }).click()
  await expect(page).toHaveURL(/pagina=2/)
  await expect(rows).toHaveCount(3)
  await page.reload()
  await expect(page).toHaveURL(/tamanho=20/)
  await expect(page).toHaveURL(/pagina=2/)
  await expect(rows).toHaveCount(3)
  await chooseSize(50)
  await expect(page).toHaveURL(/tamanho=50/)
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(rows).toHaveCount(23)
  await expect(page.getByText('Página 1 de 1 · 23 usuários')).toBeVisible()
  await chooseSize(100)
  await expect(page).toHaveURL(/tamanho=100/)
  await expect(rows).toHaveCount(23)
  await chooseSize(10)
  await expect(page).not.toHaveURL(/tamanho=/)
  await expect(rows).toHaveCount(10)
  await expect(page.getByText('Página 1 de 3 · 23 usuários')).toBeVisible()

  await sortBy('Situação', 'Crescente')
  await expect(page).toHaveURL(/ordem=situacao/)
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(search).toHaveValue(`LISTA ${id}`)
  await expect(rows.first()).toContainText(names[0])
  await sortBy('Situação', 'Decrescente')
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
  await expect(page.getByText('Página 1 de 1 · 1 usuário')).toBeVisible()
  await expect(pagination.getByRole('button', { name: 'Próxima' })).toBeDisabled()

  await page.getByRole('button', { name: `Editar ${names[2]}` }).click()
  await expect(page.getByRole('dialog', { name: 'Editar usuário' })).toBeVisible()
  await page.keyboard.press('Escape')

  await search.fill(`ninguém ${id}`)
  await expect(page.getByText('Nenhum usuário encontrado.')).toBeVisible()
  await expect(rows).toHaveCount(0)
  await expect(page.getByRole('columnheader', { name: 'Usuário' })).toBeVisible()

  await page.getByRole('link', { name: 'Setores' }).click()
  await expect(page.getByRole('heading', { name: 'Setores' })).toBeVisible()
  await page.getByRole('button', { name: 'Configurações' }).click()
  await page.getByRole('menuitem', { name: 'Usuários' }).click()
  await expect(page).toHaveURL(/\/admin\/usuarios$/)
  await expect(search).toHaveValue('')
  await expect(sizeSelect()).toContainText('10')
  await expect(page.getByRole('columnheader', { name: 'Usuário' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )

  await page.setViewportSize({ width: 390, height: 844 })
  await search.fill(`lista2.${id}@e2e`)
  await expect(rows.first()).toContainText(`Atendente · ${sector.name}`)
  await expect(page.getByRole('columnheader', { name: 'Papel' })).toBeHidden()
  await expect(page.getByRole('button', { name: `Editar ${names[2]}` })).toBeInViewport({
    ratio: 1,
  })
})

test('mudar filtro em Usuários na página 2 desabilita a paginação com dados anteriores', async ({
  page,
  baseURL,
}) => {
  const { sector } = await seedSector(baseURL!)
  const { id } = unique()
  const names = Array.from(
    { length: 23 },
    (_, i) => `Lista ${id} ${String(i + 1).padStart(2, '0')}-${id}`,
  )
  const api = await adminApi(baseURL!)
  for (const [i, name] of names.entries()) {
    expect(
      (
        await api.post('/api/users', {
          data: {
            name,
            email: `lista${i}.${id}@e2e.test`,
            role: 'agent',
            sectorId: sector.id,
            password: userPassword,
          },
        })
      ).ok(),
    ).toBeTruthy()
  }
  await api.dispose()

  await signIn(page, admin.email, admin.password)
  await page.goto(`/admin/usuarios?busca=${encodeURIComponent(`Lista ${id}`)}&pagina=2`)
  const rows = page.getByRole('row').filter({ hasText: `Lista ${id}` })
  const pagination = page.getByRole('navigation', { name: 'Paginação' })
  await expect(page.getByText('Página 2 de 3 · 23 usuários')).toBeVisible()
  await expect(rows).toHaveCount(10)

  let markHeld = () => {}
  const held = new Promise<void>((resolve) => {
    markHeld = resolve
  })
  let releaseHold = () => {}
  const hold = new Promise<void>((resolve) => {
    releaseHold = resolve
  })
  await page.route('**/api/users?**', async (route) => {
    const url = new URL(route.request().url())
    if (
      url.pathname === '/api/users' &&
      url.searchParams.get('name') === id &&
      url.searchParams.get('page') === '1'
    ) {
      markHeld()
      await hold
    }
    await route.continue()
  })

  await openColumnFilter(page, 'Usuário')
  await page.getByLabel('Contém', { exact: true }).fill(id)
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await held
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(page).toHaveURL(new RegExp(`nome=${id}`))
  await expect(page.getByText('Página 2 de 3 · 23 usuários')).toBeVisible()
  await expect(rows).toHaveCount(10)
  for (const name of ['Anterior', 'Próxima', 'Página 1', 'Página 2', 'Página 3']) {
    await expect(pagination.getByRole('button', { name, exact: true })).toBeDisabled()
  }
  await expect(page.getByRole('combobox', { name: 'Por página' })).toBeDisabled()

  releaseHold()
  await expect(page.getByText('Página 1 de 3 · 23 usuários')).toBeVisible()
  const next = pagination.getByRole('button', { name: 'Próxima', exact: true })
  await expect(next).toBeEnabled()
  await next.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/pagina=2/)
  await expect(page.getByText('Página 2 de 3 · 23 usuários')).toBeVisible()
  await expect(next).toBeFocused()
})

test('Usuários filtram por nome, papel, setor e situação, com etiquetas e Limpar filtros', async ({
  page,
  baseURL,
}) => {
  const { id } = unique()
  const sectorA = await seedSector(baseURL!, `Setor Alfa ${id}`)
  const sectorB = await seedSector(baseURL!, `Setor Beta ${id}`)
  const api = await adminApi(baseURL!)
  const create = async (input: {
    name: string
    nickname: string
    email: string
    role: 'agent' | 'supervisor' | 'admin'
    sectorId: number | null
  }): Promise<{ id: number } & typeof input> => {
    const created = await json<{ id: number }>(
      await api.post('/api/users', { data: { ...input, password: userPassword } }),
    )
    return { ...input, id: created.id }
  }
  const adminUser = await create({
    name: `Alfa ${id} Admin`,
    nickname: `adm ${id}`,
    email: `adm.${id}@e2e.test`,
    role: 'admin',
    sectorId: null,
  })
  const agentA = await create({
    name: `Alfa ${id} Beto`,
    nickname: `Apelido ${id}`,
    email: `beto.${id}@e2e.test`,
    role: 'agent',
    sectorId: sectorA.sector.id,
  })
  const supervisorA = await create({
    name: `Alfa ${id} Supervisora`,
    nickname: `supa ${id}`,
    email: `supa.${id}@e2e.test`,
    role: 'supervisor',
    sectorId: sectorA.sector.id,
  })
  const agentB = await create({
    name: `Alfa ${id} Agente B`,
    nickname: `agb ${id}`,
    email: `agenteb.${id}@e2e.test`,
    role: 'agent',
    sectorId: sectorB.sector.id,
  })
  const supervisorB = await create({
    name: `Alfa ${id} Supervisora B`,
    nickname: `supb ${id}`,
    email: `supb.${id}@e2e.test`,
    role: 'supervisor',
    sectorId: sectorB.sector.id,
  })
  for (const inactive of [supervisorA, supervisorB]) {
    const updated = await api.put(`/api/users/${inactive.id}`, {
      data: {
        name: inactive.name,
        nickname: inactive.nickname,
        email: inactive.email,
        role: inactive.role,
        sectorId: inactive.sectorId,
        active: false,
      },
    })
    expect(updated.ok()).toBeTruthy()
  }
  await api.dispose()

  await signIn(page, admin.email, admin.password)
  const base = `/admin/usuarios?busca=${encodeURIComponent(`Alfa ${id}`)}`
  await page.goto(base)
  const rows = page.getByRole('row').filter({ hasText: `Alfa ${id}` })
  const column = (name: string) =>
    page.getByRole('table').getByRole('button', { name, exact: true })
  const apply = () => page.getByRole('button', { name: 'Aplicar', exact: true }).click()

  await expect(rows).toHaveCount(5)

  await openColumnFilter(page, 'Usuário')
  await page.getByLabel('Contém', { exact: true }).fill(`apelido ${id}`)
  await apply()
  await expect(page).toHaveURL(/nome=/)
  await expect(page).toHaveURL(/busca=/)
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(agentA.name)
  await expect(column('Usuário')).toHaveAttribute('data-filtered', 'true')
  await expect(column('Usuário')).toHaveClass(/bg-accent-soft/)
  await expect(page.getByText(`Usuário: apelido ${id}`)).toBeVisible()
  await page.getByRole('button', { name: 'Remover filtro Usuário' }).click()
  await expect(page).not.toHaveURL(/nome=/)
  await expect(rows).toHaveCount(5)

  await openColumnFilter(page, 'Usuário')
  await page.getByLabel('Contém', { exact: true }).fill(`agenteb.${id}@`)
  await apply()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(agentB.name)
  await page.getByRole('button', { name: 'Remover filtro Usuário' }).click()
  await expect(rows).toHaveCount(5)

  await openColumnFilter(page, 'Papel')
  await page.getByRole('checkbox', { name: 'Atendente', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Administrador', exact: true }).click()
  await apply()
  await expect(page).toHaveURL(/papel=agent%2Cadmin/)
  await expect(rows).toHaveCount(3)
  await expect(page.getByText('Papel: Atendente, Administrador')).toBeVisible()

  await openColumnFilter(page, 'Setor')
  const sectorSearch = page.getByRole('searchbox', { name: 'Buscar valor de Setor' })
  await sectorSearch.fill('beta')
  await expect(page.getByRole('checkbox', { name: sectorA.sector.name, exact: true })).toHaveCount(
    0,
  )
  await expect(page.getByRole('checkbox', { name: sectorB.sector.name, exact: true })).toBeVisible()
  await sectorSearch.fill(sectorA.sector.name)
  await page.getByRole('checkbox', { name: sectorA.sector.name, exact: true }).click()
  await sectorSearch.fill('todos')
  await page.getByRole('checkbox', { name: 'Todos', exact: true }).click()
  await apply()
  await expect(page).toHaveURL(/setor=/)
  await expect(rows).toHaveCount(2)
  await expect(page.getByText(`Setor: ${sectorA.sector.name}, Todos`)).toBeVisible()

  await openColumnFilter(page, 'Situação')
  await page.getByRole('checkbox', { name: 'Inativo', exact: true }).click()
  await apply()
  await expect(rows).toHaveCount(0)
  await expect(page.getByText('Nenhum usuário encontrado.')).toBeVisible()
  await expect(column('Usuário')).toBeVisible()
  await expect(column('Situação')).toBeVisible()
  await expect(page.getByText('Situação: Inativo')).toBeVisible()
  await page.getByRole('button', { name: 'Remover filtro Situação' }).click()
  await expect(rows).toHaveCount(2)
  await openColumnFilter(page, 'Situação')
  await page.getByRole('checkbox', { name: 'Inativo', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Ativo', exact: true }).click()
  await apply()
  await expect(rows).toHaveCount(2)
  await expect(page.getByText('Situação: Ativo, Inativo')).toBeVisible()

  await page.getByRole('button', { name: 'Remover filtro Papel' }).click()
  await expect(page).not.toHaveURL(/papel=/)
  await expect(rows).toHaveCount(3)

  await openColumnFilter(page, 'Setor')
  await page.getByRole('button', { name: 'Limpar', exact: true }).click()
  await expect(page).not.toHaveURL(/setor=/)
  await expect(page).toHaveURL(/situacao=/)
  await expect(rows).toHaveCount(5)

  await openColumnFilter(page, 'Situação')
  await page.getByRole('button', { name: 'Limpar', exact: true }).click()
  await expect(page).not.toHaveURL(/situacao=/)
  await expect(rows).toHaveCount(5)

  await openColumnFilter(page, 'Usuário')
  await page.getByLabel('Contém', { exact: true }).fill('admin')
  await apply()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(adminUser.name)
  await page.getByRole('button', { name: 'Limpar filtros' }).click()
  await expect(page).not.toHaveURL(/nome=|papel=|setor=|situacao=|busca=/)
  await expect(page.getByRole('button', { name: /^Remover filtro/ })).toHaveCount(0)
  await expect(column('Usuário')).toHaveAttribute('data-filtered', 'false')

  await page.goto(
    `${base}&papel=agent%2Csupervisor&setor=${sectorA.sector.id}&ordem=situacao&direcao=desc&tamanho=20&pagina=1`,
  )
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toContainText(supervisorA.name)
  await expect(rows.first()).toContainText('Inativo')
  await expect(page.getByText('Papel: Atendente, Supervisor')).toBeVisible()
  await expect(page.getByText(`Setor: ${sectorA.sector.name}`)).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Situação' })).toHaveAttribute(
    'aria-sort',
    'descending',
  )
  await expect(page.getByRole('combobox', { name: 'Por página' })).toContainText('20')
  await page.reload()
  await expect(rows).toHaveCount(2)
  await expect(page.getByText('Papel: Atendente, Supervisor')).toBeVisible()
})

test('no celular o botão Filtros abre os mesmos filtros e a ordenação em Usuários', async ({
  page,
  baseURL,
}) => {
  const { id } = unique()
  const sector = await seedSector(baseURL!, `Setor Móvel ${id}`)
  const api = await adminApi(baseURL!)
  for (const [index, person] of [
    { name: `Móvel ${id} Ana`, role: 'agent' as const, nickname: `ana ${id}` },
    { name: `Móvel ${id} Bruno`, role: 'supervisor' as const, nickname: `bruno ${id}` },
  ].entries()) {
    const created = await api.post('/api/users', {
      data: {
        name: person.name,
        nickname: person.nickname,
        email: `movel${index}.${id}@e2e.test`,
        role: person.role,
        sectorId: sector.sector.id,
        password: userPassword,
      },
    })
    expect(created.ok()).toBeTruthy()
  }
  await api.dispose()

  await signIn(page, admin.email, admin.password)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/admin/usuarios?busca=${encodeURIComponent(`Móvel ${id}`)}`)
  const rows = page.getByRole('row').filter({ hasText: `Móvel ${id}` })
  await expect(rows).toHaveCount(2)
  await expect(page.getByRole('button', { name: /^Filtros/ })).toHaveAccessibleName('Filtros')

  await page.getByRole('button', { name: /^Filtros/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Filtros' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText('Nenhum filtro ativo')).toBeVisible()
  await dialog.getByRole('combobox', { name: 'Ordenar por' }).click()
  await page.getByRole('option', { name: 'Papel' }).click()
  await dialog.getByRole('button', { name: 'Ordem crescente' }).click()
  await dialog.getByRole('button', { name: 'Aplicar' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page).toHaveURL(/ordem=papel/)
  await expect(page).toHaveURL(/direcao=desc/)
  await expect(rows.first()).toContainText(`Móvel ${id} Bruno`)

  await page.getByRole('button', { name: /^Filtros/ }).click()
  const panel = page.getByRole('dialog', { name: 'Filtros' })
  await panel.getByRole('button', { name: 'Papel', exact: true }).click()
  await panel.getByRole('checkbox', { name: 'Supervisor', exact: true }).click()
  await panel.getByRole('button', { name: 'Aplicar' }).click()
  await expect(panel).toHaveCount(0)
  await expect(page).toHaveURL(/papel=supervisor/)
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Móvel ${id} Bruno`)
  await expect(rows.first()).toContainText(`Supervisor · ${sector.sector.name}`)
  await expect(page.getByRole('button', { name: /^Filtros/ })).toHaveAccessibleName(
    'Filtros, 1 ativo',
  )
  await expect(page.getByText('Papel: Supervisor')).toBeVisible()

  await page.getByRole('button', { name: 'Remover filtro Papel' }).click()
  await expect(rows).toHaveCount(2)
  await expect(page.getByRole('button', { name: /^Filtros/ })).toHaveAccessibleName('Filtros')
})

test('Setores filtram por texto, e-mail, número e conexão, ordenam e limpam os filtros', async ({
  page,
  baseURL,
  onlySectors,
}) => {
  const { id } = unique()
  const api = await adminApi(baseURL!)
  const createSector = async (name: string, email: string, legacySector = '') => {
    const created = await json<{ id: number }>(
      await api.post('/api/sectors', { data: { name, email, legacySector } }),
    )
    return { ...created, name, email }
  }
  const aguias = await createSector(`Setor ${id} Águias`, `financeiro.${id}@alfa.test`, 'LEG-AG')
  const contabilidade = await createSector(`Setor ${id} Contabilidade`, `contato.${id}@beta.test`)
  const fazenda = await createSector(`Setor ${id} Fazenda`, `fazenda.${id}@gama.test`)
  expect((await api.post(`/api/sectors/${aguias.id}/connection`)).ok()).toBeTruthy()
  expect((await api.post(`/api/test/messaging/sectors/${aguias.id}/pair`)).ok()).toBeTruthy()
  await api.dispose()
  await onlySectors(aguias.id, contabilidade.id, fazenda.id)

  await signIn(page, admin.email, admin.password)
  const sectorRequests: string[] = []
  page.on('request', (request) => {
    if (request.method() === 'GET' && new URL(request.url()).pathname === '/api/sectors') {
      sectorRequests.push(request.url())
    }
  })
  await page.goto('/admin/setores')
  const rows = page.getByRole('row').filter({ hasText: `Setor ${id}` })
  const column = (name: string) =>
    page.getByRole('table').getByRole('button', { name, exact: true })
  const apply = () => page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  const sortBy = async (name: string, direction: 'Crescente' | 'Decrescente') => {
    await page.getByRole('table').getByRole('button', { name, exact: true }).click()
    await page.getByRole('radio', { name: direction, exact: true }).click()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('radio', { name: direction, exact: true })).toHaveCount(0)
  }

  await expect(rows).toHaveCount(3)
  await expect(rows.first()).toContainText(aguias.name)
  await expect(page.getByRole('row', { name: new RegExp(aguias.name) })).toContainText(
    'No legado: LEG-AG',
  )
  await expect(page.getByRole('button', { name: 'Limpar filtros' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Remover filtro/ })).toHaveCount(0)
  await expect(page.getByRole('combobox', { name: 'Por página' })).toHaveCount(0)
  await expect(page.getByRole('table').getByRole('button', { name: 'Ações' })).toHaveCount(0)
  const initialRequests = sectorRequests.length

  await openColumnFilter(page, 'Setor')
  await page.getByLabel('Contém', { exact: true }).fill('AGUIAS')
  await apply()
  await expect(page).toHaveURL(/nome=AGUIAS/)
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(aguias.name)
  await expect(column('Setor')).toHaveAttribute('data-filtered', 'true')
  await expect(column('Setor')).toHaveClass(/bg-accent-soft/)
  await expect(page.getByText('Setor: AGUIAS')).toBeVisible()
  await page.getByRole('button', { name: 'Remover filtro Setor' }).click()
  await expect(page).not.toHaveURL(/nome=/)
  await expect(rows).toHaveCount(3)

  await openColumnFilter(page, 'E-mail')
  await page.getByLabel('Contém', { exact: true }).fill('BETA')
  await apply()
  await expect(page).toHaveURL(/email=BETA/)
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(contabilidade.name)
  await expect(page.getByText('E-mail: BETA')).toBeVisible()

  await openColumnFilter(page, 'Setor')
  await page.getByLabel('Contém', { exact: true }).fill('contab')
  await apply()
  await expect(page).toHaveURL(/nome=contab/)
  await expect(page).toHaveURL(/email=BETA/)
  await expect(rows).toHaveCount(1)

  await openColumnFilter(page, 'Setor')
  await page.getByLabel('Contém', { exact: true }).fill('fazenda')
  await apply()
  await expect(rows).toHaveCount(0)
  await expect(page.getByText('Nenhum setor encontrado.')).toBeVisible()
  await expect(column('Setor')).toBeVisible()
  await expect(column('E-mail')).toBeVisible()
  await expect(page.getByText('Setor: fazenda')).toBeVisible()
  await expect(page.getByText('E-mail: BETA')).toBeVisible()
  await page.getByRole('button', { name: 'Remover filtro Setor' }).click()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(contabilidade.name)
  await page.getByRole('button', { name: 'Remover filtro E-mail' }).click()
  await expect(rows).toHaveCount(3)

  const phoneDigits = String(5511900000000 + aguias.id)
  await openColumnFilter(page, 'Número')
  await page.getByLabel('Contém', { exact: true }).fill(phoneDigits.slice(-5))
  await apply()
  await expect(page).toHaveURL(/numero=/)
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(aguias.name)
  await expect(page.getByText(`Número: ${phoneDigits.slice(-5)}`)).toBeVisible()
  await page.getByRole('button', { name: 'Remover filtro Número' }).click()
  await expect(rows).toHaveCount(3)

  await openColumnFilter(page, 'Conexão')
  for (const label of ['Conectado', 'Conectando', 'Desconectado', 'Requer QR code']) {
    await expect(page.getByRole('checkbox', { name: label, exact: true })).toBeVisible()
  }
  await page.getByRole('checkbox', { name: 'Conectado', exact: true }).click()
  await apply()
  await expect(page).toHaveURL(/conexao=connected/)
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(aguias.name)
  await expect(page.getByText('Conexão: Conectado')).toBeVisible()

  await openColumnFilter(page, 'Conexão')
  await page.getByRole('checkbox', { name: 'Desconectado', exact: true }).click()
  await apply()
  await expect(page).toHaveURL(/conexao=connected%2Cdisconnected/)
  await expect(rows).toHaveCount(3)
  await expect(page.getByText('Conexão: Conectado, Desconectado')).toBeVisible()

  await openColumnFilter(page, 'Conexão')
  await page.getByRole('button', { name: 'Limpar', exact: true }).click()
  await expect(page).not.toHaveURL(/conexao=/)
  await expect(rows).toHaveCount(3)

  await openColumnFilter(page, 'Setor')
  await page.getByLabel('Contém', { exact: true }).fill(`Setor ${id}`)
  await apply()
  await openColumnFilter(page, 'E-mail')
  await page.getByLabel('Contém', { exact: true }).fill('beta')
  await apply()
  await expect(rows).toHaveCount(1)
  await page.getByRole('button', { name: 'Limpar filtros' }).click()
  await expect(page).not.toHaveURL(/nome=|email=|numero=|conexao=|busca=|pagina=/)
  await expect(rows).toHaveCount(3)
  await expect(page.getByRole('button', { name: /^Remover filtro/ })).toHaveCount(0)
  await expect(column('Setor')).toHaveAttribute('data-filtered', 'false')

  await expect(page.getByRole('columnheader', { name: 'Setor' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
  await sortBy('Setor', 'Decrescente')
  await expect(page).toHaveURL(/direcao=desc/)
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(rows.first()).toContainText(fazenda.name)
  await expect(page.getByRole('columnheader', { name: 'Setor' })).toHaveAttribute(
    'aria-sort',
    'descending',
  )

  await sortBy('E-mail', 'Crescente')
  await expect(page).toHaveURL(/ordem=email/)
  await expect(rows.first()).toContainText(contabilidade.name)

  await sortBy('Número', 'Crescente')
  await expect(page).toHaveURL(/ordem=numero/)
  await expect(rows.first()).toContainText(aguias.name)
  await expect(rows.last()).toContainText(fazenda.name)

  await sortBy('Conexão', 'Decrescente')
  await expect(page).toHaveURL(/ordem=conexao/)
  await expect(page).toHaveURL(/direcao=desc/)
  await expect(rows.first()).toContainText(contabilidade.name)
  await expect(rows.last()).toContainText(aguias.name)
  expect(sectorRequests.length).toBe(initialRequests)
})

test('no celular o botão Filtros abre os mesmos filtros e a ordenação em Setores', async ({
  page,
  baseURL,
  onlySectors,
}) => {
  const { id } = unique()
  const api = await adminApi(baseURL!)
  const createSector = async (name: string, email: string) => {
    const created = await json<{ id: number }>(
      await api.post('/api/sectors', { data: { name, email, legacySector: '' } }),
    )
    return created
  }
  const first = await createSector(`Setor móvel ${id} Alfa`, `alfa.${id}@movel.test`)
  const second = await createSector(`Setor móvel ${id} Beta`, `beta.${id}@movel.test`)
  await api.dispose()
  await onlySectors(first.id, second.id)

  await signIn(page, admin.email, admin.password)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/admin/setores')
  const rows = page.getByRole('row').filter({ hasText: `Setor móvel ${id}` })
  await expect(rows).toHaveCount(2)
  await expect(page.getByRole('button', { name: /^Filtros/ })).toHaveAccessibleName('Filtros')

  await page.getByRole('button', { name: /^Filtros/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Filtros' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText('Nenhum filtro ativo')).toBeVisible()
  await dialog.getByRole('combobox', { name: 'Ordenar por' }).click()
  await page.getByRole('option', { name: 'E-mail' }).click()
  await dialog.getByRole('button', { name: 'Ordem crescente' }).click()
  await dialog.getByRole('button', { name: 'Aplicar' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page).toHaveURL(/ordem=email/)
  await expect(page).toHaveURL(/direcao=desc/)
  await expect(rows.first()).toContainText(`Setor móvel ${id} Beta`)

  await page.getByRole('button', { name: /^Filtros/ }).click()
  const panel = page.getByRole('dialog', { name: 'Filtros' })
  await panel.getByRole('button', { name: 'Setor', exact: true }).click()
  await panel.getByLabel('Contém', { exact: true }).fill('alfa')
  await panel.getByRole('button', { name: 'Aplicar' }).click()
  await expect(panel).toHaveCount(0)
  await expect(page).toHaveURL(/nome=alfa/)
  await expect(page).toHaveURL(/ordem=email/)
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Setor móvel ${id} Alfa`)
  await expect(page.getByRole('button', { name: /^Filtros/ })).toHaveAccessibleName(
    'Filtros, 1 ativo',
  )
  await expect(page.getByText('Setor: alfa')).toBeVisible()

  await page.getByRole('button', { name: /^Filtros/ }).click()
  const reopened = page.getByRole('dialog', { name: 'Filtros' })
  await expect(reopened.getByText('1 ativo')).toBeVisible()
  await reopened.getByRole('button', { name: 'Limpar filtros' }).click()
  await reopened.getByRole('button', { name: 'Aplicar' }).click()
  await expect(reopened).toHaveCount(0)
  await expect(page).not.toHaveURL(/nome=/)
  await expect(page).toHaveURL(/ordem=email/)
  await expect(rows).toHaveCount(2)
  await expect(page.getByRole('button', { name: /^Filtros/ })).toHaveAccessibleName('Filtros')
})

test('Módulos filtram por nome e situação, ordenam e limpam os filtros', async ({
  page,
  baseURL,
}) => {
  const { sector } = await seedSector(baseURL!)
  const { id } = unique()
  const api = await adminApi(baseURL!)
  const createModule = async (name: string) => {
    const created = await json<{ id: number }>(
      await api.post(`/api/sectors/${sector.id}/modules`, { data: { name } }),
    )
    return { ...created, name }
  }
  const contabilidade = await createModule(`Módulo ${id} Contabilidade`)
  const folha = await createModule(`Módulo ${id} Folha de pagamento`)
  const tributos = await createModule(`Módulo ${id} Tributos`)
  for (const inactive of [folha, tributos]) {
    const updated = await api.put(`/api/sectors/${sector.id}/modules/${inactive.id}`, {
      data: { name: inactive.name, active: false },
    })
    expect(updated.ok()).toBeTruthy()
  }
  for (const [path, data] of [
    ['legacy-system', { legacySystem: `SISTEMA ${id}` }],
    ['legacy-sector', { legacySector: 'SOCIAL' }],
  ] as const) {
    const saved = await api.put(`/api/sectors/${sector.id}/modules/${contabilidade.id}/${path}`, {
      data,
    })
    expect(saved.ok()).toBeTruthy()
  }
  await api.dispose()

  await signIn(page, admin.email, admin.password)
  const moduleRequests: string[] = []
  page.on('request', (request) => {
    if (
      request.method() === 'GET' &&
      /\/api\/sectors\/\d+\/modules$/.test(new URL(request.url()).pathname)
    ) {
      moduleRequests.push(request.url())
    }
  })
  await page.goto('/modulos')
  await chooseOption(page, 'Setor', sector.name)
  const rows = page.getByRole('row').filter({ hasText: `Módulo ${id}` })
  const column = (name: string) =>
    page.getByRole('table').getByRole('button', { name, exact: true })
  const apply = () => page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  const sortBy = async (name: string, direction: 'Crescente' | 'Decrescente') => {
    await page.getByRole('table').getByRole('button', { name, exact: true }).click()
    await page.getByRole('radio', { name: direction, exact: true }).click()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('radio', { name: direction, exact: true })).toHaveCount(0)
  }

  await expect(rows).toHaveCount(3)
  await expect(rows.first()).toContainText(contabilidade.name)
  await expect(page.getByRole('button', { name: 'Limpar filtros' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Remover filtro/ })).toHaveCount(0)
  await expect(page.getByRole('combobox', { name: 'Por página' })).toHaveCount(0)
  await expect(page.getByRole('table').getByRole('button', { name: 'Ações' })).toHaveCount(0)
  const initialRequests = moduleRequests.length

  await openColumnFilter(page, 'Módulo')
  await page.getByLabel('Contém', { exact: true }).fill('MODULO')
  await apply()
  await expect(page).toHaveURL(/nome=MODULO/)
  await expect(rows).toHaveCount(3)
  await expect(column('Módulo')).toHaveAttribute('data-filtered', 'true')
  await expect(column('Módulo')).toHaveClass(/bg-accent-soft/)
  await expect(page.getByText('Módulo: MODULO')).toBeVisible()
  await page.getByRole('button', { name: 'Remover filtro Módulo' }).click()
  await expect(page).not.toHaveURL(/nome=/)
  await expect(rows).toHaveCount(3)

  await openColumnFilter(page, 'Módulo')
  await page.getByLabel('Contém', { exact: true }).fill('contab')
  await apply()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(contabilidade.name)
  await expect(page.getByText('Módulo: contab')).toBeVisible()

  await openColumnFilter(page, 'Situação')
  await expect(page.getByRole('checkbox', { name: 'Ativo', exact: true })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'Inativo', exact: true })).toBeVisible()
  await page.getByRole('checkbox', { name: 'Inativo', exact: true }).click()
  await apply()
  await expect(page).toHaveURL(/situacao=inactive/)
  await expect(page).toHaveURL(/nome=contab/)
  await expect(rows).toHaveCount(0)
  await expect(page.getByText('Nenhum módulo encontrado.')).toBeVisible()
  await expect(column('Módulo')).toBeVisible()
  await expect(page.getByText('Situação: Inativo')).toBeVisible()
  await expect(page.getByText('Módulo: contab')).toBeVisible()
  await page.getByRole('button', { name: 'Remover filtro Situação' }).click()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(contabilidade.name)

  await openColumnFilter(page, 'Situação')
  await page.getByRole('checkbox', { name: 'Ativo', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Inativo', exact: true }).click()
  await apply()
  await expect(page).toHaveURL(/situacao=active%2Cinactive/)
  await expect(page.getByText('Situação: Ativo, Inativo')).toBeVisible()
  await page.getByRole('button', { name: 'Remover filtro Módulo' }).click()
  await expect(rows).toHaveCount(3)

  await openColumnFilter(page, 'Situação')
  await page.getByRole('button', { name: 'Limpar', exact: true }).click()
  await expect(page).not.toHaveURL(/situacao=/)
  await expect(rows).toHaveCount(3)

  await openColumnFilter(page, 'Módulo')
  await page.getByLabel('Contém', { exact: true }).fill('folha')
  await apply()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(folha.name)
  await page.getByRole('button', { name: 'Limpar filtros' }).click()
  await expect(page).not.toHaveURL(/nome=|situacao=|busca=/)
  await expect(rows).toHaveCount(3)
  await expect(page.getByRole('button', { name: /^Remover filtro/ })).toHaveCount(0)
  await expect(column('Módulo')).toHaveAttribute('data-filtered', 'false')

  const search = page.getByRole('searchbox', { name: 'Buscar módulos no legado' })
  await search.fill(contabilidade.name)
  await expect(rows).toHaveCount(0)
  await expect(page.getByText('Nenhum módulo encontrado.')).toBeVisible()
  await search.fill('sistema')
  await expect(page).toHaveURL(/busca=sistema/)
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(contabilidade.name)
  await search.fill('')
  await expect(page).not.toHaveURL(/busca=/)
  await expect(rows).toHaveCount(3)

  await expect(page.getByRole('columnheader', { name: 'Módulo' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
  await sortBy('Módulo', 'Decrescente')
  await expect(page).toHaveURL(/direcao=desc/)
  await expect(rows.first()).toContainText(tributos.name)
  await expect(page.getByRole('columnheader', { name: 'Módulo' })).toHaveAttribute(
    'aria-sort',
    'descending',
  )

  await sortBy('Situação', 'Crescente')
  await expect(page).toHaveURL(/ordem=situacao/)
  await expect(rows.first()).toContainText(contabilidade.name)
  await expect(rows.last()).toContainText(tributos.name)

  await sortBy('Situação', 'Decrescente')
  await expect(page).toHaveURL(/ordem=situacao/)
  await expect(page).toHaveURL(/direcao=desc/)
  await expect(rows.first()).toContainText(folha.name)
  await expect(rows.last()).toContainText(contabilidade.name)
  expect(moduleRequests.length).toBe(initialRequests)
})

test('no celular o botão Filtros abre os mesmos filtros e a ordenação em Módulos', async ({
  page,
  baseURL,
}) => {
  const { sector } = await seedSector(baseURL!)
  const { id } = unique()
  const api = await adminApi(baseURL!)
  const createModule = async (name: string, active = true) => {
    const created = await json<{ id: number }>(
      await api.post(`/api/sectors/${sector.id}/modules`, { data: { name } }),
    )
    if (!active) {
      const updated = await api.put(`/api/sectors/${sector.id}/modules/${created.id}`, {
        data: { name, active: false },
      })
      expect(updated.ok()).toBeTruthy()
    }
    return { ...created, name }
  }
  const alfa = await createModule(`Módulo móvel ${id} Alfa`)
  const beta = await createModule(`Módulo móvel ${id} Beta`, false)
  await api.dispose()

  await signIn(page, admin.email, admin.password)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/modulos')
  await chooseOption(page, 'Setor', sector.name)
  const rows = page.getByRole('row').filter({ hasText: `Módulo móvel ${id}` })
  await expect(rows).toHaveCount(2)
  await expect(page.getByRole('button', { name: /^Filtros/ })).toHaveAccessibleName('Filtros')

  await page.getByRole('button', { name: /^Filtros/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Filtros' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText('Nenhum filtro ativo')).toBeVisible()
  await dialog.getByRole('combobox', { name: 'Ordenar por' }).click()
  await page.getByRole('option', { name: 'Situação', exact: true }).click()
  await dialog.getByRole('button', { name: 'Ordem crescente' }).click()
  await dialog.getByRole('button', { name: 'Aplicar' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page).toHaveURL(/ordem=situacao/)
  await expect(page).toHaveURL(/direcao=desc/)
  await expect(rows.first()).toContainText(beta.name)

  await page.getByRole('button', { name: /^Filtros/ }).click()
  const panel = page.getByRole('dialog', { name: 'Filtros' })
  await panel.getByRole('button', { name: 'Módulo', exact: true }).click()
  await panel.getByLabel('Contém', { exact: true }).fill('alfa')
  await panel.getByRole('button', { name: 'Aplicar' }).click()
  await expect(panel).toHaveCount(0)
  await expect(page).toHaveURL(/nome=alfa/)
  await expect(page).toHaveURL(/ordem=situacao/)
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(alfa.name)
  await expect(page.getByRole('button', { name: /^Filtros/ })).toHaveAccessibleName(
    'Filtros, 1 ativo',
  )
  await expect(page.getByText('Módulo: alfa')).toBeVisible()

  await page.getByRole('button', { name: /^Filtros/ }).click()
  const reopened = page.getByRole('dialog', { name: 'Filtros' })
  await expect(reopened.getByText('1 ativo')).toBeVisible()
  await reopened.getByRole('button', { name: 'Limpar filtros' }).click()
  await reopened.getByRole('button', { name: 'Aplicar' }).click()
  await expect(reopened).toHaveCount(0)
  await expect(page).not.toHaveURL(/nome=/)
  await expect(page).toHaveURL(/ordem=situacao/)
  await expect(rows).toHaveCount(2)
  await expect(page.getByRole('button', { name: /^Filtros/ })).toHaveAccessibleName('Filtros')
})

test('setor sem módulos mostra Nenhum módulo cadastrado mesmo com filtro no endereço', async ({
  page,
  baseURL,
}) => {
  const { sector } = await seedSector(baseURL!)
  await signIn(page, admin.email, admin.password)
  await page.goto('/modulos?nome=inexistente')
  await chooseOption(page, 'Setor', sector.name)
  await expect(page.getByText('Nenhum módulo cadastrado.')).toBeVisible()
  await expect(page.getByText('Nenhum módulo encontrado.')).toHaveCount(0)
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

test('Assuntos paginam de 10 em 10, com busca, ordem, filtros e tamanho no endereço', async ({
  page,
  baseURL,
}) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  const { id } = unique()
  const api = await adminApi(baseURL!)
  const module = await json<{ id: number }>(
    await api.post(`/api/sectors/${sector.id}/modules`, { data: { name: `Folha ${id}` } }),
  )
  const names = Array.from(
    { length: 23 },
    (_, i) => `Lista ${id} ${String(i + 1).padStart(2, '0')}`,
  )
  for (const name of names) {
    expect(
      (
        await api.post(`/api/sectors/${sector.id}/subjects`, {
          data: { name, moduleId: module.id },
        })
      ).ok(),
    ).toBeTruthy()
  }
  await api.dispose()

  await signIn(page, supervisor, userPassword)
  await page.goto('/assuntos')
  const search = page.getByRole('searchbox', { name: 'Buscar assuntos' })
  const rows = page.locator('[data-subject]').filter({ hasText: `Lista ${id}` })
  const pagination = page.getByRole('navigation', { name: 'Paginação' })
  const sizeSelect = () => page.getByRole('combobox', { name: 'Por página' })
  const chooseSize = async (size: number) => {
    await sizeSelect().click()
    await page.getByRole('option', { name: String(size), exact: true }).click()
  }
  await expect(search).toHaveAttribute('placeholder', 'Assunto ou solução')

  await search.fill(`LISTA ${id}`)
  await expect(page).toHaveURL(/busca=/)
  await expect(rows).toHaveCount(10)
  await expect(sizeSelect()).toContainText('10')
  await expect(page.getByText('Página 1 de 3 · 23 assuntos')).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Assunto' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
  await expect(pagination.getByRole('button', { name: 'Anterior' })).toBeDisabled()

  await pagination.getByRole('button', { name: 'Próxima' }).click()
  await expect(page).toHaveURL(/pagina=2/)
  await expect(rows).toHaveCount(10)
  await pagination.getByRole('button', { name: 'Próxima' }).click()
  await expect(page).toHaveURL(/pagina=3/)
  await expect(rows).toHaveCount(3)
  await expect(pagination.getByRole('button', { name: 'Próxima' })).toBeDisabled()

  await chooseSize(20)
  await expect(page).toHaveURL(/tamanho=20/)
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(rows).toHaveCount(20)
  await expect(page.getByText('Página 1 de 2 · 23 assuntos')).toBeVisible()
  await pagination.getByRole('button', { name: 'Próxima' }).click()
  await expect(page).toHaveURL(/pagina=2/)
  await expect(rows).toHaveCount(3)
  await page.reload()
  await expect(page).toHaveURL(/tamanho=20/)
  await expect(page).toHaveURL(/pagina=2/)
  await expect(rows).toHaveCount(3)
  await chooseSize(50)
  await expect(page).toHaveURL(/tamanho=50/)
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(rows).toHaveCount(23)
  await expect(page.getByText('Página 1 de 1 · 23 assuntos')).toBeVisible()
  await chooseSize(100)
  await expect(page).toHaveURL(/tamanho=100/)
  await expect(rows).toHaveCount(23)
  await chooseSize(10)
  await expect(page).not.toHaveURL(/tamanho=/)
  await expect(rows).toHaveCount(10)

  await page.getByRole('table').getByRole('button', { name: 'Módulo', exact: true }).click()
  await page.getByRole('radio', { name: 'Decrescente', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/ordem=modulo/)
  await expect(page).toHaveURL(/direcao=desc/)
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(search).toHaveValue(`LISTA ${id}`)
  await expect(page.getByRole('columnheader', { name: 'Módulo' })).toHaveAttribute(
    'aria-sort',
    'descending',
  )

  await page.goto(
    `/assuntos?busca=${encodeURIComponent(`lista ${id}`)}&assunto=${encodeURIComponent(`Lista ${id} 1`)}&modulo=${module.id}&ordem=assunto&direcao=desc&tamanho=20&pagina=1`,
  )
  await expect(rows).toHaveCount(10)
  await expect(page.getByText(`Assunto: Lista ${id} 1`)).toBeVisible()
  await expect(page.getByText(`Módulo: Folha ${id}`)).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Assunto' })).toHaveAttribute(
    'aria-sort',
    'descending',
  )
  await expect(sizeSelect()).toContainText('20')
  await page.reload()
  await expect(rows).toHaveCount(10)
  await expect(page.getByText(`Assunto: Lista ${id} 1`)).toBeVisible()
})

test('trocar de setor em Assuntos volta à página 1 e limpa busca e filtros', async ({
  page,
  baseURL,
}) => {
  const first = await seedSector(baseURL!)
  const second = await seedSector(baseURL!)
  const { id } = unique()
  const api = await adminApi(baseURL!)
  const firstModule = await json<{ id: number }>(
    await api.post(`/api/sectors/${first.sector.id}/modules`, { data: { name: `Folha ${id}` } }),
  )
  for (let n = 1; n <= 12; n++) {
    expect(
      (
        await api.post(`/api/sectors/${first.sector.id}/subjects`, {
          data: { name: `A ${id} ${String(n).padStart(2, '0')}`, moduleId: firstModule.id },
        })
      ).ok(),
    ).toBeTruthy()
  }
  const secondModule = await json<{ id: number }>(
    await api.post(`/api/sectors/${second.sector.id}/modules`, { data: { name: `Folha ${id}` } }),
  )
  expect(
    (
      await api.post(`/api/sectors/${second.sector.id}/subjects`, {
        data: { name: `B ${id}`, moduleId: secondModule.id },
      })
    ).ok(),
  ).toBeTruthy()
  await api.dispose()

  await signIn(page, admin.email, admin.password)
  await page.goto('/assuntos')
  const sectorSelect = page.getByRole('combobox', { name: 'Setor' })
  await sectorSelect.click()
  await page.getByRole('option', { name: first.sector.name }).click()
  await page.getByRole('searchbox', { name: 'Buscar assuntos' }).fill(`A ${id}`)
  await expect(page.locator('[data-subject]')).toHaveCount(10)
  await page.getByRole('button', { name: 'Próxima' }).click()
  await expect(page).toHaveURL(/pagina=2/)
  await expect(page.locator('[data-subject]')).toHaveCount(2)

  await page.goto(`/assuntos?pagina=2&busca=${encodeURIComponent(`A ${id}`)}`)
  await page.getByRole('table').getByRole('button', { name: 'Módulo', exact: true }).click()
  await page.getByRole('checkbox', { name: `Folha ${id}`, exact: true }).click()
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect(page).toHaveURL(/modulo=/)
  await expect(page).not.toHaveURL(/pagina=/)
  await page.getByRole('button', { name: 'Próxima' }).click()
  await expect(page).toHaveURL(/pagina=2/)
  await expect(page).toHaveURL(/modulo=/)
  await expect(page).toHaveURL(/busca=/)

  await sectorSelect.click()
  await page.getByRole('option', { name: second.sector.name }).click()
  await expect(page).not.toHaveURL(/pagina=|busca=|modulo=|assunto=/)
  await expect(page.locator('[data-subject]')).toHaveCount(1)
  await expect(page.locator('[data-subject]')).toContainText(`B ${id}`)
})

test('mudar filtro em Assuntos na página 2 desabilita a paginação com dados anteriores', async ({
  page,
  baseURL,
}) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  const { id } = unique()
  const api = await adminApi(baseURL!)
  const module = await json<{ id: number }>(
    await api.post(`/api/sectors/${sector.id}/modules`, { data: { name: `Folha ${id}` } }),
  )
  const names = Array.from(
    { length: 23 },
    (_, i) => `Lista ${id} ${String(i + 1).padStart(2, '0')}`,
  )
  for (const name of names) {
    expect(
      (
        await api.post(`/api/sectors/${sector.id}/subjects`, {
          data: { name, moduleId: module.id },
        })
      ).ok(),
    ).toBeTruthy()
  }
  await api.dispose()

  await signIn(page, supervisor, userPassword)
  await page.goto(`/assuntos?busca=${encodeURIComponent(`Lista ${id}`)}&pagina=2`)
  const rows = page.locator('[data-subject]').filter({ hasText: `Lista ${id}` })
  const pagination = page.getByRole('navigation', { name: 'Paginação' })
  await expect(page.getByText('Página 2 de 3 · 23 assuntos')).toBeVisible()
  await expect(rows).toHaveCount(10)

  let markHeld = () => {}
  const held = new Promise<void>((resolve) => {
    markHeld = resolve
  })
  let releaseHold = () => {}
  const hold = new Promise<void>((resolve) => {
    releaseHold = resolve
  })
  await page.route('**/api/sectors/*/subjects?**', async (route) => {
    const url = new URL(route.request().url())
    if (
      /^\/api\/sectors\/\d+\/subjects$/.test(url.pathname) &&
      url.searchParams.get('name') === id &&
      url.searchParams.get('page') === '1'
    ) {
      markHeld()
      await hold
    }
    await route.continue()
  })

  await openColumnFilter(page, 'Assunto')
  await page.getByLabel('Contém', { exact: true }).fill(id)
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await held
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(page).toHaveURL(new RegExp(`assunto=${id}`))
  await expect(page.getByText('Página 2 de 3 · 23 assuntos')).toBeVisible()
  await expect(rows).toHaveCount(10)
  for (const name of ['Anterior', 'Próxima', 'Página 1', 'Página 2', 'Página 3']) {
    await expect(pagination.getByRole('button', { name, exact: true })).toBeDisabled()
  }
  await expect(page.getByRole('combobox', { name: 'Por página' })).toBeDisabled()

  releaseHold()
  await expect(page.getByText('Página 1 de 3 · 23 assuntos')).toBeVisible()
  const next = pagination.getByRole('button', { name: 'Próxima', exact: true })
  await expect(next).toBeEnabled()
  await next.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/pagina=2/)
  await expect(page.getByText('Página 2 de 3 · 23 assuntos')).toBeVisible()
  await expect(next).toBeFocused()
})

test('Assuntos filtram por assunto e módulo, somam com a busca e limpam os filtros', async ({
  page,
  baseURL,
}) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  const { id } = unique()
  const api = await adminApi(baseURL!)
  const createModule = async (name: string) =>
    json<{ id: number }>(await api.post(`/api/sectors/${sector.id}/modules`, { data: { name } }))
  const folha = await createModule(`Folha ${id}`)
  const patrimonio = await createModule(`Patrimônio ${id}`)
  const antiga = await createModule(`Antiga ${id}`)
  expect(
    (
      await api.put(`/api/sectors/${sector.id}/modules/${antiga.id}`, {
        data: { name: `Antiga ${id}`, active: false },
      })
    ).ok(),
  ).toBeTruthy()
  for (const [name, moduleId] of [
    [`Contracheque ${id}`, folha.id],
    [`Férias ${id}`, patrimonio.id],
    [`Admissão ${id}`, folha.id],
  ] as const) {
    expect(
      (
        await api.post(`/api/sectors/${sector.id}/subjects`, {
          data: { name, moduleId },
        })
      ).ok(),
    ).toBeTruthy()
  }
  await api.dispose()
  await addSolutions(baseURL!, sector.id, `Contracheque ${id}`, [
    'Enviar segunda via.',
    'Consultar o portal.',
  ])
  await addSolutions(baseURL!, sector.id, `Férias ${id}`, [
    'Agendar pelo portal.',
    'Período confirmado.',
  ])
  await addSolutions(baseURL!, sector.id, `Admissão ${id}`, ['Documentos conferidos.'])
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
    `INSERT INTO subjects (sector_id, name) VALUES (${sector.id}, 'Legado ${id}')`,
  ])

  await signIn(page, supervisor, userPassword)
  await page.goto('/assuntos')
  const subjects = page.locator('[data-subject]')
  const column = (name: string) =>
    page.getByRole('table').getByRole('button', { name, exact: true })
  const apply = () => page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  const search = page.getByRole('searchbox', { name: 'Buscar assuntos' })
  await expect(subjects).toHaveCount(4)

  await openColumnFilter(page, 'Assunto')
  await page.getByLabel('Contém', { exact: true }).fill(`CONTRACHEQUE ${id}`)
  await apply()
  await expect(page).toHaveURL(/assunto=/)
  await expect(subjects).toHaveCount(1)
  await expect(subjects.first()).toContainText(`Contracheque ${id}`)
  await expect(subjects.first()).toContainText('2 soluções')
  await expect(page.locator(`[data-solution-of="Contracheque ${id}"]`)).toHaveCount(2)
  await expect(column('Assunto')).toHaveAttribute('data-filtered', 'true')
  await expect(column('Assunto')).toHaveClass(/bg-accent-soft/)
  await expect(page.getByText(`Assunto: CONTRACHEQUE ${id}`)).toBeVisible()
  await page.getByRole('button', { name: 'Remover filtro Assunto' }).click()
  await expect(page).not.toHaveURL(/assunto=/)
  await expect(subjects).toHaveCount(4)

  await openColumnFilter(page, 'Assunto')
  await page.getByLabel('Contém', { exact: true }).fill('ferias')
  await apply()
  await expect(subjects).toHaveCount(1)
  await expect(subjects.first()).toContainText(`Férias ${id}`)
  await expect(page.locator(`[data-solution-of="Férias ${id}"]`)).toHaveCount(2)
  await page.getByRole('button', { name: 'Remover filtro Assunto' }).click()
  await expect(subjects).toHaveCount(4)

  await openColumnFilter(page, 'Módulo')
  await expect(page.getByRole('checkbox', { name: `Folha ${id}`, exact: true })).toBeVisible()
  await expect(page.getByRole('checkbox', { name: `Patrimônio ${id}`, exact: true })).toBeVisible()
  await expect(
    page.getByRole('checkbox', { name: `Antiga ${id} (desativado)`, exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('checkbox', { name: 'Sem módulo', exact: true })).toBeVisible()
  const moduleSearch = page.getByRole('searchbox', { name: 'Buscar valor de Módulo' })
  await moduleSearch.fill('patri')
  await expect(page.getByRole('checkbox', { name: `Folha ${id}`, exact: true })).toHaveCount(0)
  await expect(page.getByRole('checkbox', { name: `Patrimônio ${id}`, exact: true })).toBeVisible()
  await moduleSearch.fill('')
  await page.getByRole('checkbox', { name: `Folha ${id}`, exact: true }).click()
  await page.getByRole('checkbox', { name: `Patrimônio ${id}`, exact: true }).click()
  await apply()
  await expect(page).toHaveURL(new RegExp(`modulo=${folha.id}%2C${patrimonio.id}`))
  await expect(subjects).toHaveCount(3)
  await expect(page.getByText(`Módulo: Folha ${id}, Patrimônio ${id}`)).toBeVisible()

  await openColumnFilter(page, 'Assunto')
  await page.getByLabel('Contém', { exact: true }).fill('ferias')
  await apply()
  await expect(page).toHaveURL(/assunto=/)
  await expect(subjects).toHaveCount(1)
  await expect(subjects.first()).toContainText(`Férias ${id}`)
  await page.getByRole('button', { name: 'Remover filtro Assunto' }).click()
  await expect(subjects).toHaveCount(3)
  await page.getByRole('button', { name: 'Remover filtro Módulo' }).click()
  await expect(page).not.toHaveURL(/modulo=/)
  await expect(subjects).toHaveCount(4)

  await openColumnFilter(page, 'Módulo')
  await page.getByRole('checkbox', { name: 'Sem módulo', exact: true }).click()
  await apply()
  await expect(page).toHaveURL(/modulo=none/)
  await expect(subjects).toHaveCount(1)
  await expect(subjects.first()).toContainText(`Legado ${id}`)
  await expect(page.getByText('Módulo: Sem módulo')).toBeVisible()
  await page.getByRole('button', { name: 'Remover filtro Módulo' }).click()
  await expect(subjects).toHaveCount(4)

  await search.fill('portal')
  await expect(page).toHaveURL(/busca=portal/)
  await expect(subjects).toHaveCount(2)
  await expect(page.locator(`[data-solution-of="Contracheque ${id}"]`)).toHaveCount(1)
  await expect(page.locator(`[data-solution-of="Contracheque ${id}"]`)).toContainText(
    'Consultar o portal.',
  )
  await expect(page.locator(`[data-solution-of="Férias ${id}"]`)).toHaveCount(1)
  await expect(page.locator(`[data-solution-of="Férias ${id}"]`)).toContainText(
    'Agendar pelo portal.',
  )
  await expect(
    page.locator('[data-subject]').filter({ hasText: `Contracheque ${id}` }),
  ).toContainText('2 soluções')
  await search.fill('')

  await openColumnFilter(page, 'Assunto')
  await page.getByLabel('Contém', { exact: true }).fill('inexistente')
  await apply()
  await expect(subjects).toHaveCount(0)
  await expect(page.getByText('Nenhum assunto encontrado.')).toBeVisible()
  await expect(column('Assunto')).toBeVisible()
  await expect(column('Módulo')).toBeVisible()
  await openColumnFilter(page, 'Assunto')
  await page.getByRole('button', { name: 'Limpar', exact: true }).click()
  await expect(page).not.toHaveURL(/assunto=/)
  await expect(subjects).toHaveCount(4)

  await openColumnFilter(page, 'Assunto')
  await page.getByLabel('Contém', { exact: true }).fill('ferias')
  await apply()
  await openColumnFilter(page, 'Módulo')
  await page.getByRole('checkbox', { name: `Folha ${id}`, exact: true }).click()
  await apply()
  await expect(subjects).toHaveCount(0)
  await expect(page.getByText('Nenhum assunto encontrado.')).toBeVisible()
  await page.getByRole('button', { name: 'Limpar filtros' }).click()
  await expect(page).not.toHaveURL(/assunto=|modulo=|busca=/)
  await expect(subjects).toHaveCount(4)
  await expect(column('Assunto')).toHaveAttribute('data-filtered', 'false')
  await expect(column('Módulo')).toHaveAttribute('data-filtered', 'false')
})

test('no celular o botão Filtros abre os mesmos filtros e a ordenação em Assuntos', async ({
  page,
  baseURL,
}) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  const { id } = unique()
  const api = await adminApi(baseURL!)
  const alfa = await json<{ id: number }>(
    await api.post(`/api/sectors/${sector.id}/modules`, { data: { name: `Alfa ${id}` } }),
  )
  const beta = await json<{ id: number }>(
    await api.post(`/api/sectors/${sector.id}/modules`, { data: { name: `Beta ${id}` } }),
  )
  for (const [name, moduleId] of [
    [`Móvel ${id} A`, alfa.id],
    [`Móvel ${id} B`, beta.id],
  ] as const) {
    expect(
      (
        await api.post(`/api/sectors/${sector.id}/subjects`, {
          data: { name, moduleId },
        })
      ).ok(),
    ).toBeTruthy()
  }
  await api.dispose()

  await signIn(page, supervisor, userPassword)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/assuntos?busca=${encodeURIComponent(`Móvel ${id}`)}`)
  const rows = page.locator('[data-subject]')
  await expect(rows).toHaveCount(2)
  await expect(page.getByRole('button', { name: /^Filtros/ })).toHaveAccessibleName('Filtros')

  await page.getByRole('button', { name: /^Filtros/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Filtros' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText('Nenhum filtro ativo')).toBeVisible()
  await dialog.getByRole('combobox', { name: 'Ordenar por' }).click()
  await page.getByRole('option', { name: 'Módulo' }).click()
  await dialog.getByRole('button', { name: 'Ordem crescente' }).click()
  await dialog.getByRole('button', { name: 'Aplicar' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page).toHaveURL(/ordem=modulo/)
  await expect(page).toHaveURL(/direcao=desc/)
  await expect(rows.first()).toContainText(`Móvel ${id} B`)

  await page.getByRole('button', { name: /^Filtros/ }).click()
  const panel = page.getByRole('dialog', { name: 'Filtros' })
  await panel.getByRole('button', { name: 'Módulo', exact: true }).click()
  await panel.getByRole('checkbox', { name: `Beta ${id}`, exact: true }).click()
  await panel.getByRole('button', { name: 'Aplicar' }).click()
  await expect(panel).toHaveCount(0)
  await expect(page).toHaveURL(new RegExp(`modulo=${beta.id}`))
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Móvel ${id} B`)
  await expect(page.getByRole('button', { name: /^Filtros/ })).toHaveAccessibleName(
    'Filtros, 1 ativo',
  )
  await expect(page.getByText(`Módulo: Beta ${id}`)).toBeVisible()

  await page.getByRole('button', { name: /^Filtros/ }).click()
  const reopened = page.getByRole('dialog', { name: 'Filtros' })
  await expect(reopened.getByText('1 ativo')).toBeVisible()
  await reopened.getByRole('button', { name: 'Limpar filtros' }).click()
  await reopened.getByRole('button', { name: 'Aplicar' }).click()
  await expect(reopened).toHaveCount(0)
  await expect(page).not.toHaveURL(/modulo=/)
  await expect(rows).toHaveCount(2)
  await expect(page.getByRole('button', { name: /^Filtros/ })).toHaveAccessibleName('Filtros')
})

test('etiquetas de Módulo em Assuntos e de Setor em Usuários mostram esqueleto enquanto carregam', async ({
  page,
  baseURL,
}) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  const { id } = unique()
  const api = await adminApi(baseURL!)
  const module = await json<{ id: number }>(
    await api.post(`/api/sectors/${sector.id}/modules`, { data: { name: `Folha ${id}` } }),
  )
  expect(
    (
      await api.post(`/api/sectors/${sector.id}/subjects`, {
        data: { name: `Assunto ${id}`, moduleId: module.id },
      })
    ).ok(),
  ).toBeTruthy()
  await api.dispose()

  await signIn(page, supervisor, userPassword)
  let releaseModules = () => {}
  const modulesGate = new Promise<void>((resolve) => {
    releaseModules = resolve
  })
  let requestedModules = () => {}
  const modulesRequested = new Promise<void>((resolve) => {
    requestedModules = resolve
  })
  await page.route(`**/api/sectors/${sector.id}/modules`, async (route) => {
    requestedModules()
    await modulesGate
    await route.continue()
  })
  await page.goto(`/assuntos?busca=${id}&modulo=${module.id}`)
  await modulesRequested
  const moduleTag = page.locator('[data-filter-tag="modulo"]')
  await expect(moduleTag).toBeVisible()
  await expect(moduleTag).toContainText('Módulo:')
  await expect(moduleTag.locator('[data-slot="skeleton"]')).toHaveCount(1)
  await expect(moduleTag).not.toContainText(`#${module.id}`)
  expect((await moduleTag.textContent())?.trim()).toBe('Módulo:')
  releaseModules()
  await expect(moduleTag).toContainText(`Módulo: Folha ${id}`)
  await expect(moduleTag.locator('[data-slot="skeleton"]')).toHaveCount(0)
  await page.unroute(`**/api/sectors/${sector.id}/modules`)

  await clearSession(page)
  await signIn(page, admin.email, admin.password)
  let releaseSectors = () => {}
  const sectorsGate = new Promise<void>((resolve) => {
    releaseSectors = resolve
  })
  let requestedSectors = () => {}
  const sectorsRequested = new Promise<void>((resolve) => {
    requestedSectors = resolve
  })
  await page.route('**/api/sectors', async (route) => {
    requestedSectors()
    await sectorsGate
    await route.continue()
  })
  await page.goto(`/admin/usuarios?setor=${sector.id}`)
  await sectorsRequested
  const sectorTag = page.locator('[data-filter-tag="setor"]')
  await expect(sectorTag).toBeVisible()
  await expect(sectorTag).toContainText('Setor:')
  await expect(sectorTag.locator('[data-slot="skeleton"]')).toHaveCount(1)
  await expect(sectorTag).not.toContainText(`#${sector.id}`)
  expect((await sectorTag.textContent())?.trim()).toBe('Setor:')
  releaseSectors()
  await expect(sectorTag).toContainText(`Setor: ${sector.name}`)
  await expect(sectorTag.locator('[data-slot="skeleton"]')).toHaveCount(0)
})

test('a Topbar de Módulos e Assuntos não mostra breadcrumb e centraliza a ação do cabeçalho', async ({
  page,
  baseURL,
}) => {
  const { supervisor } = await seedSector(baseURL!)
  await signIn(page, supervisor, userPassword)
  for (const [name, action] of [
    ['Módulos', 'Novo módulo'],
    ['Assuntos', 'Novo assunto'],
  ] as const) {
    await page.getByRole('link', { name }).click()
    const heading = page.getByRole('heading', { name, exact: true })
    await expect(heading).toBeVisible()
    expect(await page.getByText('Cadastro ·', { exact: false }).count()).toBe(0)
    const metrics = await topbarMetrics(heading)
    expect(metrics.titleTop).toBeCloseTo(30, 0)
    expect(metrics.contentGap).toBeCloseTo(16, 0)
    const button = page.getByRole('button', { name: action, exact: true })
    await expect(button).toBeVisible()
    const box = (await button.boundingBox())!
    expect(Math.abs(box.y + box.height / 2 - metrics.titleCenter)).toBeLessThanOrEqual(1)
    expect(
      Math.abs(metrics.headerHeight - (metrics.titleTop + metrics.titleHeight + 16)),
    ).toBeLessThanOrEqual(1)
  }
})
