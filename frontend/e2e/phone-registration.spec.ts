import { expect, type Locator, type Page } from '@playwright/test'
import { format } from 'date-fns'
import {
  admin,
  adminApi,
  json,
  modulesField,
  modulesTrigger,
  municipalityId,
  ok,
  recordToasts,
  seedSector,
  signIn,
  unique,
  userPassword,
  test,
  toggleModules,
} from './fixtures'

type Organization = { id: number; name: string; municipality: { name: string } }

async function seedPhoneSector(baseURL: string) {
  const seed = await seedSector(baseURL)
  const api = await adminApi(baseURL)
  const module = await json<{ id: number }>(
    await api.post(`/api/sectors/${seed.sector.id}/modules`, { data: { name: 'Tributos' } }),
  )
  const subject = await json<{ id: number }>(
    await api.post(`/api/sectors/${seed.sector.id}/subjects`, {
      data: { name: 'Certidão negativa', moduleId: module.id },
    }),
  )
  const solution = 'Certidão emitida depois do ajuste do convênio do órgão.'
  ok(
    await api.post(`/api/sectors/${seed.sector.id}/subjects/${subject.id}/solutions`, {
      data: { body: solution },
    }),
  )
  const { id, phone } = unique()
  const contactName = `Maria ${id}`
  const organization = await json<Organization>(
    await api.post('/api/organizations', {
      data: { name: `Prefeitura ${id}`, municipalityId: await municipalityId(api) },
    }),
  )
  const contact = await json<{ id: number }>(
    await api.post('/api/contacts', {
      data: {
        name: contactName,
        phone,
        organizationId: organization.id,
        sectorIds: [seed.sector.id],
        moduleIds: [module.id],
      },
    }),
  )
  await api.dispose()
  return { ...seed, module, solution, organization, contact, contactName }
}

async function openWindow(page: Page) {
  await page.getByRole('button', { name: 'Registrar atendimento' }).click()
  const dialog = page.getByRole('dialog', { name: 'Registrar atendimento avulso' })
  await expect(dialog).toBeVisible()
  return dialog
}

async function chooseContact(dialog: Locator, name: string) {
  await dialog.getByLabel('Buscar contato').fill(name)
  await dialog.getByRole('row', { name: new RegExp(name) }).click()
  await expect(modulesField(dialog)).toContainText('Tributos')
}

async function fillService(page: Page, dialog: Locator, solution: string) {
  await dialog.getByLabel('Assunto').fill('Certidão negativa')
  await dialog.getByLabel('Soluções sugeridas').click()
  await page.getByRole('option', { name: solution }).click()
}

async function phoneRecords(baseURL: string, contactId: number) {
  const api = await adminApi(baseURL)
  const page = await json<{ items: { channel: string; protocol: string }[] }>(
    await api.get(`/api/contacts/${contactId}/tickets`),
  )
  await api.dispose()
  return page.items.filter((item) => item.channel === 'phone')
}

test('o atendente registra um atendimento avulso e vê o protocolo e a marca na lista', async ({
  page,
  baseURL,
}) => {
  const seed = await seedPhoneSector(baseURL!)
  const toasts = await recordToasts(page)
  await signIn(page, seed.agent, userPassword)
  await page.goto('/atendimentos')
  await expect(page.getByRole('heading', { name: 'Atendimentos' })).toBeVisible()

  const dialog = await openWindow(page)
  await expect(dialog).toContainText(seed.sector.name)
  await expect(dialog).toContainText('só o administrador troca.')
  await expect(dialog).not.toContainText(
    'Alterações de horário ficam registradas no histórico de auditoria.',
  )
  const box = await dialog.boundingBox()
  expect(Math.round(box!.width)).toBe(720)
  await expect(dialog.getByRole('combobox', { name: 'Setor' })).toHaveCount(0)
  await chooseContact(dialog, seed.contactName)
  await expect(dialog.getByLabel('Órgão')).toHaveValue(
    `${seed.organization.name} — ${seed.organization.municipality.name}`,
  )
  await fillService(page, dialog, seed.solution)
  await expect(dialog.getByLabel('Resolução')).toHaveValue(seed.solution)
  await dialog.getByRole('button', { name: 'Registrar atendimento' }).click()

  await expect(dialog).toBeHidden()
  const message = (await toasts()).find((text) => text.startsWith('Atendimento registrado'))
  expect(message).toBeDefined()
  const protocol = /protocolo (\S+)$/.exec(message!)![1]

  const row = page.getByRole('row', { name: new RegExp(seed.contactName) })
  await expect(row).toContainText(protocol)
  await expect(row).toContainText('Encerrado')
  await expect(row).toContainText('Avulso')
  await expect(row).toContainText('Certidão negativa')
  await expect(row).toContainText('Tributos')

  expect(await phoneRecords(baseURL!, seed.contact.id)).toHaveLength(1)
  await row.getByRole('link', { name: protocol }).click()
  await expect(page.getByRole('region', { name: 'Atendimento avulso' })).toContainText(
    'Atendimento avulso, sem conversa',
  )
})

test('o atendimento avulso troca os dados do contato e preserva a digitação na recarga', async ({
  page,
  baseURL,
}) => {
  const seed = await seedPhoneSector(baseURL!)
  const api = await adminApi(baseURL!)
  const otherOrganization = await json<Organization>(
    await api.post('/api/organizations', {
      data: { name: `Prefeitura ${unique().id}`, municipalityId: await municipalityId(api) },
    }),
  )
  const otherModule = await json<{ id: number }>(
    await api.post(`/api/sectors/${seed.sector.id}/modules`, { data: { name: 'Saúde' } }),
  )
  const { id, phone } = unique()
  const otherContactName = `Joana ${id}`
  ok(
    await api.post('/api/contacts', {
      data: {
        name: otherContactName,
        phone,
        organizationId: otherOrganization.id,
        sectorIds: [seed.sector.id],
        moduleIds: [otherModule.id],
      },
    }),
  )
  await api.dispose()

  await page.route('**/api/sectors/*/phone-tickets/form*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 600))
    await route.continue()
  })

  await signIn(page, seed.agent, userPassword)
  await page.goto('/atendimentos')
  await expect(page.getByRole('heading', { name: 'Atendimentos' })).toBeVisible()
  const dialog = await openWindow(page)

  await dialog.getByLabel('Buscar contato').fill(seed.contactName)
  await dialog.getByRole('row', { name: new RegExp(seed.contactName) }).click()
  await expect(dialog.getByLabel('Órgão')).toHaveValue(
    `${seed.organization.name} — ${seed.organization.municipality.name}`,
  )
  await expect(modulesField(dialog)).toContainText('Tributos')
  await expect(modulesField(dialog)).not.toContainText('Saúde')

  await dialog.getByLabel('Assunto').fill('Certidão negativa')
  await dialog.getByLabel('Resolução').fill('Emitida.')
  const refetch = page.waitForResponse((response) => response.url().includes('/phone-tickets/form'))
  await page.context().setOffline(true)
  await page.context().setOffline(false)
  await (await refetch).finished()

  await expect(dialog.getByLabel('Assunto')).toHaveValue('Certidão negativa')
  await expect(dialog.getByLabel('Resolução')).toHaveValue('Emitida.')
  await expect(dialog.getByLabel('Órgão')).toHaveValue(
    `${seed.organization.name} — ${seed.organization.municipality.name}`,
  )
  await expect(modulesField(dialog)).toContainText('Tributos')

  await dialog.getByRole('button', { name: 'Trocar' }).click()
  await dialog.getByLabel('Buscar contato').fill(otherContactName)
  await dialog.getByRole('row', { name: new RegExp(otherContactName) }).click()
  await expect(dialog.getByLabel('Órgão')).toHaveValue(
    `${otherOrganization.name} — ${otherOrganization.municipality.name}`,
  )
  await expect(modulesField(dialog)).toContainText('Saúde')
  await expect(modulesField(dialog)).not.toContainText('Tributos')
  await expect(dialog.getByLabel('Assunto')).toHaveValue('')
  await expect(dialog.getByLabel('Resolução')).toHaveValue('')
})

test('cadastrar o contato pela janela deixa o contato escolhido', async ({ page, baseURL }) => {
  const seed = await seedPhoneSector(baseURL!)
  await signIn(page, seed.agent, userPassword)
  await page.goto('/atendimentos')
  const dialog = await openWindow(page)

  const { id, phone } = unique()
  const newContact = `João ${id}`
  await dialog.getByRole('button', { name: 'Novo contato' }).click()
  const registration = page.getByRole('dialog', { name: 'Novo contato' })
  await registration.getByLabel('Nome').fill(newContact)
  await registration.getByLabel('Telefone').fill(phone)
  await registration.getByLabel('Órgão').fill(seed.organization.name)
  await page
    .getByRole('option', { name: new RegExp(seed.organization.name) })
    .first()
    .click()
  await registration.getByRole('button', { name: 'Cadastrar contato' }).click()
  await expect(page.getByText('Contato salvo')).toBeVisible()

  await expect(registration).toBeHidden()
  await expect(dialog).toContainText(newContact)
  await expect(dialog.getByLabel('Órgão')).toHaveValue(
    `${seed.organization.name} — ${seed.organization.municipality.name}`,
  )
})

test('trocar o contato e pedir Novo contato abre um cadastro vazio', async ({ page, baseURL }) => {
  const seed = await seedPhoneSector(baseURL!)
  await signIn(page, seed.agent, userPassword)
  await page.goto('/atendimentos')
  const dialog = await openWindow(page)
  await chooseContact(dialog, seed.contactName)

  await dialog.getByRole('button', { name: 'Trocar' }).click()
  await dialog.getByLabel('Buscar contato').fill(seed.contactName)
  await dialog.getByRole('button', { name: 'Novo contato' }).click()
  const registration = page.getByRole('dialog', { name: 'Novo contato' })
  await expect(registration.getByLabel('Nome')).toHaveValue('')
  await expect(registration.getByLabel('Telefone')).toHaveValue('')

  const { id, phone } = unique()
  const newContact = `João ${id}`
  await registration.getByLabel('Nome').fill(newContact)
  await registration.getByLabel('Telefone').fill(phone)
  await registration.getByLabel('Órgão').fill(seed.organization.name)
  await page
    .getByRole('option', { name: new RegExp(seed.organization.name) })
    .first()
    .click()
  await registration.getByRole('button', { name: 'Cadastrar contato' }).click()
  await expect(registration).toBeHidden()
  await expect(dialog.getByRole('button', { name: 'Trocar' })).toBeVisible()
  await expect(dialog).toContainText(newContact)
  await expect(dialog).not.toContainText(seed.contactName)
})

test('durante a troca, salvar pede o contato de quem ligou', async ({ page, baseURL }) => {
  const seed = await seedPhoneSector(baseURL!)
  await signIn(page, seed.agent, userPassword)
  await page.goto('/atendimentos')
  const dialog = await openWindow(page)
  await chooseContact(dialog, seed.contactName)
  await fillService(page, dialog, seed.solution)

  await dialog.getByRole('button', { name: 'Trocar' }).click()
  await dialog.getByRole('button', { name: 'Registrar atendimento' }).click()
  await expect(dialog).toContainText('Escolha o contato de quem ligou.')
  await expect(dialog).not.toContainText('Atendimento registrado')
  expect(await phoneRecords(baseURL!, seed.contact.id)).toHaveLength(0)

  await chooseContact(dialog, seed.contactName)
  await fillService(page, dialog, seed.solution)
  await dialog.getByRole('button', { name: 'Registrar atendimento' }).click()
  await expect(dialog).toBeHidden()
  expect(await phoneRecords(baseURL!, seed.contact.id)).toHaveLength(1)
})

test('cada campo obrigatório que falta é avisado sem perder o resto preenchido', async ({
  page,
  baseURL,
}) => {
  const seed = await seedPhoneSector(baseURL!)
  await signIn(page, seed.agent, userPassword)
  await page.goto('/atendimentos')
  const dialog = await openWindow(page)
  await chooseContact(dialog, seed.contactName)
  await fillService(page, dialog, seed.solution)
  const organization = `${seed.organization.name} — ${seed.organization.municipality.name}`

  await toggleModules(page, dialog, ['Tributos'])
  await dialog.getByRole('button', { name: 'Registrar atendimento' }).click()
  await expect(dialog).toContainText('Selecione ao menos um módulo.')
  await expect(dialog.getByLabel('Assunto')).toHaveValue('Certidão negativa')
  await expect(dialog.getByLabel('Resolução')).toHaveValue(seed.solution)
  await expect(dialog.getByLabel('Órgão')).toHaveValue(organization)
  await toggleModules(page, dialog, ['Tributos'])

  await dialog.getByLabel('Assunto').fill('')
  await dialog.getByRole('button', { name: 'Registrar atendimento' }).click()
  await expect(dialog).toContainText('Informe o assunto.')
  await expect(dialog.getByLabel('Resolução')).toHaveValue(seed.solution)
  await expect(modulesField(dialog)).toContainText('Tributos')
  await expect(dialog.getByLabel('Órgão')).toHaveValue(organization)
  await dialog.getByLabel('Assunto').fill('Certidão negativa')

  await dialog.getByLabel('Resolução').fill('')
  await dialog.getByRole('button', { name: 'Registrar atendimento' }).click()
  await expect(dialog).toContainText('Informe a resolução.')
  await expect(dialog.getByLabel('Assunto')).toHaveValue('Certidão negativa')
  await expect(modulesField(dialog)).toContainText('Tributos')
  await expect(dialog.getByLabel('Órgão')).toHaveValue(organization)

  await dialog.getByLabel('Resolução').fill(seed.solution)
  await dialog.getByRole('button', { name: 'Trocar' }).click()
  await dialog.getByRole('button', { name: 'Registrar atendimento' }).click()
  await expect(dialog).toContainText('Escolha o contato de quem ligou.')
  await expect(modulesField(dialog)).toContainText('Tributos')
  await expect(dialog.getByLabel('Assunto')).toHaveValue('Certidão negativa')
  await expect(dialog.getByLabel('Resolução')).toHaveValue(seed.solution)
  await expect(dialog.getByLabel('Órgão')).toHaveValue(organization)
})

test('sem contato, módulo, assunto ou resolução a janela avisa no campo sem perder o preenchido', async ({
  page,
  baseURL,
}) => {
  const seed = await seedPhoneSector(baseURL!)
  await signIn(page, seed.agent, userPassword)
  await page.goto('/atendimentos')
  const dialog = await openWindow(page)

  await dialog.getByRole('button', { name: 'Registrar atendimento' }).click()
  await expect(dialog).toContainText('Confira os campos marcados.')
  await expect(dialog).toContainText('Escolha o contato de quem ligou.')
  await expect(dialog).toContainText('Selecione ao menos um módulo.')
  await expect(dialog).toContainText('Informe o assunto.')
  await expect(dialog).toContainText('Informe a resolução.')

  await chooseContact(dialog, seed.contactName)
  await expect(dialog).not.toContainText('Escolha o contato de quem ligou.')
  await dialog.getByLabel('Assunto').fill('Dúvida no acesso')
  await dialog.getByLabel('Resolução').fill('Orientado a redefinir a senha.')

  const local = (minutes: number) =>
    format(new Date(Date.now() + minutes * 60_000), "yyyy-MM-dd'T'HH:mm")
  await dialog.getByLabel('Fim').fill(local(60))
  await dialog.getByRole('button', { name: 'Registrar atendimento' }).click()
  await expect(dialog).toContainText('O fim não pode estar no futuro.')
  await expect(dialog.getByLabel('Assunto')).toHaveValue('Dúvida no acesso')
  await expect(dialog.getByLabel('Resolução')).toHaveValue('Orientado a redefinir a senha.')
  await dialog.getByLabel('Fim').fill(local(-120))
  await dialog.getByRole('button', { name: 'Registrar atendimento' }).click()
  await expect(dialog).toContainText('O fim precisa ser depois do início.')
  await expect(dialog.getByLabel('Assunto')).toHaveValue('Dúvida no acesso')
})

test('o administrador escolhe o setor na janela, e o supervisor registra no próprio', async ({
  page,
  baseURL,
}) => {
  const seed = await seedPhoneSector(baseURL!)
  const other = await seedSector(baseURL!)

  await signIn(page, admin.email, admin.password)
  await page.goto('/atendimentos')
  const dialog = await openWindow(page)
  await expect(dialog).toContainText('só o administrador troca.')
  await expect(dialog).not.toContainText(
    'Alterações de horário ficam registradas no histórico de auditoria.',
  )
  const box = await dialog.boundingBox()
  expect(Math.round(box!.width)).toBe(720)
  await dialog.getByRole('combobox', { name: 'Setor' }).click()
  await page.getByRole('option', { name: other.sector.name }).click()
  await dialog.getByRole('combobox', { name: 'Setor' }).click()
  await page.getByRole('option', { name: seed.sector.name }).click()
  await chooseContact(dialog, seed.contactName)
  await fillService(page, dialog, seed.solution)
  await dialog.getByRole('button', { name: 'Registrar atendimento' }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('row', { name: new RegExp(seed.contactName) })).toContainText(
    seed.sector.name,
  )
})

test('o supervisor registra no próprio setor, e o duplo clique cria um único registro', async ({
  page,
  baseURL,
}) => {
  const seed = await seedPhoneSector(baseURL!)
  await signIn(page, seed.supervisor, userPassword)
  await page.goto('/atendimentos')
  const dialog = await openWindow(page)

  await expect(dialog.getByRole('combobox', { name: 'Setor' })).toHaveCount(0)
  await expect(dialog).toContainText(seed.sector.name)
  await chooseContact(dialog, seed.contactName)
  await fillService(page, dialog, seed.solution)

  await dialog.getByRole('button', { name: 'Registrar atendimento' }).dblclick()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole('row', { name: new RegExp(seed.contactName) })).toHaveCount(1)
  expect(await phoneRecords(baseURL!, seed.contact.id)).toHaveLength(1)
})

test('a janela de atendimento avulso usa a tabela de contatos com filtro no cabeçalho e largura de 720px', async ({
  page,
  baseURL,
}) => {
  const seed = await seedPhoneSector(baseURL!)
  const other = await seedSector(baseURL!)
  const { id: otherId, phone: otherPhone } = unique()
  const api = await adminApi(baseURL!)
  const otherOrganization = await json<Organization>(
    await api.post('/api/organizations', {
      data: { name: `Câmara ${otherId}`, municipalityId: await municipalityId(api) },
    }),
  )
  ok(
    await api.post('/api/contacts', {
      data: {
        name: `Outra ${otherId}`,
        phone: otherPhone,
        organizationId: otherOrganization.id,
        sectorIds: [other.sector.id],
      },
    }),
  )
  await api.dispose()

  await signIn(page, seed.agent, userPassword)
  await page.goto('/atendimentos')
  const dialog = await openWindow(page)
  const box = await dialog.boundingBox()
  expect(box!.width).toBeCloseTo(720, 0)
  await expect(dialog.getByRole('table')).toBeVisible()
  await expect(dialog.getByRole('columnheader', { name: 'Setores e módulos' })).toBeVisible()
  await expect(dialog.getByRole('columnheader', { name: 'Ações' })).toHaveCount(0)
  await expect(dialog.locator('[data-filter-tag="setor"]')).toContainText(
    `Setor: ${seed.sector.name}`,
  )
  await expect(dialog.getByRole('button', { name: 'Novo contato' })).toBeVisible()
  const searchBox = await dialog.getByLabel('Buscar contato').boundingBox()
  expect(Math.round(searchBox!.width)).toBe(260)
  await expect(dialog.getByRole('navigation', { name: 'Paginação' })).toBeVisible()

  await dialog.getByLabel('Buscar contato').fill(otherId)
  await expect(dialog.getByText('Nenhum contato encontrado.')).toBeVisible()
  for (const name of ['Contato', 'Órgão', 'Setores e módulos']) {
    await expect(dialog.getByRole('columnheader', { name })).toBeVisible()
  }
  await expect(
    dialog.getByRole('table').getByRole('button', { name: 'Setores e módulos', exact: true }),
  ).toBeVisible()
  await dialog.getByRole('button', { name: 'Remover filtro Setor' }).click()
  await dialog.getByLabel('Buscar contato').fill(otherId)
  await expect(dialog.getByRole('row', { name: new RegExp(`Outra ${otherId}`) })).toBeVisible()
})

test('contato sem telefone fica desabilitado na tabela do atendimento avulso', async ({
  page,
  baseURL,
}) => {
  const seed = await seedPhoneSector(baseURL!)
  const { id } = unique()
  const name = `Sem telefone ${id}`
  const api = await adminApi(baseURL!)
  const organization = await json<Organization>(
    await api.post('/api/organizations', {
      data: { name: `Prefeitura ${id}`, municipalityId: await municipalityId(api) },
    }),
  )
  ok(
    await api.post('/api/contacts', {
      data: {
        name,
        phone: `5511${id}`,
        organizationId: organization.id,
        sectorIds: [seed.sector.id],
      },
    }),
  )
  await api.dispose()
  await page.route('**/api/contacts?**', async (route) => {
    try {
      const response = await route.fetch()
      const body = (await response.json()) as { items: { name: string; phone: string | null }[] }
      await route.fulfill({
        response,
        json: {
          ...body,
          items: body.items.map((item) => (item.name === name ? { ...item, phone: null } : item)),
        },
      })
    } catch {
      await route.abort().catch(() => {})
    }
  })
  await signIn(page, seed.agent, userPassword)
  await page.goto('/atendimentos')
  const dialog = await openWindow(page)
  await dialog.getByLabel('Buscar contato').fill(name)
  const row = dialog.getByRole('row').filter({ hasText: name })
  await expect(row).toHaveAttribute('aria-disabled', 'true')
  await row.click({ force: true })
  await expect(dialog.getByRole('button', { name: 'Trocar' })).toHaveCount(0)
})

test('no celular o atendimento avulso mostra cartões e o painel Filtros', async ({
  page,
  baseURL,
}) => {
  const seed = await seedPhoneSector(baseURL!)
  await page.setViewportSize({ width: 390, height: 844 })
  await signIn(page, seed.agent, userPassword)
  await page.goto('/atendimentos')
  const dialog = await openWindow(page)
  await expect(dialog.getByRole('table')).toHaveCount(0)
  const cards = dialog.getByRole('list', { name: 'Contatos' })
  await expect(cards.getByRole('button')).toHaveCount(1)
  await expect(cards.getByTestId('contact-avatar')).toBeVisible()
  await dialog.getByRole('button', { name: /^Filtros/ }).click()
  const panel = page.getByRole('dialog', { name: 'Filtros' })
  await expect(panel.getByRole('combobox', { name: 'Ordenar por' })).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Aplicar' })).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Limpar filtros' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
})

test('o atendimento avulso mostra o campo Classificação desabilitado quando o setor não tem classificações', async ({
  page,
  baseURL,
}) => {
  const seed = await seedPhoneSector(baseURL!)
  await signIn(page, seed.agent, userPassword)
  await page.goto('/atendimentos')
  const dialog = await openWindow(page)
  await chooseContact(dialog, seed.contactName)
  await expect(dialog.getByLabel('Classificação')).toBeDisabled()
  await expect(dialog).toContainText('Nenhuma classificação cadastrada para o setor')
  await fillService(page, dialog, seed.solution)
  await dialog.getByRole('button', { name: 'Registrar atendimento' }).click()
  await expect(dialog).toBeHidden()
  expect(await phoneRecords(baseURL!, seed.contact.id)).toHaveLength(1)
})

test('o atendimento avulso oferece só as classificações ativas do setor e registra a escolhida', async ({
  page,
  baseURL,
}) => {
  const seed = await seedPhoneSector(baseURL!)
  const api = await adminApi(baseURL!)
  const { id } = unique()
  ok(
    await api.post('/api/classifications', {
      data: {
        sectorId: seed.sector.id,
        name: `Abertura ${id}`,
        legacyClassification: `Abertura ${id}`,
      },
    }),
  )
  const inactive = await json<{ id: number }>(
    await api.post('/api/classifications', {
      data: {
        sectorId: seed.sector.id,
        name: `Antiga ${id}`,
        legacyClassification: `Antiga ${id}`,
      },
    }),
  )
  ok(await api.put(`/api/classifications/${inactive.id}/active`, { data: { active: false } }))
  await api.dispose()

  await signIn(page, seed.agent, userPassword)
  await page.goto('/atendimentos')
  const dialog = await openWindow(page)
  await chooseContact(dialog, seed.contactName)
  const labels = await dialog.locator('[data-slot="field-label"]').allTextContents()
  expect(
    labels.filter((label) => ['Módulos', 'Classificação', 'Assunto', 'Resolução'].includes(label)),
  ).toEqual(['Módulos', 'Classificação', 'Assunto', 'Resolução'])
  const classification = dialog.getByLabel('Classificação')
  await expect(classification).toBeEnabled()
  await modulesTrigger(dialog).focus()
  await page.keyboard.press('Tab')
  await expect(classification).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(dialog.getByLabel('Assunto')).toBeFocused()
  await classification.click()
  await expect(page.getByRole('option', { name: `Abertura ${id}` })).toBeVisible()
  await expect(page.getByRole('option', { name: `Antiga ${id}` })).toHaveCount(0)
  await page.getByRole('option', { name: `Abertura ${id}` }).click()
  await fillService(page, dialog, seed.solution)
  await dialog.getByRole('button', { name: 'Registrar atendimento' }).click()
  await expect(dialog).toBeHidden()
  expect(await phoneRecords(baseURL!, seed.contact.id)).toHaveLength(1)
})
