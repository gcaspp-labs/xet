import { expect, type Locator, type Page, request as apiRequest } from '@playwright/test'
import {
  admin,
  createHold,
  defaultMunicipality,
  expectLockedDialog,
  fakeCnpjResponse,
  formatCnpj,
  openColumnFilter,
  patchJson,
  seedDirectory,
  seedSector,
  signIn,
  unique,
  uniqueCnpj,
  userPassword,
  test,
  topbarMetrics,
  unrouteAfterEach,
} from './fixtures'

unrouteAfterEach()

async function expectOrganizationFieldOrder(page: Page, dialog: Locator) {
  const cnpj = dialog.getByLabel('CNPJ')
  const name = dialog.getByLabel('Nome')
  const municipality = dialog.getByLabel('Município')
  const boxes = await Promise.all([
    cnpj.boundingBox(),
    name.boundingBox(),
    municipality.boundingBox(),
  ])
  expect(boxes[0]!.y).toBeLessThan(boxes[1]!.y)
  expect(boxes[1]!.y).toBeLessThan(boxes[2]!.y)
  await cnpj.focus()
  await page.keyboard.press('Tab')
  await expect(dialog.getByRole('button', { name: 'Consultar' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(name).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(municipality).toBeFocused()
}

async function chooseMunicipality(page: Page, drawer: Locator, query: string, name: string) {
  await drawer.getByLabel('Município').fill(query)
  await page.getByRole('option', { name, exact: true }).click()
}

test('supervisor cadastra órgãos com CNPJ validado', async ({ page, baseURL }) => {
  const { supervisor } = await seedSector(baseURL!)
  const { id } = unique()
  const numeric = uniqueCnpj()
  const alphanumeric = uniqueCnpj(true)
  await signIn(page, supervisor, userPassword)

  await page.getByRole('link', { name: 'Órgãos' }).click()
  await expect(page.getByRole('heading', { name: 'Órgãos' })).toBeVisible()

  await page.getByRole('button', { name: 'Novo órgão' }).click()
  const drawer = page.getByRole('dialog', { name: 'Novo órgão' })
  await expectOrganizationFieldOrder(page, drawer)
  await drawer.getByRole('button', { name: 'Cadastrar órgão' }).click()
  await expect(drawer.getByText('Informe o nome do órgão.')).toBeVisible()
  await expect(drawer.getByText('Selecione o município do órgão.')).toBeVisible()

  await drawer.getByLabel('Nome').fill(`Prefeitura ${id}`)
  await chooseMunicipality(page, drawer, 'peruibe', 'Peruíbe')
  await drawer.getByLabel('CNPJ').fill(numeric.slice(0, 13) + ((Number(numeric[13]) + 1) % 10))
  await drawer.getByRole('button', { name: 'Cadastrar órgão' }).click()
  await expect(drawer.getByText('CNPJ inválido. Confira os 14 caracteres.')).toBeVisible()

  await drawer.getByLabel('CNPJ').fill(formatCnpj(numeric))
  await drawer.getByRole('button', { name: 'Cadastrar órgão' }).click()
  await expect(page.getByText('Órgão salvo')).toBeVisible()
  await expect(drawer).toBeHidden()
  const search = page.getByLabel('Buscar órgãos')
  await search.fill(id)
  const row = page.getByRole('row', { name: new RegExp(`Prefeitura ${id}`) })
  await expect(row).toContainText(formatCnpj(numeric))
  await expect(row).toContainText('Peruíbe')

  await page.getByRole('button', { name: 'Novo órgão' }).click()
  const second = page.getByRole('dialog', { name: 'Novo órgão' })
  await second.getByLabel('Nome').fill(`Câmara ${id}`)
  await chooseMunicipality(page, second, 'Itu', 'Itu')
  await second.getByLabel('CNPJ').fill(alphanumeric.toLowerCase())
  await second.getByRole('button', { name: 'Cadastrar órgão' }).click()
  await expect(second).toBeHidden()
  await expect(page.getByRole('row', { name: new RegExp(`Câmara ${id}`) })).toContainText(
    formatCnpj(alphanumeric),
  )

  await page.getByRole('button', { name: 'Novo órgão' }).click()
  const duplicate = page.getByRole('dialog', { name: 'Novo órgão' })
  await duplicate.getByLabel('Nome').fill(`Outro ${id}`)
  await chooseMunicipality(page, duplicate, 'Itu', 'Itu')
  await duplicate.getByLabel('CNPJ').fill(numeric)
  await duplicate.getByRole('button', { name: 'Cadastrar órgão' }).click()
  await expect(duplicate.getByRole('alert')).toHaveText('Já existe um órgão com este CNPJ.')

  await duplicate.getByLabel('CNPJ').fill('')
  await duplicate.getByLabel('Nome').fill(`CAMARA ${id}`)
  await duplicate.getByRole('button', { name: 'Cadastrar órgão' }).click()
  await expect(duplicate.getByRole('alert')).toHaveText(
    'Já existe um órgão com este nome neste município.',
  )
  await chooseMunicipality(page, duplicate, 'Salto', 'Salto')
  await duplicate.getByRole('button', { name: 'Cadastrar órgão' }).click()
  await expect(duplicate).toBeHidden()
  await expect(page.getByRole('row', { name: new RegExp(`CAMARA ${id}`) })).toContainText('Salto')

  const found = page.getByRole('row').filter({ hasText: id })
  await search.fill('peruibe')
  await expect(found).toHaveCount(1)
  await expect(found.first()).toContainText(`Prefeitura ${id}`)
  await search.fill(`peruibe ${id}`)
  await expect(found).toHaveCount(1)
  await search.fill(id)

  await page.getByRole('button', { name: `Editar Prefeitura ${id}` }).click()
  const edit = page.getByRole('dialog', { name: 'Editar órgão' })
  await expectOrganizationFieldOrder(page, edit)
  await expect(edit.getByLabel('CNPJ')).toHaveValue(formatCnpj(numeric))
  await expect(edit.getByLabel('Município')).toHaveValue('Peruíbe')
  await edit.getByLabel('Nome').fill(`Prefeitura Municipal ${id}`)
  await chooseMunicipality(page, edit, 'Salto', 'Salto')
  await edit.getByRole('button', { name: 'Salvar' }).click()
  await expect(
    page.getByRole('row', { name: new RegExp(`Prefeitura Municipal ${id}`) }),
  ).toContainText('Salto')
})

test('consulta de CNPJ sugere nome e município, e nada é salvo sem confirmação', async ({
  page,
  baseURL,
}) => {
  const { supervisor } = await seedSector(baseURL!)
  const { id } = unique()
  const cnpj = uniqueCnpj()
  await fakeCnpjResponse(cnpj, 200, {
    razao_social: `MUNICIPIO ${id}`,
    municipio: 'PERUIBE',
    codigo_municipio_ibge: 3537602,
  })
  await signIn(page, supervisor, userPassword)
  await page.getByRole('link', { name: 'Órgãos' }).click()

  await page.getByRole('button', { name: 'Novo órgão' }).click()
  let drawer = page.getByRole('dialog', { name: 'Novo órgão' })
  await drawer.getByLabel('CNPJ').fill(formatCnpj(cnpj))
  await drawer.getByRole('button', { name: 'Consultar' }).click()
  await expect(drawer.getByLabel('Nome')).toHaveValue(`MUNICIPIO ${id}`)
  await expect(drawer.getByLabel('Município')).toHaveValue('Peruíbe')
  await expect(drawer.getByText('Confira os dados antes de salvar.')).toBeVisible()
  await drawer.getByRole('button', { name: 'Cancelar' }).click()
  await expect(drawer).toBeHidden()
  await page.getByLabel('Buscar órgãos').fill(id)
  await expect(page.getByText('Nenhum órgão encontrado.')).toBeVisible()

  await page.getByRole('button', { name: 'Novo órgão' }).click()
  drawer = page.getByRole('dialog', { name: 'Novo órgão' })
  await drawer.getByLabel('CNPJ').fill(cnpj)
  await drawer.getByRole('button', { name: 'Consultar' }).click()
  await expect(drawer.getByLabel('Nome')).toHaveValue(`MUNICIPIO ${id}`)
  await drawer.getByLabel('Nome').fill(`Prefeitura ${id}`)
  await drawer.getByRole('button', { name: 'Cadastrar órgão' }).click()
  await expect(drawer).toBeHidden()
  const row = page.getByRole('row', { name: new RegExp(`Prefeitura ${id}`) })
  await expect(row).toContainText('Peruíbe')
  await expect(row).toContainText(formatCnpj(cnpj))
})

test('município fora da lista fica para escolher à mão', async ({ page, baseURL }) => {
  const { supervisor } = await seedSector(baseURL!)
  const { id } = unique()
  const cnpj = uniqueCnpj()
  await fakeCnpjResponse(cnpj, 200, {
    razao_social: `ORGAO ${id}`,
    municipio: 'BRASILIA',
    codigo_municipio_ibge: 5300108,
  })
  await signIn(page, supervisor, userPassword)
  await page.getByRole('link', { name: 'Órgãos' }).click()

  await page.getByRole('button', { name: 'Novo órgão' }).click()
  const drawer = page.getByRole('dialog', { name: 'Novo órgão' })
  await drawer.getByLabel('CNPJ').fill(cnpj)
  await drawer.getByRole('button', { name: 'Consultar' }).click()
  await expect(drawer.getByLabel('Nome')).toHaveValue(`ORGAO ${id}`)
  await expect(
    drawer.getByText('Município não encontrado na lista.', { exact: false }),
  ).toBeVisible()
  await drawer.getByRole('button', { name: 'Cadastrar órgão' }).click()
  await expect(drawer.getByText('Selecione o município do órgão.')).toBeVisible()

  await chooseMunicipality(page, drawer, 'Itu', 'Itu')
  await drawer.getByRole('button', { name: 'Cadastrar órgão' }).click()
  await expect(drawer).toBeHidden()
  await page.getByLabel('Buscar órgãos').fill(id)
  await expect(page.getByRole('row', { name: new RegExp(`ORGAO ${id}`) })).toContainText('Itu')
})

test('CNPJ não encontrado e API fora do ar não impedem o cadastro manual', async ({
  page,
  baseURL,
}) => {
  const { supervisor } = await seedSector(baseURL!)
  const { id } = unique()
  const missing = uniqueCnpj()
  const failing = uniqueCnpj(true)
  await fakeCnpjResponse(failing, 500)
  await signIn(page, supervisor, userPassword)
  await page.getByRole('link', { name: 'Órgãos' }).click()

  await page.getByRole('button', { name: 'Novo órgão' }).click()
  const drawer = page.getByRole('dialog', { name: 'Novo órgão' })
  await drawer.getByLabel('Nome').fill(`Câmara ${id}`)
  await chooseMunicipality(page, drawer, 'Itu', 'Itu')

  await drawer.getByLabel('CNPJ').fill('123')
  await drawer.getByRole('button', { name: 'Consultar' }).click()
  await expect(drawer.getByText('CNPJ inválido. Confira os 14 caracteres.')).toBeVisible()

  await drawer.getByLabel('CNPJ').fill(missing)
  await drawer.getByRole('button', { name: 'Consultar' }).click()
  await expect(
    drawer.getByText('CNPJ não encontrado na consulta. Preencha os dados manualmente.'),
  ).toBeVisible()

  await drawer.getByLabel('CNPJ').fill(failing)
  await expect(drawer.getByText('CNPJ não encontrado na consulta.', { exact: false })).toBeHidden()
  await drawer.getByRole('button', { name: 'Consultar' }).click()
  await expect(
    drawer.getByText('Consulta de CNPJ indisponível. Preencha os dados manualmente.'),
  ).toBeVisible()

  await expect(drawer.getByLabel('Nome')).toHaveValue(`Câmara ${id}`)
  await expect(drawer.getByLabel('Município')).toHaveValue('Itu')
  await drawer.getByRole('button', { name: 'Cadastrar órgão' }).click()
  await expect(drawer).toBeHidden()
  await expect(page.getByRole('row', { name: new RegExp(`Câmara ${id}`) })).toContainText(
    formatCnpj(failing),
  )
})

test('atendente não consulta CNPJ', async ({ page, baseURL }) => {
  const { agent } = await seedSector(baseURL!)
  await signIn(page, agent, userPassword)
  await page.getByRole('link', { name: 'Órgãos' }).click()
  await expect(page.getByRole('heading', { name: 'Órgãos' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Novo órgão' })).toHaveCount(0)
  const response = await page.request.get(`/api/cnpj/${uniqueCnpj()}`)
  expect(response.status()).toBe(403)
})

test('atendente cadastra contato vinculado a um órgão e não cadastra órgãos', async ({
  page,
  baseURL,
}) => {
  const { agent } = await seedSector(baseURL!)
  const { id, phone } = unique()
  const [org, other] = await seedDirectory(
    baseURL!,
    [{ name: `Secretaria ${id}`, cnpj: uniqueCnpj() }, { name: `Autarquia ${id}` }],
    [],
  )
  await signIn(page, agent, userPassword)

  await page.getByRole('link', { name: 'Órgãos' }).click()
  await expect(page.getByRole('heading', { name: 'Órgãos' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Novo órgão' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Editar/ })).toHaveCount(0)
  await page.getByLabel('Buscar órgãos').fill(org.name)
  await expect(page.getByRole('row', { name: new RegExp(org.name) })).toContainText(
    defaultMunicipality,
  )

  await page.getByRole('link', { name: 'Contatos' }).click()
  await page.getByRole('button', { name: 'Novo contato' }).click()
  const drawer = page.getByRole('dialog', { name: 'Novo contato' })
  await drawer.getByRole('button', { name: 'Cadastrar contato' }).click()
  await expect(drawer.getByText('Informe o nome do contato.')).toBeVisible()
  await expect(drawer.getByText('Informe o telefone com DDI e DDD.')).toBeVisible()
  await expect(drawer.getByText('Selecione o órgão do contato.')).toBeVisible()

  const formatted = `+55 (11) ${phone.slice(4, 9)}-${phone.slice(9)}`
  await drawer.getByLabel('Nome').fill(`Maria ${id}`)
  await drawer.getByLabel('Telefone (WhatsApp)').fill(formatted)
  await drawer.getByLabel('Órgão').fill(`Secretaria ${id}`)
  await page.getByRole('option', { name: new RegExp(`Secretaria ${id}`) }).click()
  await drawer.getByRole('button', { name: 'Cadastrar contato' }).click()
  await expect(page.getByText('Contato salvo')).toBeVisible()
  await expect(drawer).toBeHidden()
  const row = page.getByRole('row', { name: new RegExp(`Maria ${id}`) })
  await expect(row).toContainText(formatted)
  await expect(row).toContainText(org.name)
  await expect(row).toContainText(`${defaultMunicipality} · ${formatCnpj(org.cnpj!)}`)

  await page.getByRole('button', { name: 'Novo contato' }).click()
  const duplicate = page.getByRole('dialog', { name: 'Novo contato' })
  await duplicate.getByLabel('Nome').fill(`Outra pessoa ${id}`)
  await duplicate.getByLabel('Telefone (WhatsApp)').fill(phone)
  await duplicate.getByLabel('Órgão').fill(`Autarquia ${id}`)
  await page.getByRole('option', { name: new RegExp(`Autarquia ${id}`) }).click()
  await duplicate.getByRole('button', { name: 'Cadastrar contato' }).click()
  await expect(duplicate.getByRole('alert')).toHaveText('Já existe um contato com este telefone.')
  await duplicate.getByRole('button', { name: 'Cancelar' }).click()

  await page.getByRole('button', { name: `Editar Maria ${id}` }).click()
  const edit = page.getByRole('dialog', { name: 'Editar contato' })
  await expect(edit.getByLabel('Órgão')).toHaveValue(`${org.name} — ${defaultMunicipality}`)
  await edit.getByLabel('Órgão').fill(`Autarquia ${id}`)
  await page.getByRole('option', { name: new RegExp(`Autarquia ${id}`) }).click()
  await edit.getByRole('button', { name: 'Salvar' }).click()
  await expect(edit).toBeHidden()
  await expect(row).toContainText(other.name)
})

test('busca contatos por nome, telefone e CNPJ', async ({ page, baseURL }) => {
  const { agent, sector } = await seedSector(baseURL!)
  const { id } = unique()
  const cnpj = uniqueCnpj(true)
  const phones = [`5511${id}`, `5521${id}`]
  await seedDirectory(
    baseURL!,
    [{ name: `Tribunal ${id}`, cnpj }, { name: `Consórcio ${id}` }],
    [
      { name: `Beatriz ${id}`, phone: phones[0], organization: 0, sector: sector.id },
      { name: `Carlos ${id}`, phone: phones[1], organization: 1, sector: sector.id },
    ],
  )
  await signIn(page, agent, userPassword)
  await page.goto('/contatos')
  const search = page.getByLabel('Buscar contatos')
  const rows = page.getByRole('row').filter({ hasText: id })

  await search.fill(`beatriz ${id}`)
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Beatriz ${id}`)

  await search.fill(`Consórcio ${id}`)
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Carlos ${id}`)

  await search.fill(`consorcio ${id}`)
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Carlos ${id}`)

  await search.fill(`(21) ${id.slice(0, 5)}-${id.slice(5)}`)
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Carlos ${id}`)

  await search.fill(formatCnpj(cnpj).toLowerCase())
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Beatriz ${id}`)

  await search.fill(`inexistente ${id}`)
  await expect(page.getByText('Nenhum contato encontrado.')).toBeVisible()

  await page.getByRole('link', { name: 'Órgãos' }).click()
  const orgSearch = page.getByLabel('Buscar órgãos')
  const orgRows = page.getByRole('row').filter({ hasText: id })
  await orgSearch.fill(`tribunal ${id}`)
  await expect(orgRows).toHaveCount(1)
  await orgSearch.fill(cnpj)
  await expect(orgRows).toHaveCount(1)
  await expect(orgRows.first()).toContainText(`Tribunal ${id}`)
})

test('filtra contatos por setor e módulo, e o atendente altera só o próprio setor', async ({
  page,
  baseURL,
}) => {
  const own = await seedSector(baseURL!)
  const other = await seedSector(baseURL!)
  const { id } = unique()
  const phone = `5531${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [
      { name: `Dora ${id}`, phone: `5511${id}`, organization: 0, sector: own.sector.id },
      { name: `Elias ${id}`, phone: `5521${id}`, organization: 0, sector: other.sector.id },
    ],
  )
  const api = await apiRequest.newContext({ baseURL })
  await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } })
  await api.post(`/api/sectors/${own.sector.id}/modules`, { data: { name: `Folha ${id}` } })
  await api.dispose()
  await signIn(page, own.agent, userPassword)
  await page.goto(`/contatos?busca=${id}`)
  const rows = page.getByRole('row').filter({ hasText: id })
  const menu = (name: string) => page.getByRole('table').getByRole('button', { name, exact: true })
  const apply = () => page.getByRole('button', { name: 'Aplicar', exact: true }).click()

  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Dora ${id}`)
  await expect(page.locator('[data-filter-tag="setor"]')).toContainText(`Setor: ${own.sector.name}`)
  await page.getByRole('button', { name: 'Remover filtro Setor' }).click()
  await expect(page).toHaveURL(/setor=todos/)
  await expect(page.locator('[data-filter-tag="setor"]')).toHaveCount(0)
  await expect(rows).toHaveCount(2)

  await menu('Setores e módulos').click()
  await expect(page.getByRole('checkbox', { name: own.sector.name, exact: true })).toHaveAttribute(
    'aria-checked',
    'false',
  )
  await expect(page.getByRole('checkbox', { name: other.sector.name, exact: true })).toHaveCount(0)
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: `Editar Elias ${id}` }).click()
  const edit = page.getByRole('dialog', { name: 'Editar contato' })
  await expect(edit).toContainText(`Também em: ${other.sector.name}.`)
  await expect(edit.getByRole('checkbox', { name: other.sector.name })).toHaveCount(0)
  await edit.getByRole('button', { name: 'Cancelar' }).click()

  await page.getByRole('button', { name: 'Novo contato' }).click()
  const drawer = page.getByRole('dialog', { name: 'Novo contato' })
  const ownCheckbox = drawer.getByRole('checkbox', { name: own.sector.name })
  await expect(ownCheckbox).toBeChecked()
  await drawer.getByLabel('Nome').fill(`Flora ${id}`)
  await drawer.getByLabel('Telefone (WhatsApp)').fill(phone)
  await drawer.getByLabel('Órgão').fill(`Prefeitura ${id}`)
  await page.getByRole('option', { name: new RegExp(`Prefeitura ${id}`) }).click()
  await ownCheckbox.click()
  await drawer.getByRole('button', { name: 'Cadastrar contato' }).click()
  await expect(drawer.getByText('Selecione ao menos um setor.')).toBeVisible()
  await ownCheckbox.click()
  await drawer.getByRole('combobox', { name: `Módulo em ${own.sector.name}` }).click()
  await page.getByRole('option', { name: `Folha ${id}` }).click()
  await drawer.getByRole('button', { name: 'Cadastrar contato' }).click()
  await expect(drawer).toBeHidden()
  const flora = page.getByRole('row', { name: new RegExp(`Flora ${id}`) })
  await expect(flora).toContainText(own.sector.name)
  await expect(flora).toContainText(`Folha ${id}`)

  await menu('Setores e módulos').click()
  await page.getByRole('searchbox', { name: 'Buscar valor de Módulo' }).fill(`Folha`)
  await page.getByRole('checkbox', { name: `Folha ${id}`, exact: true }).click()
  await apply()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Flora ${id}`)
  await expect(page.locator('[data-filter-tag="modulo"]')).toContainText(`Módulo: Folha ${id}`)
})

test('filtra contatos por município e órgão, junto com setor, módulo e texto', async ({
  page,
  baseURL,
}) => {
  const own = await seedSector(baseURL!)
  const other = await seedSector(baseURL!)
  const { id } = unique()
  const organizations = await seedDirectory(
    baseURL!,
    [
      { name: `Câmara ${id}`, municipality: 'Ibiúna' },
      { name: `Prefeitura ${id}`, municipality: 'Ibiúna' },
      { name: `Câmara ${id}`, municipality: 'Salto' },
    ],
    [
      { name: `Gina ${id}`, phone: `5511${id}`, organization: 0, sector: own.sector.id },
      { name: `Hugo ${id}`, phone: `5521${id}`, organization: 1, sector: own.sector.id },
      { name: `Igor ${id}`, phone: `5531${id}`, organization: 2, sector: own.sector.id },
      { name: `Júlia ${id}`, phone: `5541${id}`, organization: 1, sector: other.sector.id },
    ],
  )
  const api = await apiRequest.newContext({ baseURL })
  await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } })
  const moduleResponse = await api.post(`/api/sectors/${own.sector.id}/modules`, {
    data: { name: `Folha ${id}` },
  })
  const folha = (await moduleResponse.json()) as { id: number }
  const lia = await api.post('/api/contacts', {
    data: {
      name: `Lia ${id}`,
      phone: `5551${id}`,
      organizationId: organizations[1].id,
      sectorIds: [own.sector.id],
      moduleIds: [folha.id],
    },
  })
  expect(lia.ok()).toBeTruthy()
  await api.dispose()

  await signIn(page, own.agent, userPassword)
  await page.goto('/contatos')
  const rows = page.getByRole('row').filter({ hasText: id })
  await expect(rows).toHaveCount(4)
  const menu = (name: string) => page.getByRole('table').getByRole('button', { name, exact: true })
  const apply = () => page.getByRole('button', { name: 'Aplicar', exact: true }).click()

  await menu('Órgão').click()
  const municipalitySearch = page.getByRole('searchbox', { name: 'Buscar valor de Município' })
  await municipalitySearch.fill('Zacarias')
  await expect(page.getByText('Nenhum município encontrado.')).toBeVisible()
  await municipalitySearch.fill('ibiuna')
  await expect(page.getByRole('checkbox', { name: 'Salto', exact: true })).toHaveCount(0)
  await page.getByRole('checkbox', { name: 'Ibiúna', exact: true }).click()
  await expect(
    page.getByRole('checkbox', { name: `Câmara ${id} — Ibiúna`, exact: true }),
  ).toBeVisible()
  await expect(
    page.getByRole('checkbox', { name: `Prefeitura ${id} — Ibiúna`, exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /Salto/ })).toHaveCount(0)
  await expect(rows).toHaveCount(4)
  await page.getByRole('checkbox', { name: `Prefeitura ${id} — Ibiúna`, exact: true }).click()
  await apply()
  await expect(page).toHaveURL(/municipio=/)
  await expect(page).toHaveURL(new RegExp(`orgao=${organizations[1].id}`))
  await expect(rows).toHaveCount(2)
  await expect(rows.filter({ hasText: `Gina ${id}` })).toHaveCount(0)
  await expect(page.locator('[data-filter-tag="municipio"]')).toContainText('Município: Ibiúna')
  await expect(page.locator('[data-filter-tag="orgao"]')).toContainText(
    `Órgão: Prefeitura ${id} — Ibiúna`,
  )

  await menu('Órgão').click()
  await page.getByRole('checkbox', { name: 'Ibiúna', exact: true }).click()
  await apply()
  await expect(page.locator('[data-filter-tag="municipio"]')).toHaveCount(0)
  await expect(page.locator('[data-filter-tag="orgao"]')).toContainText(
    `Órgão: Prefeitura ${id} — Ibiúna`,
  )
  await expect(rows).toHaveCount(2)

  await menu('Setores e módulos').click()
  await page.getByRole('searchbox', { name: 'Buscar valor de Módulo' }).fill('Folha')
  await page.getByRole('checkbox', { name: `Folha ${id}`, exact: true }).click()
  await apply()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Lia ${id}`)
  await page.getByRole('button', { name: 'Remover filtro Módulo' }).click()
  await expect(rows).toHaveCount(2)

  const search = page.getByRole('searchbox', { name: 'Buscar contatos' })
  await search.fill(`Hugo ${id}`)
  await expect(rows).toHaveCount(1)
  await search.fill(`Gina ${id}`)
  await expect(rows).toHaveCount(0)
  await search.fill(id)
  await expect(rows).toHaveCount(2)

  await menu('Órgão').click()
  await page.getByRole('button', { name: 'Limpar', exact: true }).click()
  await expect(rows).toHaveCount(4)
  await expect(page.locator('[data-filter-tag="municipio"]')).toHaveCount(0)
  await expect(page.locator('[data-filter-tag="orgao"]')).toHaveCount(0)

  await menu('Órgão').click()
  await page.getByRole('searchbox', { name: 'Buscar valor de Município' }).fill('Salto')
  await page.getByRole('checkbox', { name: 'Salto', exact: true }).click()
  await expect(
    page.getByRole('checkbox', { name: `Câmara ${id} — Salto`, exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('checkbox', { name: /Ibiúna/ })).toHaveCount(0)
  await apply()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Igor ${id}`)
  await page.getByRole('button', { name: 'Remover filtro Município' }).click()
  await expect(rows).toHaveCount(4)

  await menu('Órgão').click()
  await page.getByRole('searchbox', { name: 'Buscar valor de Órgão' }).fill(`Câmara ${id}`)
  await page.getByRole('checkbox', { name: `Câmara ${id} — Salto`, exact: true }).click()
  await apply()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Igor ${id}`)
  await page.getByRole('button', { name: 'Remover filtro Órgão' }).click()
  await expect(rows).toHaveCount(4)

  await page.getByRole('button', { name: 'Remover filtro Setor' }).click()
  await expect(rows).toHaveCount(5)
  await expect(rows.filter({ hasText: `Júlia ${id}` })).toHaveCount(1)

  for (const term of ['ibiuna', 'Ibiúna']) {
    await search.fill(term)
    await expect(rows).toHaveCount(4)
    await expect(rows.filter({ hasText: `Igor ${id}` })).toHaveCount(0)
  }
})

test('o administrador abre os contatos em todos os setores e escolhe o setor', async ({
  page,
  baseURL,
}) => {
  const first = await seedSector(baseURL!)
  const second = await seedSector(baseURL!)
  const { id } = unique()
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [
      { name: `Gil ${id}`, phone: `5511${id}`, organization: 0, sector: first.sector.id },
      { name: `Hana ${id}`, phone: `5521${id}`, organization: 0, sector: second.sector.id },
    ],
  )
  await signIn(page, admin.email, admin.password)
  await page.goto(`/contatos?busca=${id}`)
  const rows = page.getByRole('row').filter({ hasText: id })
  const menu = (name: string) => page.getByRole('table').getByRole('button', { name, exact: true })
  const apply = () => page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect(rows).toHaveCount(2)
  await expect(page.locator('[data-filter-tag="setor"]')).toHaveCount(0)

  await menu('Setores e módulos').click()
  await page.getByRole('checkbox', { name: second.sector.name, exact: true }).click()
  await apply()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Hana ${id}`)
  await expect(page).toHaveURL(new RegExp(`setor=${second.sector.id}`))
  await expect(page.locator('[data-filter-tag="setor"]')).toContainText(
    `Setor: ${second.sector.name}`,
  )

  await menu('Setores e módulos').click()
  await page.getByRole('checkbox', { name: first.sector.name, exact: true }).click()
  await apply()
  await expect(rows).toHaveCount(2)
  await expect(page).toHaveURL(new RegExp(`setor=${second.sector.id}(%2C|,)${first.sector.id}`))

  await page.getByRole('button', { name: 'Novo contato' }).click()
  const drawer = page.getByRole('dialog', { name: 'Novo contato' })
  await expect(drawer.getByRole('checkbox', { name: first.sector.name })).not.toBeChecked()
  await expect(drawer.getByRole('checkbox', { name: second.sector.name })).not.toBeChecked()
})

test('vários setores e vários órgãos valem OU, e Limpar filtros limpa tudo', async ({
  page,
  baseURL,
}) => {
  const own = await seedSector(baseURL!)
  const other = await seedSector(baseURL!)
  const { id } = unique()
  await seedDirectory(
    baseURL!,
    [
      { name: `Câmara ${id}`, municipality: 'Ibiúna' },
      { name: `Prefeitura ${id}`, municipality: 'Salto' },
      { name: `Autarquia ${id}`, municipality: 'Itu' },
    ],
    [
      { name: `Aline ${id}`, phone: `5511${id}`, organization: 0, sector: own.sector.id },
      { name: `Bruno ${id}`, phone: `5521${id}`, organization: 1, sector: own.sector.id },
      { name: `Carla ${id}`, phone: `5531${id}`, organization: 2, sector: other.sector.id },
      { name: `Diego ${id}`, phone: `5541${id}`, organization: 1, sector: other.sector.id },
    ],
  )
  await signIn(page, admin.email, admin.password)
  await page.goto(`/contatos?busca=${id}`)
  const rows = page.getByRole('row').filter({ hasText: id })
  const menu = (name: string) => page.getByRole('table').getByRole('button', { name, exact: true })
  const apply = () => page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect(rows).toHaveCount(4)

  await menu('Setores e módulos').click()
  await page.getByRole('checkbox', { name: own.sector.name, exact: true }).click()
  await page.getByRole('checkbox', { name: other.sector.name, exact: true }).click()
  await apply()
  await expect(rows).toHaveCount(4)
  const setorTag = page.locator('[data-filter-tag="setor"]')
  await expect(setorTag).toContainText(own.sector.name)
  await expect(setorTag).toContainText(other.sector.name)

  await menu('Órgão').click()
  await page.getByRole('searchbox', { name: 'Buscar valor de Órgão' }).fill(id)
  await page.getByRole('checkbox', { name: `Câmara ${id} — Ibiúna`, exact: true }).click()
  await page.getByRole('checkbox', { name: `Prefeitura ${id} — Salto`, exact: true }).click()
  await apply()
  await expect(rows).toHaveCount(3)
  await expect(rows.filter({ hasText: `Aline ${id}` })).toHaveCount(1)
  await expect(rows.filter({ hasText: `Bruno ${id}` })).toHaveCount(1)
  await expect(rows.filter({ hasText: `Diego ${id}` })).toHaveCount(1)
  await expect(rows.filter({ hasText: `Carla ${id}` })).toHaveCount(0)
  await expect(page.locator('[data-filter-tag="orgao"]')).toContainText(`Câmara ${id} — Ibiúna`)
  await expect(page.locator('[data-filter-tag="orgao"]')).toContainText(`Prefeitura ${id} — Salto`)

  await page.reload()
  await expect(rows).toHaveCount(3)
  await expect(page.getByRole('searchbox', { name: 'Buscar contatos' })).toHaveValue(id)
  await expect(page.locator('[data-filter-tag="orgao"]')).toContainText(`Câmara ${id} — Ibiúna`)

  await page.getByRole('button', { name: 'Limpar filtros' }).click()
  await expect(page).not.toHaveURL(/busca=/)
  await expect(page).not.toHaveURL(/setor=/)
  await expect(page).not.toHaveURL(/orgao=/)
  await expect(page.getByRole('searchbox', { name: 'Buscar contatos' })).toHaveValue('')
  await expect(page.locator('[data-filter-tag]')).toHaveCount(0)
})

test('filtro sem resultado em Contatos mantém cabeçalho e menus, e limpar o filtro devolve as linhas', async ({
  page,
  baseURL,
}) => {
  const own = await seedSector(baseURL!)
  const other = await seedSector(baseURL!)
  const { id } = unique()
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}`, municipality: 'Ibiúna' }],
    [{ name: `Dora ${id}`, phone: `5511${id}`, organization: 0, sector: own.sector.id }],
  )
  await signIn(page, admin.email, admin.password)
  await page.goto(`/contatos?busca=${id}`)
  const rows = page.getByRole('row').filter({ hasText: id })
  const table = page.getByRole('table')
  const apply = () => page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect(rows).toHaveCount(1)

  await openColumnFilter(page, 'Setores e módulos')
  await page.getByRole('checkbox', { name: other.sector.name, exact: true }).click()
  await apply()
  await expect(rows).toHaveCount(0)
  await expect(page.getByText('Nenhum contato encontrado.')).toBeVisible()
  for (const name of ['Contato', 'Órgão', 'Setores e módulos']) {
    await expect(table.getByRole('columnheader', { name })).toBeVisible()
  }
  await expect(table.getByRole('button', { name: 'Setores e módulos', exact: true })).toBeVisible()

  await openColumnFilter(page, 'Setores e módulos')
  await expect(page.getByRole('checkbox', { name: other.sector.name, exact: true })).toBeChecked()
  await page.keyboard.press('Escape')

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(page.getByText('Nenhum contato encontrado.')).toBeVisible()
  await page.setViewportSize({ width: 1280, height: 900 })

  await openColumnFilter(page, 'Setores e módulos')
  await page.getByRole('checkbox', { name: other.sector.name, exact: true }).click()
  await apply()
  await expect(rows).toHaveCount(1)
})

test('atendente abre em Meu setor, e Limpar filtros mostra todos os setores', async ({
  page,
  baseURL,
}) => {
  const own = await seedSector(baseURL!)
  const other = await seedSector(baseURL!)
  const { id } = unique()
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [
      { name: `Dora ${id}`, phone: `5511${id}`, organization: 0, sector: own.sector.id },
      { name: `Elias ${id}`, phone: `5521${id}`, organization: 0, sector: other.sector.id },
    ],
  )
  await signIn(page, own.agent, userPassword)
  await page.goto(`/contatos?busca=${id}`)
  const rows = page.getByRole('row').filter({ hasText: id })
  await expect(rows).toHaveCount(1)
  await expect(page.locator('[data-filter-tag="setor"]')).toContainText(`Setor: ${own.sector.name}`)
  await page.getByRole('button', { name: 'Limpar filtros' }).click()
  await expect(page).toHaveURL(/setor=todos/)
  await expect(page.locator('[data-filter-tag="setor"]')).toHaveCount(0)
  await page.getByRole('searchbox', { name: 'Buscar contatos' }).fill(id)
  await expect(rows).toHaveCount(2)
  await page.reload()
  await expect(page.getByRole('searchbox', { name: 'Buscar contatos' })).toHaveValue(id)
  await expect(rows).toHaveCount(2)
})

async function connectBook(
  baseURL: string,
  sectorId: number,
  contacts: { name: string; phone: string }[],
) {
  const api = await apiRequest.newContext({ baseURL })
  const login = await api.post('/api/auth/login', {
    data: { email: admin.email, password: admin.password },
  })
  expect(login.ok()).toBeTruthy()
  const connect = await api.post(`/api/sectors/${sectorId}/connection`)
  expect(connect.ok()).toBeTruthy()
  const pair = await api.post(`/api/test/messaging/sectors/${sectorId}/pair`)
  expect(pair.ok()).toBeTruthy()
  const book = await api.post(`/api/test/messaging/sectors/${sectorId}/saved-contacts`, {
    data: { contacts },
  })
  expect(book.ok()).toBeTruthy()
  await api.dispose()
}

test('atendente importa contatos selecionados da agenda, com e sem órgão', async ({
  page,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const { id } = unique()
  const phoneOf = (digit: number) => `5511${id.slice(0, -1)}${(Number(id.at(-1)) + digit) % 10}`
  await seedDirectory(baseURL!, [{ name: `Prefeitura ${id}` }], [])
  await connectBook(baseURL!, sector.id, [
    { name: `Ana ${id}`, phone: phoneOf(1) },
    { name: `Bia ${id}`, phone: phoneOf(2) },
    { name: `Caio ${id}`, phone: phoneOf(3) },
  ])
  await signIn(page, agent, userPassword)
  await page.getByRole('link', { name: 'Contatos' }).click()

  await page.getByRole('button', { name: 'Importar contatos' }).click()
  const drawer = page.getByRole('dialog', { name: 'Importar contatos' })
  await drawer.getByRole('button', { name: 'Importar contatos' }).click()
  await expect(drawer.getByRole('alert')).toHaveText('Selecione ao menos um contato.')
  await drawer.getByRole('checkbox', { name: new RegExp(`Ana ${id}`) }).click()
  await drawer.getByLabel('Órgão').fill(`Prefeitura ${id}`)
  await page.getByRole('option', { name: `Prefeitura ${id}` }).click()
  await drawer.getByRole('button', { name: 'Importar contatos' }).click()
  await expect(drawer.getByText('1 contato criado.')).toBeVisible()
  await drawer.getByRole('button', { name: 'Fechar' }).first().click()
  await expect(page.getByRole('row', { name: new RegExp(`Ana ${id}`) })).toContainText(
    `Prefeitura ${id}`,
  )
  await expect(page.getByRole('row', { name: new RegExp(`Bia ${id}`) })).toHaveCount(0)

  await page.getByRole('button', { name: 'Importar contatos' }).click()
  const again = page.getByRole('dialog', { name: 'Importar contatos' })
  await expect(again.getByRole('listitem').filter({ hasText: `Ana ${id}` })).toContainText(
    'Já existe',
  )
  await expect(again.getByRole('listitem').filter({ hasText: `Bia ${id}` })).not.toContainText(
    'Já existe',
  )

  const search = again.getByRole('searchbox', { name: 'Buscar na agenda' })
  await search.fill(`CÁIO ${id}`)
  await search.press('Enter')
  await expect(again.getByRole('checkbox', { name: new RegExp(`Bia ${id}`) })).toHaveCount(0)
  await again.getByRole('checkbox', { name: 'Selecionar todos (1)' }).click()
  await search.fill(phoneOf(2))
  await expect(again.getByRole('checkbox', { name: new RegExp(`Caio ${id}`) })).toHaveCount(0)
  await again.getByRole('checkbox', { name: 'Selecionar todos (1)' }).click()
  await expect(again.getByText('2 contatos selecionados')).toBeVisible()
  await search.fill('nome que não existe')
  await expect(again.getByText('Nenhum contato encontrado.')).toBeVisible()
  await search.fill('')
  await expect(again.getByRole('checkbox', { name: new RegExp(`Caio ${id}`) })).toBeChecked()
  await again.getByRole('checkbox', { name: 'Selecionar todos (3)' }).click()
  await again.getByRole('button', { name: 'Importar contatos' }).click()
  await expect(again.getByText('2 contatos criados.')).toBeVisible()
  await expect(again.getByText(/^1 contato já existia/)).toBeVisible()
  await again.getByRole('button', { name: 'Fechar' }).first().click()
  await expect(page.getByRole('row', { name: new RegExp(`Bia ${id}`) })).toContainText('Sem órgão')
  await expect(page.getByRole('row', { name: new RegExp(`Ana ${id}`) })).toContainText(
    `Prefeitura ${id}`,
  )
})

test('importação mantém o contato da variante com nono dígito e só vincula o setor', async ({
  page,
  baseURL,
}) => {
  const first = await seedSector(baseURL!)
  const second = await seedSector(baseURL!)
  const { id } = unique()
  const eight = `8${id.slice(-7)}`
  await seedDirectory(
    baseURL!,
    [{ name: `Órgão ${id}` }],
    [
      {
        name: `Cadastrada ${id}`,
        phone: `55119${eight}`,
        organization: 0,
        sector: first.sector.id,
      },
    ],
  )
  await connectBook(baseURL!, second.sector.id, [{ name: `Agenda ${id}`, phone: `5511${eight}` }])
  await signIn(page, second.supervisor, userPassword)
  await page.getByRole('link', { name: 'Contatos' }).click()

  await page.getByRole('button', { name: 'Importar contatos' }).click()
  const drawer = page.getByRole('dialog', { name: 'Importar contatos' })
  await expect(drawer.getByText('Já existe')).toBeVisible()
  await drawer.getByRole('checkbox', { name: 'Selecionar todos (1)' }).click()
  await drawer.getByRole('button', { name: 'Importar contatos' }).click()
  await expect(drawer.getByText('0 contatos criados.')).toBeVisible()
  await drawer.getByRole('button', { name: 'Fechar' }).first().click()

  const row = page.getByRole('row', { name: new RegExp(`Cadastrada ${id}`) })
  await expect(row).toContainText(second.sector.name)
  await expect(row).toContainText(`Órgão ${id}`)
  await expect(page.getByRole('row', { name: new RegExp(`Agenda ${id}`) })).toHaveCount(0)
})

test('administrador escolhe o setor; número desconectado mostra o aviso', async ({
  page,
  baseURL,
}) => {
  const connected = await seedSector(baseURL!)
  const disconnected = await seedSector(baseURL!)
  const { id, phone } = unique()
  await connectBook(baseURL!, connected.sector.id, [{ name: `Dora ${id}`, phone }])
  await signIn(page, admin.email, admin.password)
  await page.getByRole('link', { name: 'Contatos' }).click()

  await page.getByRole('button', { name: 'Importar contatos' }).click()
  const drawer = page.getByRole('dialog', { name: 'Importar contatos' })
  await drawer.getByLabel('Setor').click()
  await page.getByRole('option', { name: disconnected.sector.name }).click()
  await expect(drawer.getByRole('alert')).toHaveText('Número desconectado. Reconecte pelo QR code.')
  await expect(drawer.getByRole('button', { name: 'Importar contatos' })).toHaveCount(0)

  await drawer.getByLabel('Setor').click()
  await page.getByRole('option', { name: connected.sector.name }).click()
  await drawer.getByRole('checkbox', { name: new RegExp(`Dora ${id}`) }).click()
  await drawer.getByRole('button', { name: 'Importar contatos' }).click()
  await expect(drawer.getByText('1 contato criado.')).toBeVisible()
})

test('contatos em páginas de 10, com escolha do tamanho, ordenação no menu e estado no endereço', async ({
  page,
  baseURL,
}) => {
  const own = await seedSector(baseURL!)
  const { id } = unique()
  const names = Array.from(
    { length: 23 },
    (_, i) => `Pessoa ${id} ${String(i + 1).padStart(2, '0')}`,
  )
  await seedDirectory(
    baseURL!,
    [{ name: `Câmara ${id}` }, { name: `Autarquia ${id}` }],
    names.map((name, i) => ({
      name,
      phone: `55${String(11 + i)}${id}`,
      organization: i === 22 ? 1 : 0,
      sector: own.sector.id,
    })),
  )
  await signIn(page, own.agent, userPassword)
  await page.goto('/contatos')
  const rows = page.getByRole('row').filter({ hasText: id })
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
  }

  await expect(rows).toHaveCount(10)
  await expect(rows.first()).toContainText(names[0])
  await expect(page.getByText('Página 1 de 3 · 23 contatos')).toBeVisible()
  await expect(sizeSelect()).toContainText('10')
  await expect(page.getByRole('columnheader', { name: 'Contato' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )

  await chooseSize(20)
  await expect(page).toHaveURL(/tamanho=20/)
  await expect(rows).toHaveCount(20)
  await expect(page.getByText('Página 1 de 2 · 23 contatos')).toBeVisible()
  await pagination.getByRole('button', { name: 'Próxima' }).click()
  await expect(page).toHaveURL(/pagina=2/)
  await expect(rows).toHaveCount(3)
  await expect(rows.last()).toContainText(names[22])
  await expect(pagination.getByRole('button', { name: 'Próxima' })).toBeDisabled()
  await page.reload()
  await expect(rows).toHaveCount(3)
  await expect(page).toHaveURL(/tamanho=20/)
  await expect(page).toHaveURL(/pagina=2/)
  await expect(sizeSelect()).toContainText('20')

  await chooseSize(10)
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(page).not.toHaveURL(/tamanho=/)
  await expect(rows).toHaveCount(10)

  await sortBy('Contato', 'Decrescente')
  await expect(page).toHaveURL(/direcao=desc/)
  await expect(rows.first()).toContainText(names[22])
  await expect(page.getByRole('columnheader', { name: 'Contato' })).toHaveAttribute(
    'aria-sort',
    'descending',
  )

  await sortBy('Órgão', 'Crescente')
  await expect(page).toHaveURL(/ordem=orgao/)
  await expect(rows.first()).toContainText(names[22])
  await expect(page.getByRole('columnheader', { name: 'Contato' })).toHaveAttribute(
    'aria-sort',
    'none',
  )

  await page.goto('/contatos?ordem=orgao&pagina=9')
  await expect(page).toHaveURL(/pagina=9/)
  await expect(rows).toHaveCount(3)
  await expect(page.getByText('Página 3 de 3 · 23 contatos')).toBeVisible()
  await expect(rows.first()).toContainText(names[19])

  await page.getByRole('button', { name: `Histórico de ${names[19]}` }).click()
  const history = page.getByRole('dialog', { name: 'Histórico' })
  await expect(history).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(history).toBeHidden()
  await page.getByRole('link', { name: 'Órgãos' }).click()
  await expect(page).toHaveURL(/\/orgaos/)
  await page.goBack()
  await expect(page).toHaveURL(/ordem=orgao/)
  await expect(page).toHaveURL(/pagina=9/)
  await expect(rows).toHaveCount(3)
  await expect(rows.first()).toContainText(names[19])

  await page.getByLabel('Buscar contatos').fill(`${id} 1`)
  await expect(page).toHaveURL(/busca=/)
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(rows).toHaveCount(10)
  await expect(page.getByText('Página 1 de 1 · 10 contatos')).toBeVisible()
  await page.reload()
  await expect(page.getByLabel('Buscar contatos')).toHaveValue(`${id} 1`)
  await expect(rows).toHaveCount(10)

  await page.goto('/contatos?ordem=inexistente&direcao=desc')
  await expect(rows.first()).toContainText(names[0])
  await expect(page.getByRole('columnheader', { name: 'Contato' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
})

test('mudar filtro em Contatos na página 2 desabilita a paginação com dados anteriores', async ({
  page,
  baseURL,
}) => {
  const own = await seedSector(baseURL!)
  const { id } = unique()
  const names = Array.from(
    { length: 23 },
    (_, i) => `Pessoa ${id} ${String(i + 1).padStart(2, '0')}`,
  )
  const [organization] = await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    names.map((name, i) => ({
      name,
      phone: `55${String(11 + i)}${id}`,
      organization: 0,
      sector: own.sector.id,
    })),
  )
  await signIn(page, own.agent, userPassword)
  await page.goto(`/contatos?busca=${id}&pagina=2`)
  const rows = page.getByRole('row').filter({ hasText: id })
  const pagination = page.getByRole('navigation', { name: 'Paginação' })
  await expect(page.getByText('Página 2 de 3 · 23 contatos')).toBeVisible()
  await expect(rows).toHaveCount(10)

  const hold = createHold()
  await page.route('**/api/contacts?**', async (route) => {
    const url = new URL(route.request().url())
    if (
      url.pathname === '/api/contacts' &&
      url.searchParams.getAll('organizationId').includes(String(organization.id)) &&
      url.searchParams.get('page') === '1'
    ) {
      hold.markRequested()
      await hold.released
    }
    await route.continue()
  })

  await page.getByRole('table').getByRole('button', { name: 'Órgão', exact: true }).click()
  await page.getByRole('searchbox', { name: 'Buscar valor de Órgão' }).fill(`Prefeitura ${id}`)
  await page.getByRole('checkbox', { name: `Prefeitura ${id} — Itu`, exact: true }).click()
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await hold.requested
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(page).toHaveURL(new RegExp(`orgao=${organization.id}`))
  await expect(page.getByText('Página 2 de 3 · 23 contatos')).toBeVisible()
  await expect(rows).toHaveCount(10)
  for (const name of ['Anterior', 'Próxima', 'Página 1', 'Página 2', 'Página 3']) {
    await expect(pagination.getByRole('button', { name, exact: true })).toBeDisabled()
  }
  await expect(page.getByRole('combobox', { name: 'Por página' })).toBeDisabled()

  hold.release()
  await expect(page.getByText('Página 1 de 3 · 23 contatos')).toBeVisible()
  const next = pagination.getByRole('button', { name: 'Próxima', exact: true })
  await expect(next).toBeEnabled()
  await next.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/pagina=2/)
  await expect(page.getByText('Página 2 de 3 · 23 contatos')).toBeVisible()
  await expect(next).toBeFocused()
})

test('a ordem escolhida em contatos e em órgãos continua a mesma depois de recarregar', async ({
  page,
  baseURL,
}) => {
  const own = await seedSector(baseURL!)
  const { id } = unique()
  await seedDirectory(
    baseURL!,
    [
      { name: `Autarquia ${id}`, municipality: 'Itu' },
      { name: `Câmara ${id}`, municipality: 'Águas de Lindóia' },
    ],
    [
      { name: `Ana ${id}`, phone: `5531${id}`, organization: 0, sector: own.sector.id },
      { name: `Bia ${id}`, phone: `5532${id}`, organization: 1, sector: own.sector.id },
    ],
  )
  await signIn(page, own.supervisor, userPassword)
  const rows = page.getByRole('row').filter({ hasText: id })

  await page.goto(`/contatos?busca=${id}`)
  await expect(rows).toHaveText([new RegExp(`Ana ${id}`), new RegExp(`Bia ${id}`)])
  await page.getByRole('table').getByRole('button', { name: 'Órgão', exact: true }).click()
  await page.getByRole('radio', { name: 'Crescente', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/ordem=orgao/)
  await expect(page.getByRole('columnheader', { name: 'Órgão' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
  await page.getByRole('table').getByRole('button', { name: 'Órgão', exact: true }).click()
  await page.getByRole('radio', { name: 'Decrescente', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/direcao=desc/)
  await expect(rows).toHaveText([new RegExp(`Bia ${id}`), new RegExp(`Ana ${id}`)])
  await page.reload()
  await expect(page.getByRole('columnheader', { name: 'Órgão' })).toHaveAttribute(
    'aria-sort',
    'descending',
  )
  await expect(rows).toHaveText([new RegExp(`Bia ${id}`), new RegExp(`Ana ${id}`)])

  await page.goto(`/orgaos?busca=${id}`)
  await expect(rows).toHaveText([new RegExp(`Autarquia ${id}`), new RegExp(`Câmara ${id}`)])
  await page.getByRole('button', { name: 'Município', exact: true }).click()
  await page.getByRole('radio', { name: 'Crescente', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/ordem=municipio/)
  await expect(rows).toHaveText([new RegExp(`Câmara ${id}`), new RegExp(`Autarquia ${id}`)])
  await page.reload()
  await expect(page.getByRole('columnheader', { name: 'Município' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
  await expect(rows).toHaveText([new RegExp(`Câmara ${id}`), new RegExp(`Autarquia ${id}`)])
})

test('busca e ordem trocadas antes do próximo redesenho ficam as duas no endereço', async ({
  page,
  baseURL,
}) => {
  const own = await seedSector(baseURL!)
  const { id } = unique()
  await seedDirectory(
    baseURL!,
    [{ name: `Câmara ${id}` }, { name: `Autarquia ${id}` }],
    [
      { name: `Maria A ${id}`, phone: `5511${id}`, organization: 0, sector: own.sector.id },
      { name: `Maria B ${id}`, phone: `5512${id}`, organization: 1, sector: own.sector.id },
      { name: `Pedro ${id}`, phone: `5513${id}`, organization: 1, sector: own.sector.id },
    ],
  )
  await signIn(page, own.agent, userPassword)
  await page.goto('/contatos')
  const rows = page.getByRole('row').filter({ hasText: id })
  await expect(rows).toHaveCount(3)
  await expect(rows.first()).toContainText(`Maria A ${id}`)

  await page.getByRole('table').getByRole('button', { name: 'Órgão', exact: true }).click()
  const search = await page.getByLabel('Buscar contatos').elementHandle()
  const sort = await page.getByRole('radio', { name: 'Crescente', exact: true }).elementHandle()
  await page.evaluate(
    ([input, radio, text]) => {
      const field = input as HTMLInputElement
      const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      setValue.call(field, text)
      field.dispatchEvent(new Event('input', { bubbles: true }))
      ;(radio as HTMLButtonElement).click()
    },
    [search, sort, `Maria`] as const,
  )

  await expect(page).toHaveURL(/busca=/)
  await expect(page).toHaveURL(/ordem=orgao/)
  await expect(page.getByLabel('Buscar contatos')).toHaveValue('Maria')
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toContainText(`Maria B ${id}`)
  await expect(page.getByRole('columnheader', { name: 'Órgão' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
})

test('reabrir o endereço com órgão restaura o filtro, mesmo sem contatos encontrados', async ({
  page,
  baseURL,
}) => {
  const own = await seedSector(baseURL!)
  const { id } = unique()
  const organizations = await seedDirectory(
    baseURL!,
    [
      { name: `Câmara ${id}`, municipality: 'Ibiúna' },
      { name: `Prefeitura ${id}`, municipality: 'Ibiúna' },
    ],
    [
      { name: `Gina ${id}`, phone: `5511${id}`, organization: 0, sector: own.sector.id },
      { name: `Hugo ${id}`, phone: `5521${id}`, organization: 1, sector: own.sector.id },
    ],
  )
  const cityHallId = organizations[1].id
  await signIn(page, own.agent, userPassword)
  const rows = page.getByRole('row').filter({ hasText: id })
  const organizationTag = page.locator('[data-filter-tag="orgao"]')

  await page.goto(`/contatos?orgao=${cityHallId}&busca=${encodeURIComponent(`${id} ninguém`)}`)
  await expect(page.getByText('Nenhum contato encontrado')).toBeVisible()
  await expect(organizationTag).toContainText(`Prefeitura ${id} — Ibiúna`)

  await page.goto(`/contatos?orgao=${cityHallId}&busca=${id}`)
  await expect(organizationTag).toContainText(`Prefeitura ${id} — Ibiúna`)
  await page.getByRole('table').getByRole('button', { name: 'Órgão', exact: true }).click()
  await page.getByRole('searchbox', { name: 'Buscar valor de Município' }).fill('ibiuna')
  await page.getByRole('checkbox', { name: 'Ibiúna', exact: true }).click()
  await expect(
    page.getByRole('checkbox', { name: `Prefeitura ${id} — Ibiúna`, exact: true }),
  ).toHaveAttribute('aria-checked', 'true')
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect(page).toHaveURL(/municipio=/)
  await expect(page).toHaveURL(new RegExp(`orgao=${cityHallId}`))
  await expect(organizationTag).toContainText(`Prefeitura ${id} — Ibiúna`)
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Hugo ${id}`)
})

test('10 por página, escolha do tamanho, ordenação pelo menu e endereço restaurado', async ({
  page,
  baseURL,
}) => {
  const own = await seedSector(baseURL!)
  const { id } = unique()
  const names = Array.from(
    { length: 23 },
    (_, i) => `Órgão ${id} n${String(i + 1).padStart(2, '0')}`,
  )
  await seedDirectory(
    baseURL!,
    names.map((name, i) => ({ name, municipality: i === 22 ? 'Águas de Lindóia' : 'Itu' })),
    [],
  )
  await signIn(page, own.supervisor, userPassword)
  await page.goto(`/orgaos?busca=${id}`)
  const rows = page.getByRole('row').filter({ hasText: id })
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

  await expect(rows).toHaveCount(10)
  await expect(rows.first()).toContainText(names[0])
  await expect(page.getByText('Página 1 de 3 · 23 órgãos')).toBeVisible()
  await expect(sizeSelect()).toContainText('10')
  await expect(page.getByRole('columnheader', { name: 'Órgão' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )

  await chooseSize(20)
  await expect(page).toHaveURL(/tamanho=20/)
  await expect(rows).toHaveCount(20)
  await expect(page.getByText('Página 1 de 2 · 23 órgãos')).toBeVisible()
  await pagination.getByRole('button', { name: 'Próxima' }).click()
  await expect(page).toHaveURL(/pagina=2/)
  await expect(rows).toHaveCount(3)
  await expect(rows.last()).toContainText(names[22])
  await expect(pagination.getByRole('button', { name: 'Próxima' })).toBeDisabled()
  await page.reload()
  await expect(page).toHaveURL(/tamanho=20/)
  await expect(page).toHaveURL(/pagina=2/)
  await expect(rows).toHaveCount(3)

  await chooseSize(50)
  await expect(page).toHaveURL(/tamanho=50/)
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(rows).toHaveCount(23)
  await expect(page.getByText('Página 1 de 1 · 23 órgãos')).toBeVisible()
  await chooseSize(100)
  await expect(page).toHaveURL(/tamanho=100/)
  await expect(rows).toHaveCount(23)
  await chooseSize(10)
  await expect(page).not.toHaveURL(/tamanho=/)
  await expect(rows).toHaveCount(10)

  await page.getByRole('table').getByRole('button', { name: 'Órgão', exact: true }).click()
  await expect(page.getByRole('radio', { name: 'Crescente', exact: true })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await page.getByRole('radio', { name: 'Decrescente', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/direcao=desc/)
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(rows.first()).toContainText(names[22])
  await expect(page.getByRole('columnheader', { name: 'Órgão' })).toHaveAttribute(
    'aria-sort',
    'descending',
  )

  await sortBy('Município', 'Crescente')
  await expect(page).toHaveURL(/ordem=municipio/)
  await expect(page).not.toHaveURL(/direcao=/)
  await expect(rows.first()).toContainText(names[22])
  await expect(page.getByRole('columnheader', { name: 'Órgão' })).toHaveAttribute(
    'aria-sort',
    'none',
  )

  await page.goto(`/orgaos?busca=${id}&ordem=municipio&pagina=9`)
  await expect(page).toHaveURL(/pagina=9/)
  await expect(rows).toHaveCount(3)
  await expect(page.getByText('Página 3 de 3 · 23 órgãos')).toBeVisible()

  await page.getByRole('link', { name: 'Contatos' }).click()
  await expect(page).toHaveURL(/\/contatos/)
  await page.goBack()
  await expect(page).toHaveURL(/ordem=municipio/)
  await expect(page).toHaveURL(/pagina=9/)
  await expect(page.getByLabel('Buscar órgãos')).toHaveValue(id)
  await expect(rows).toHaveCount(3)

  await page.getByLabel('Buscar órgãos').fill(`${id} n1`)
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(rows).toHaveCount(10)
  await expect(page.getByText('Página 1 de 1 · 10 órgãos')).toBeVisible()

  await page.goto(`/orgaos?busca=${id}&ordem=inexistente&direcao=desc`)
  await expect(rows.first()).toContainText(names[0])
  await expect(page.getByRole('columnheader', { name: 'Órgão' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
})

test('mudar filtro em Órgãos na página 2 desabilita a paginação com dados anteriores', async ({
  page,
  baseURL,
}) => {
  const own = await seedSector(baseURL!)
  const { id } = unique()
  const names = Array.from(
    { length: 23 },
    (_, i) => `Órgão ${id} n${String(i + 1).padStart(2, '0')}`,
  )
  await seedDirectory(
    baseURL!,
    names.map((name) => ({ name })),
    [],
  )
  await signIn(page, own.supervisor, userPassword)
  await page.goto(`/orgaos?busca=${id}&pagina=2`)
  const rows = page.getByRole('row').filter({ hasText: id })
  const pagination = page.getByRole('navigation', { name: 'Paginação' })
  await expect(page.getByText('Página 2 de 3 · 23 órgãos')).toBeVisible()
  await expect(rows).toHaveCount(10)

  const hold = createHold()
  await page.route('**/api/organizations?**', async (route) => {
    const url = new URL(route.request().url())
    if (
      url.pathname === '/api/organizations' &&
      url.searchParams.get('name') === id &&
      url.searchParams.get('page') === '1'
    ) {
      hold.markRequested()
      await hold.released
    }
    await route.continue()
  })

  await openColumnFilter(page, 'Órgão')
  await page.getByLabel('Contém', { exact: true }).fill(id)
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await hold.requested
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(page).toHaveURL(new RegExp(`nome=${id}`))
  await expect(page.getByText('Página 2 de 3 · 23 órgãos')).toBeVisible()
  await expect(rows).toHaveCount(10)
  for (const name of ['Anterior', 'Próxima', 'Página 1', 'Página 2', 'Página 3']) {
    await expect(pagination.getByRole('button', { name, exact: true })).toBeDisabled()
  }
  await expect(page.getByRole('combobox', { name: 'Por página' })).toBeDisabled()

  hold.release()
  await expect(page.getByText('Página 1 de 3 · 23 órgãos')).toBeVisible()
  const next = pagination.getByRole('button', { name: 'Próxima', exact: true })
  await expect(next).toBeEnabled()
  await next.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/pagina=2/)
  await expect(page.getByText('Página 2 de 3 · 23 órgãos')).toBeVisible()
  await expect(next).toBeFocused()
})

test('teclado mantém o foco em Próxima, Anterior e nos números ao trocar de página', async ({
  page,
  baseURL,
}) => {
  const own = await seedSector(baseURL!)
  const { id } = unique()
  const names = Array.from(
    { length: 23 },
    (_, i) => `Órgão ${id} n${String(i + 1).padStart(2, '0')}`,
  )
  await seedDirectory(
    baseURL!,
    names.map((name) => ({ name })),
    [],
  )
  await signIn(page, own.supervisor, userPassword)
  await page.goto(`/orgaos?busca=${id}`)
  const pagination = page.getByRole('navigation', { name: 'Paginação' })
  const next = pagination.getByRole('button', { name: 'Próxima', exact: true })
  const previous = pagination.getByRole('button', { name: 'Anterior', exact: true })
  await expect(page.getByText('Página 1 de 3 · 23 órgãos')).toBeVisible()
  await expect(previous).toBeDisabled()
  await expect(previous).toHaveAttribute('disabled', '')
  const pageOne = pagination.getByRole('button', { name: 'Página 1', exact: true })
  await pageOne.focus()
  await page.keyboard.press('Shift+Tab')
  await expect(page.getByRole('combobox', { name: 'Por página' })).toBeFocused()

  await next.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/pagina=2/)
  await expect(page.getByText('Página 2 de 3 · 23 órgãos')).toBeVisible()
  await expect(next).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/pagina=3/)
  await expect(page.getByText('Página 3 de 3 · 23 órgãos')).toBeVisible()
  await expect(next).toBeDisabled()
  await expect(next).toHaveAttribute('disabled', '')
  await expect(next).not.toBeFocused()

  await previous.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/pagina=2/)
  await expect(page.getByText('Página 2 de 3 · 23 órgãos')).toBeVisible()
  await expect(previous).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(page.getByText('Página 1 de 3 · 23 órgãos')).toBeVisible()
  await expect(previous).toBeDisabled()
  await expect(previous).not.toBeFocused()

  const pageTwo = pagination.getByRole('button', { name: 'Página 2', exact: true })
  await pageTwo.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/pagina=2/)
  await expect(page.getByText('Página 2 de 3 · 23 órgãos')).toBeVisible()
  await expect(pageTwo).toBeFocused()
})

test('trocar só de página não desabilita a paginação enquanto a resposta fica retida', async ({
  page,
  baseURL,
}) => {
  const own = await seedSector(baseURL!)
  const { id } = unique()
  const names = Array.from(
    { length: 23 },
    (_, i) => `Órgão ${id} n${String(i + 1).padStart(2, '0')}`,
  )
  await seedDirectory(
    baseURL!,
    names.map((name) => ({ name })),
    [],
  )
  await signIn(page, own.supervisor, userPassword)
  await page.goto(`/orgaos?busca=${id}`)
  const rows = page.getByRole('row').filter({ hasText: id })
  const pagination = page.getByRole('navigation', { name: 'Paginação' })
  const next = pagination.getByRole('button', { name: 'Próxima', exact: true })
  const previous = pagination.getByRole('button', { name: 'Anterior', exact: true })
  const pageTwo = pagination.getByRole('button', { name: 'Página 2', exact: true })
  const pageThree = pagination.getByRole('button', { name: 'Página 3', exact: true })
  const sizeSelect = page.getByRole('combobox', { name: 'Por página' })
  await expect(rows).toHaveCount(10)
  await expect(page.getByText('Página 1 de 3 · 23 órgãos')).toBeVisible()

  const hold = createHold()
  await page.route('**/api/organizations?**', async (route) => {
    const url = new URL(route.request().url())
    if (
      url.pathname === '/api/organizations' &&
      url.searchParams.get('q') === id &&
      url.searchParams.get('page') === '2'
    ) {
      hold.markRequested()
      await hold.released
    }
    await route.continue()
  })

  await next.focus()
  await page.keyboard.press('Enter')
  await hold.requested
  await expect(page).toHaveURL(/pagina=2/)
  await expect(page.getByText('Página 1 de 3 · 23 órgãos')).toBeVisible()
  await expect(rows).toHaveCount(10)
  await expect(rows.first()).toContainText(names[0])
  await expect(previous).toBeDisabled()
  await expect(next).toBeEnabled()
  await expect(next).toBeFocused()
  await expect(pageTwo).toBeEnabled()
  await expect(pageThree).toBeEnabled()
  await expect(sizeSelect).toBeEnabled()

  await pageThree.click()
  await expect(page).toHaveURL(/pagina=3/)
  await expect(page.getByText('Página 3 de 3 · 23 órgãos')).toBeVisible()
  await expect(rows).toHaveCount(3)
  await expect(rows.first()).toContainText(names[20])
  const pageTwoResponse = page.waitForResponse((response) => {
    const url = new URL(response.url())
    return (
      url.pathname === '/api/organizations' &&
      url.searchParams.get('q') === id &&
      url.searchParams.get('page') === '2'
    )
  })
  hold.release()
  await pageTwoResponse
  await expect(page).toHaveURL(/pagina=3/)
  await expect(page.getByText('Página 3 de 3 · 23 órgãos')).toBeVisible()
})

for (const { label, mobile } of [
  { label: 'computador', mobile: false },
  { label: 'celular', mobile: true },
]) {
  test(`Por página mantém o foco e fica bloqueado durante a resposta retida no ${label}`, async ({
    page,
    baseURL,
  }) => {
    const own = await seedSector(baseURL!)
    const { id } = unique()
    const names = Array.from(
      { length: 23 },
      (_, i) => `Órgão ${id} n${String(i + 1).padStart(2, '0')}`,
    )
    await seedDirectory(
      baseURL!,
      names.map((name) => ({ name })),
      [],
    )
    if (mobile) {
      await page.setViewportSize({ width: 390, height: 844 })
    }
    await signIn(page, own.supervisor, userPassword)
    await page.goto(`/orgaos?busca=${id}`)
    const rows = page.getByRole('row').filter({ hasText: id })
    const pagination = page.getByRole('navigation', { name: 'Paginação' })
    const previous = pagination.getByRole('button', { name: 'Anterior', exact: true })
    const sizeSelect = page.getByRole('combobox', { name: 'Por página' })
    await expect(rows).toHaveCount(10)
    await expect(page.getByText('Página 1 de 3 · 23 órgãos')).toBeVisible()

    const hold = createHold()
    await page.route('**/api/organizations?**', async (route) => {
      const url = new URL(route.request().url())
      if (
        url.pathname === '/api/organizations' &&
        url.searchParams.get('q') === id &&
        url.searchParams.get('pageSize') === '20'
      ) {
        hold.markRequested()
        await hold.released
      }
      await route.continue()
    })

    await sizeSelect.focus()
    await page.keyboard.press('Enter')
    await page.getByRole('option', { name: '20', exact: true }).waitFor()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await hold.requested
    await expect(page).toHaveURL(/tamanho=20/)
    await expect(rows).toHaveCount(10)
    await expect(sizeSelect).toBeFocused()
    await expect(sizeSelect).toHaveAttribute('aria-disabled', 'true')
    await expect(previous).toBeDisabled()
    await expect(previous).toHaveAttribute('disabled', '')
    await expect(previous).not.toHaveAttribute('aria-disabled', 'true')
    await expect(page.getByRole('option')).toHaveCount(0)

    await page.keyboard.press('Enter')
    await expect(page.getByRole('option')).toHaveCount(0)
    await expect(sizeSelect).toBeFocused()
    await page.keyboard.press('Space')
    await expect(page.getByRole('option')).toHaveCount(0)
    await expect(sizeSelect).toBeFocused()
    await page.keyboard.press('ArrowDown')
    await expect(page).toHaveURL(/tamanho=20/)
    await expect(sizeSelect).toContainText('20')
    await expect(sizeSelect).toBeFocused()
    await sizeSelect.click({ force: true })
    await expect(page.getByRole('option')).toHaveCount(0)
    await expect(sizeSelect).toBeFocused()
    await expect(page).toHaveURL(/tamanho=20/)

    const response = page.waitForResponse((resp) => {
      const url = new URL(resp.url())
      return (
        url.pathname === '/api/organizations' &&
        url.searchParams.get('q') === id &&
        url.searchParams.get('pageSize') === '20'
      )
    })
    hold.release()
    await response
    await expect(rows).toHaveCount(20)
    await expect(page.getByText('Página 1 de 2 · 23 órgãos')).toBeVisible()
    await expect(sizeSelect).toBeFocused()
    await expect(sizeSelect).not.toHaveAttribute('aria-disabled', 'true')
    await page.keyboard.press('Tab')
    await expect(pagination.getByRole('button', { name: 'Página 1', exact: true })).toBeFocused()
  })
}

test('falha transitória na troca de página mantém foco em Próxima, limites fora do Tab e bloqueio', async ({
  page,
  baseURL,
}) => {
  const own = await seedSector(baseURL!)
  const { id } = unique()
  const names = Array.from(
    { length: 45 },
    (_, i) => `Órgão ${id} n${String(i + 1).padStart(2, '0')}`,
  )
  await seedDirectory(
    baseURL!,
    names.map((name) => ({ name })),
    [],
  )
  await signIn(page, own.supervisor, userPassword)
  await page.goto(`/orgaos?busca=${id}`)
  const rows = page.getByRole('row').filter({ hasText: id })
  const pagination = page.getByRole('navigation', { name: 'Paginação' })
  const next = pagination.getByRole('button', { name: 'Próxima', exact: true })
  const previous = pagination.getByRole('button', { name: 'Anterior', exact: true })
  const pageOne = pagination.getByRole('button', { name: 'Página 1', exact: true })
  const sizeSelect = page.getByRole('combobox', { name: 'Por página' })
  await expect(page.getByText('Página 1 de 5 · 45 órgãos')).toBeVisible()
  await expect(rows).toHaveCount(10)

  let attempts = 0
  const retryHold = createHold()
  await page.route('**/api/organizations?**', async (route) => {
    const url = new URL(route.request().url())
    if (
      url.pathname === '/api/organizations' &&
      url.searchParams.get('q') === id &&
      url.searchParams.get('page') === '2'
    ) {
      attempts += 1
      if (attempts === 1) {
        await route.fulfill({ status: 500, json: { error: 'Falha transitória.' } })
        return
      }
      if (attempts === 2) {
        retryHold.markRequested()
        await retryHold.released
      }
    }
    await route.continue()
  })

  const firstFailure = page.waitForResponse((response) => {
    const url = new URL(response.url())
    return (
      url.pathname === '/api/organizations' &&
      url.searchParams.get('q') === id &&
      url.searchParams.get('page') === '2' &&
      response.status() === 500
    )
  })
  await next.focus()
  await expect(next).toBeFocused()
  await page.keyboard.press('Enter')
  await firstFailure
  await retryHold.requested
  await expect(page).toHaveURL(/pagina=2/)
  await expect(page.getByText('Página 1 de 5 · 45 órgãos')).toBeVisible()
  await expect(rows).toHaveCount(10)
  await expect(next).toBeDisabled()
  await expect(next).toBeFocused()
  await expect(previous).toBeDisabled()
  await expect(previous).toHaveAttribute('disabled', '')
  await expect(previous).not.toHaveAttribute('aria-disabled', 'true')
  await pageOne.focus()
  await page.keyboard.press('Shift+Tab')
  await expect(sizeSelect).toBeFocused()
  await next.focus()
  await expect(next).toBeFocused()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Space')
  await expect(page).toHaveURL(/pagina=2/)
  await expect(attempts).toBe(2)
  await next.click({ force: true })
  await expect(page).toHaveURL(/pagina=2/)
  await expect(attempts).toBe(2)
  await next.focus()
  await expect(next).toBeFocused()

  const response = page.waitForResponse((resp) => {
    const url = new URL(resp.url())
    return (
      url.pathname === '/api/organizations' &&
      url.searchParams.get('q') === id &&
      url.searchParams.get('page') === '2' &&
      resp.status() === 200
    )
  })
  retryHold.release()
  await response
  await expect(page.getByText('Página 2 de 5 · 45 órgãos')).toBeVisible()
  await expect(rows).toHaveCount(10)
  await expect(next).toBeEnabled()
  await expect(next).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/pagina=3/)
  await expect(page.getByText('Página 3 de 5 · 45 órgãos')).toBeVisible()
  await expect(next).toBeFocused()
})

test('Órgãos filtram por nome, CNPJ e municípios, com etiquetas e Limpar filtros', async ({
  page,
  baseURL,
}) => {
  const own = await seedSector(baseURL!)
  const { id } = unique()
  const numeric = uniqueCnpj()
  const alpha = uniqueCnpj(true)
  const other = uniqueCnpj()
  const organizations = await seedDirectory(
    baseURL!,
    [
      { name: `Câmara ${id}`, cnpj: numeric, municipality: 'Itu' },
      { name: `Prefeitura ${id}`, cnpj: alpha, municipality: 'Itu' },
      { name: `Escola ${id}`, cnpj: other, municipality: 'Salto' },
      { name: `Fundo ${id}`, municipality: 'Peruíbe' },
      { name: `Conselho ${id}`, municipality: 'Salto' },
    ],
    [],
  )
  const ituId = organizations[0].municipality.id
  const saltoId = organizations[2].municipality.id
  await signIn(page, own.supervisor, userPassword)
  await page.goto(`/orgaos?busca=${id}`)
  const rows = page.getByRole('row').filter({ hasText: id })
  const column = (name: string) =>
    page.getByRole('table').getByRole('button', { name, exact: true })
  const apply = () => page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  const search = page.getByRole('searchbox', { name: 'Buscar órgãos' })

  await expect(rows).toHaveCount(5)

  await openColumnFilter(page, 'Órgão')
  await page.getByLabel('Contém', { exact: true }).fill(`CAMARA ${id}`)
  await apply()
  await expect(page).toHaveURL(/nome=CAMARA/)
  await expect(page).toHaveURL(new RegExp(`busca=${id}`))
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Câmara ${id}`)
  await expect(column('Órgão')).toHaveAttribute('data-filtered', 'true')
  await expect(column('Órgão')).toHaveClass(/bg-accent-soft/)
  await expect(page.getByText(`Órgão: CAMARA ${id}`)).toBeVisible()

  await openColumnFilter(page, 'CNPJ')
  await page.getByLabel('Contém', { exact: true }).fill(alpha.slice(0, 6).toLowerCase())
  await apply()
  await expect(page).toHaveURL(/cnpj=/)
  await expect(rows).toHaveCount(0)
  await expect(page.getByText('Nenhum órgão encontrado.')).toBeVisible()
  await expect(column('Órgão')).toBeVisible()
  await expect(column('CNPJ')).toBeVisible()
  await page.getByRole('button', { name: 'Remover filtro CNPJ' }).click()
  await expect(page).not.toHaveURL(/cnpj=/)
  await expect(rows).toHaveCount(1)

  await page.getByRole('button', { name: 'Remover filtro Órgão' }).click()
  await expect(page).not.toHaveURL(/nome=/)
  await expect(rows).toHaveCount(5)

  await openColumnFilter(page, 'CNPJ')
  await page.getByLabel('Contém', { exact: true }).fill(alpha.slice(0, 6).toLowerCase())
  await apply()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Prefeitura ${id}`)
  await expect(page.getByText(`CNPJ: ${alpha.slice(0, 6).toLowerCase()}`)).toBeVisible()
  await page.getByRole('button', { name: 'Remover filtro CNPJ' }).click()
  await expect(rows).toHaveCount(5)

  await openColumnFilter(page, 'Município')
  const municipalitySearch = page.getByRole('searchbox', {
    name: 'Buscar valor de Município',
  })
  await municipalitySearch.fill('itu')
  await expect(page.getByRole('checkbox', { name: 'Salto', exact: true })).toHaveCount(0)
  await page.getByRole('checkbox', { name: 'Itu', exact: true }).click()
  await municipalitySearch.fill('salto')
  await page.getByRole('checkbox', { name: 'Salto', exact: true }).click()
  await apply()
  await expect(page).toHaveURL(new RegExp(`municipio=${ituId}%2C${saltoId}`))
  await expect(rows).toHaveCount(4)
  await expect(page.getByText('Município: Itu, Salto')).toBeVisible()

  await openColumnFilter(page, 'Órgão')
  await page.getByLabel('Contém', { exact: true }).fill('escola')
  await apply()
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Escola ${id}`)
  await expect(page.locator('[data-filter-tag]')).toHaveCount(2)

  await search.fill('nenhum')
  await expect(page.getByText('Nenhum órgão encontrado.')).toBeVisible()
  await expect(column('Órgão')).toBeVisible()
  await search.fill(id)
  await expect(rows).toHaveCount(1)

  await page.getByRole('button', { name: 'Remover filtro Órgão' }).click()
  await expect(rows).toHaveCount(4)
  await openColumnFilter(page, 'Município')
  await page.getByRole('button', { name: 'Limpar', exact: true }).click()
  await expect(page).not.toHaveURL(/municipio=/)
  await expect(rows).toHaveCount(5)

  await openColumnFilter(page, 'Município')
  await municipalitySearch.fill('salto')
  await page.getByRole('checkbox', { name: 'Salto', exact: true }).click()
  await apply()
  await expect(rows).toHaveCount(2)
  await page.getByRole('button', { name: 'Limpar filtros' }).click()
  await expect(page).not.toHaveURL(/nome=|cnpj=|municipio=|busca=/)
  await expect(page.getByRole('button', { name: /^Remover filtro/ })).toHaveCount(0)
  await expect(column('Município')).toHaveAttribute('data-filtered', 'false')

  await page.goto(
    `/orgaos?busca=${id}&municipio=${ituId}&nome=camara&ordem=municipio&tamanho=20&pagina=1`,
  )
  await expect(page.getByLabel('Buscar órgãos')).toHaveValue(id)
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Câmara ${id}`)
  await expect(page.getByText('Município: Itu')).toBeVisible()
  await expect(page.getByText(/Órgão: camara/)).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Município' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )
  await expect(page.getByRole('combobox', { name: 'Por página' })).toContainText('20')
  await page.reload()
  await expect(rows).toHaveCount(1)
  await expect(page.getByText('Município: Itu')).toBeVisible()
})

test('a etiqueta de município mostra esqueleto enquanto a lista carrega em vez de mostrar o número', async ({
  page,
  baseURL,
}) => {
  const own = await seedSector(baseURL!)
  const { id } = unique()
  const organizations = await seedDirectory(
    baseURL!,
    [{ name: `Câmara ${id}`, municipality: 'Itu' }],
    [],
  )
  const ituId = organizations[0].municipality.id
  await signIn(page, own.supervisor, userPassword)
  const holdMunicipalities = async () => {
    let release = () => {}
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    let requested = () => {}
    const waiting = new Promise<void>((resolve) => {
      requested = resolve
    })
    await page.route('**/api/organizations/municipalities', async (route) => {
      requested()
      await gate
      await route.continue()
    })
    return { release, waiting }
  }

  const first = await holdMunicipalities()
  await page.goto(`/orgaos?busca=${id}&municipio=${ituId}`)
  await first.waiting
  await expect(page.getByRole('row').filter({ hasText: id })).toHaveCount(1)
  const organizationTag = page.locator('[data-filter-tag="municipio"]')
  await expect(organizationTag).toBeVisible()
  await expect(organizationTag).toContainText('Município:')
  await expect(organizationTag.locator('[data-slot="skeleton"]')).toHaveCount(1)
  await expect(organizationTag).not.toContainText(`#${ituId}`)
  expect((await organizationTag.textContent())?.trim()).toBe('Município:')
  await expect(page.getByRole('button', { name: 'Remover filtro Município' })).toBeVisible()
  const loadingBox = await organizationTag.boundingBox()
  first.release()
  await expect(organizationTag).toContainText('Município: Itu')
  await expect(organizationTag.locator('[data-slot="skeleton"]')).toHaveCount(0)
  const loadedBox = await organizationTag.boundingBox()
  expect(Math.abs(loadedBox!.height - loadingBox!.height)).toBeLessThan(0.5)

  await page.unroute('**/api/organizations/municipalities')
  const second = await holdMunicipalities()
  await page.goto(`/contatos?busca=${id}&municipio=${ituId}`)
  await second.waiting
  const contactTag = page.locator('[data-filter-tag="municipio"]')
  await expect(contactTag).toBeVisible()
  await expect(contactTag).toContainText('Município:')
  await expect(contactTag.locator('[data-slot="skeleton"]')).toHaveCount(1)
  await expect(contactTag).not.toContainText(`#${ituId}`)
  expect((await contactTag.textContent())?.trim()).toBe('Município:')
  second.release()
  await expect(contactTag).toContainText('Município: Itu')
  await expect(contactTag.locator('[data-slot="skeleton"]')).toHaveCount(0)
})

test('no celular o botão Filtros abre os mesmos filtros e a ordenação em Órgãos', async ({
  page,
  baseURL,
}) => {
  const own = await seedSector(baseURL!)
  const { id } = unique()
  await seedDirectory(
    baseURL!,
    [
      { name: `Câmara ${id}`, municipality: 'Itu' },
      { name: `Prefeitura ${id}`, municipality: 'Itu' },
      { name: `Escola ${id}`, municipality: 'Salto' },
      { name: `Fundo ${id}`, municipality: 'Peruíbe' },
      { name: `Conselho ${id}`, municipality: 'Salto' },
    ],
    [],
  )
  await signIn(page, own.supervisor, userPassword)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/orgaos?busca=${id}`)
  const rows = page.getByRole('row').filter({ hasText: id })
  await expect(rows).toHaveCount(5)
  await expect(page.getByRole('button', { name: /^Filtros/ })).toHaveAccessibleName('Filtros')

  await page.getByRole('button', { name: /^Filtros/ }).click()
  const dialog = page.getByRole('dialog', { name: 'Filtros' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText('Nenhum filtro ativo')).toBeVisible()
  await dialog.getByRole('combobox', { name: 'Ordenar por' }).click()
  await page.getByRole('option', { name: 'Município' }).click()
  await dialog.getByRole('button', { name: 'Ordem crescente' }).click()
  await dialog.getByRole('button', { name: 'Aplicar' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page).toHaveURL(/ordem=municipio/)
  await expect(page).toHaveURL(/direcao=desc/)
  await expect(rows.first()).toContainText(`Escola ${id}`)

  await page.getByRole('button', { name: /^Filtros/ }).click()
  const panel = page.getByRole('dialog', { name: 'Filtros' })
  await panel.getByRole('button', { name: 'Órgão', exact: true }).click()
  await panel.getByLabel('Contém', { exact: true }).fill(`camara ${id}`)
  await panel.getByRole('button', { name: 'Aplicar' }).click()
  await expect(panel).toHaveCount(0)
  await expect(page).toHaveURL(/nome=/)
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Câmara ${id}`)
  await expect(page.getByRole('button', { name: /^Filtros/ })).toHaveAccessibleName(
    'Filtros, 1 ativo',
  )
  await expect(page.getByText(`Órgão: camara ${id}`)).toBeVisible()

  await page.getByRole('button', { name: 'Remover filtro Órgão' }).click()
  await expect(rows).toHaveCount(5)
  await expect(page.getByRole('button', { name: /^Filtros/ })).toHaveAccessibleName('Filtros')
})

async function openOrganizationPicker(page: Page, baseURL: string) {
  const own = await seedSector(baseURL)
  const { id } = unique()
  const names = Array.from(
    { length: 23 },
    (_, i) => `Órgão ${id} n${String(i + 1).padStart(2, '0')}`,
  )
  await seedDirectory(
    baseURL,
    names.map((name) => ({ name })),
    [],
  )
  await signIn(page, own.agent, userPassword)
  await page.goto('/contatos')
  await page.getByRole('button', { name: 'Novo contato' }).click()
  const dialog = page.getByRole('dialog', { name: 'Novo contato' })
  const picker = dialog.getByRole('combobox', { name: 'Órgão' })
  return { id, names, picker, dialog }
}

test('o seletor de órgão carrega o resto da lista ao chegar no fim e avisa quantos faltam', async ({
  page,
  baseURL,
}) => {
  const { id, names, picker } = await openOrganizationPicker(page, baseURL!)
  const options = page.getByRole('option').filter({ hasText: id })
  const footer = page.getByText('Mostrando 20 de 23 órgãos')

  await picker.fill(id)
  await expect(options).toHaveCount(20)
  await expect(footer).toBeVisible()
  await expect(page.getByText('Digite para refinar a busca')).toHaveCount(0)

  await page.getByRole('listbox').evaluate((list) => list.scrollTo({ top: list.scrollHeight }))
  await expect(options).toHaveCount(23)
  await expect(page.getByRole('option', { name: new RegExp(names[22]) })).toBeVisible()
  await expect(page.getByText(/Mostrando \d+ de/)).toBeHidden()

  await picker.fill(`${id} n0`)
  await expect(options).toHaveCount(9)
  await expect(page.getByText(/Mostrando \d+ de/)).toBeHidden()
  await picker.fill(id)
  await expect(options).toHaveCount(20)
  await expect(footer).toBeVisible()
  expect(await page.getByRole('listbox').evaluate((list) => list.scrollTop)).toBe(0)
})

test('o seletor de órgão carrega a próxima página pelo teclado', async ({ page, baseURL }) => {
  const { id, picker } = await openOrganizationPicker(page, baseURL!)
  const options = page.getByRole('option').filter({ hasText: id })

  await picker.fill(id)
  await expect(options).toHaveCount(20)

  for (let i = 0; i < 20; i++) {
    await picker.press('ArrowDown')
  }
  await expect(options).toHaveCount(23)
  await expect(page.getByText(/Mostrando \d+ de/)).toBeHidden()
})

test('o seletor do cadastro recomeça na página 1 mesmo com o filtro já na segunda', async ({
  page,
  baseURL,
}) => {
  const { id, picker, dialog } = await openOrganizationPicker(page, baseURL!)

  await picker.click()
  const options = page.getByRole('option')
  await expect(options).toHaveCount(20)
  await page.getByRole('listbox').evaluate((list) => list.scrollTo({ top: list.scrollHeight }))
  await expect.poll(() => options.count()).toBeGreaterThan(20)
  await page.keyboard.press('Escape')

  await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(dialog).toBeHidden()
  await page.getByRole('button', { name: 'Novo contato' }).click()
  const reopened = page.getByRole('dialog', { name: 'Novo contato' })
  const field = reopened.getByLabel('Órgão')
  await field.fill(id)
  await expect(page.getByRole('option').filter({ hasText: id })).toHaveCount(20)
  await field.fill('')
  await expect(page.getByRole('option')).toHaveCount(20)
  await expect(page.getByText(/Mostrando 20 de \d+ órgãos/)).toBeVisible()
})

test('supervisor grava, troca e limpa o Código no legado do órgão', async ({ page, baseURL }) => {
  const { supervisor } = await seedSector(baseURL!)
  const { id } = unique()
  const name = `Prefeitura ${id}`

  await signIn(page, supervisor, userPassword)
  await page.goto('/orgaos')

  await page.getByRole('button', { name: 'Novo órgão' }).click()
  const drawer = page.getByRole('dialog', { name: 'Novo órgão' })
  await expect(
    drawer.getByText('Opcional. Código do órgão no legado; o robô preenche o campo Cliente.'),
  ).toBeVisible()
  await drawer.getByLabel('Nome').fill(name)
  await chooseMunicipality(page, drawer, 'Itu', 'Itu')
  await drawer.getByLabel('Código no legado').fill('  1024  ')
  await drawer.getByRole('button', { name: 'Cadastrar órgão' }).click()
  await expect(drawer).toBeHidden()

  const search = page.getByLabel('Buscar órgãos')
  await search.fill(id)
  const row = page.getByRole('row', { name: new RegExp(name) })
  await expect(row).toContainText('No legado: 1024')

  await page.getByRole('button', { name: `Editar ${name}` }).click()
  const edit = page.getByRole('dialog', { name: 'Editar órgão' })
  await expect(edit.getByLabel('Código no legado')).toHaveValue('1024')
  await edit.getByLabel('Código no legado').fill('   ')
  await edit.getByRole('button', { name: 'Salvar' }).click()
  await expect(edit.getByRole('alert')).toHaveText('O Código no legado não pode ficar em branco.')
  await edit.getByLabel('Código no legado').fill('2048')
  await edit.getByRole('button', { name: 'Salvar' }).click()
  await expect(edit).toBeHidden()
  await expect(row).toContainText('No legado: 2048')

  await page.getByRole('button', { name: `Editar ${name}` }).click()
  await expect(edit.getByLabel('Código no legado')).toHaveValue('2048')
  await edit.getByLabel('Código no legado').fill('')
  await edit.getByRole('button', { name: 'Salvar' }).click()
  await expect(edit).toBeHidden()
  await expect(row).not.toContainText('No legado')
})

async function expectNoHorizontalScroll(page: Page, selector?: string) {
  const overflow = await page.evaluate((target) => {
    const element = target ? document.querySelector(target) : document.documentElement
    if (!element) return Number.NaN
    return element.scrollWidth - element.clientWidth
  }, selector)
  expect(overflow).toBeLessThanOrEqual(0)
}

test('a lista de contatos cabe na largura do computador, com o órgão e as três ações à vista', async ({
  page,
  baseURL,
}) => {
  const { agent, sector } = await seedSector(baseURL!)
  const { id } = unique()
  const cnpj = uniqueCnpj()
  const longName = `Maria Aparecida Oliveira de Souza ${id}`
  const longOrganization = `Instituto de Previdência dos Servidores Públicos Municipais de Itupeva ${id}`
  await seedDirectory(
    baseURL!,
    [
      { name: longOrganization, cnpj, municipality: 'Itupeva' },
      { name: `Câmara ${id}`, municipality: 'Salto' },
    ],
    [
      { name: longName, phone: `5511${id}`, organization: 0, sector: sector.id },
      { name: `João ${id}`, phone: `5521${id}`, organization: 1, sector: sector.id },
    ],
  )

  await page.setViewportSize({ width: 1440, height: 900 })
  await signIn(page, agent, userPassword)
  await page.goto(`/contatos?busca=${id}`)
  const rows = page.getByRole('row').filter({ hasText: id })
  await expect(rows).toHaveCount(2)

  const maria = rows.filter({ hasText: longName })
  await expect(maria).toContainText(longOrganization)
  await expect(maria).toContainText(`Itupeva · ${formatCnpj(cnpj)}`)
  await expect(maria.getByRole('button', { name: `Novo chamado para ${longName}` })).toBeVisible()
  await expect(maria.getByRole('button', { name: `Histórico de ${longName}` })).toBeVisible()
  await expect(maria.getByRole('button', { name: `Editar ${longName}` })).toBeVisible()

  const joão = rows.filter({ hasText: `João ${id}` })
  await expect(joão).toContainText(`Câmara ${id}`)
  await expect(joão).toContainText('Salto')
  await expect(joão).not.toContainText('·')

  await expectNoHorizontalScroll(page, '[data-slot="table-container"]')
  const actions = page.getByRole('button', { name: `Novo chamado para ${longName}` })
  const box = await actions.boundingBox()
  expect(box!.x + box!.width).toBeLessThanOrEqual(1440)
})

test('abaixo de 1080px a lista vira cartões, sem rolagem horizontal e com as três ações', async ({
  page,
  baseURL,
}) => {
  const { agent, sector } = await seedSector(baseURL!)
  const { id } = unique()
  const name = `Regina da Conceição Albuquerque e Silva ${id}`
  const organization = `Serviço Autônomo de Água e Esgoto de Indaiatuba ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: organization, cnpj: uniqueCnpj(), municipality: 'Indaiatuba' }],
    [{ name, phone: `5511${id}`, organization: 0, sector: sector.id }],
  )

  await signIn(page, agent, userPassword)
  await page.setViewportSize({ width: 1080, height: 900 })
  await page.goto(`/contatos?busca=${id}`)
  await expect(page.getByRole('table')).toBeVisible()

  await page.setViewportSize({ width: 1079, height: 900 })
  await expect(page.getByRole('table')).toHaveCount(0)
  const cards = page.locator('ul[aria-label="Contatos"] > li')
  await expect(cards).toHaveCount(1)
  await expect(cards.first()).toContainText(name)
  await expect(cards.first()).toContainText(organization)
  await expect(page.getByRole('button', { name: `Novo chamado para ${name}` })).toBeVisible()
  await expect(page.getByRole('button', { name: `Histórico de ${name}` })).toBeVisible()
  await expect(page.getByRole('button', { name: `Editar ${name}` })).toBeVisible()

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(cards).toHaveCount(1)
  await expect(page.getByRole('button', { name: `Novo chamado para ${name}` })).toBeVisible()
  await expectNoHorizontalScroll(page)
  const box = await page.getByRole('button', { name: `Novo chamado para ${name}` }).boundingBox()
  expect(box!.x + box!.width).toBeLessThanOrEqual(390)
})

test('cartões mostram contato sem órgão e sem setor, e órgão sem CNPJ só com o município', async ({
  page,
  baseURL,
}) => {
  const { agent, sector } = await seedSector(baseURL!)
  const { id } = unique()
  const name = `Carlos Eduardo Nogueira ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}`, municipality: 'Elias Fausto' }],
    [{ name, phone: `5511${id}`, organization: 0, sector: sector.id }],
  )
  await page.route('**/api/contacts?**', async (route) => {
    await patchJson<{ items: { name: string; organization: unknown; sectors: unknown[] }[] }>(
      route,
      (body) => ({
        ...body,
        items: body.items.map((item) =>
          item.name === name ? { ...item, organization: null, sectors: [] } : item,
        ),
      }),
    )
  })

  await signIn(page, agent, userPassword)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/contatos?busca=${id}`)
  const card = page.getByRole('list', { name: 'Contatos' }).getByRole('listitem').first()
  await expect(card).toContainText('Sem órgão')
  await expect(card).toContainText('Sem setor')
  await expect(page.getByRole('button', { name: `Novo chamado para ${name}` })).toBeVisible()

  await page.unroute('**/api/contacts?**')
  await page.route('**/api/contacts?**', async (route) => {
    await patchJson<{
      items: { name: string; organization: { cnpj: string | null } | null }[]
    }>(route, (body) => ({
      ...body,
      items: body.items.map((item) =>
        item.name === name && item.organization
          ? { ...item, organization: { ...item.organization, cnpj: null } }
          : item,
      ),
    }))
  })
  await page.reload()
  await expect(card).toContainText(`Elias Fausto`)
  await expect(card).not.toContainText('·')
})

test('cartões mantêm busca, ordem, página e filtros no endereço', async ({ page, baseURL }) => {
  const { agent, sector } = await seedSector(baseURL!)
  const { id } = unique()
  const names = Array.from(
    { length: 23 },
    (_, i) => `Pessoa ${id} ${String(i + 1).padStart(2, '0')}`,
  )
  await seedDirectory(
    baseURL!,
    [{ name: `Câmara ${id}` }],
    names.map((name, i) => ({
      name,
      phone: `55${String(11 + i)}${id}`,
      organization: 0,
      sector: sector.id,
    })),
  )

  await signIn(page, agent, userPassword)
  await page.setViewportSize({ width: 1000, height: 900 })
  await page.goto('/contatos')
  const cards = page.locator('ul[aria-label="Contatos"] > li')
  const openPanel = async () => {
    await page.getByRole('button', { name: /^Filtros/ }).click()
    await expect(page.getByRole('dialog', { name: 'Filtros' })).toBeVisible()
  }
  const applyPanel = async () => {
    await page.getByRole('dialog').getByRole('button', { name: 'Aplicar' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  await expect(page.getByRole('table')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Filtros, 1 ativo' })).toBeVisible()
  await expect(cards).toHaveCount(10)
  await expect(page.getByText('Página 1 de 3 · 23 contatos')).toBeVisible()

  await openPanel()
  await expect(page.getByRole('dialog')).toContainText('1 ativo')
  await page.getByRole('combobox', { name: 'Ordenar por' }).click()
  await page.getByRole('option', { name: 'Órgão' }).click()
  await page.getByRole('button', { name: 'Ordem crescente' }).click()
  await applyPanel()
  await expect(page).toHaveURL(/ordem=orgao/)
  await expect(page).toHaveURL(/direcao=desc/)

  const sizeSelect = page.getByRole('combobox', { name: 'Por página' })
  await sizeSelect.click()
  await page.getByRole('option', { name: '20', exact: true }).click()
  await expect(page).toHaveURL(/tamanho=20/)
  await expect(cards).toHaveCount(20)
  await page.getByRole('button', { name: 'Próxima' }).click()
  await expect(page).toHaveURL(/pagina=2/)
  await expect(cards).toHaveCount(3)

  await page.reload()
  await expect(cards).toHaveCount(3)
  await expect(page).toHaveURL(/pagina=2/)
  await expect(page).toHaveURL(/tamanho=20/)
  await openPanel()
  await expect(page.getByRole('combobox', { name: 'Ordenar por' })).toContainText('Órgão')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)

  await page.setViewportSize({ width: 1280, height: 900 })
  const rows = page.getByRole('row').filter({ hasText: id })
  await expect(page.getByRole('table')).toBeVisible()
  await expect(rows).toHaveCount(3)
  await expect(page.getByRole('columnheader', { name: 'Órgão' })).toHaveAttribute(
    'aria-sort',
    'descending',
  )
  await expect(page).toHaveURL(/pagina=2/)
  await expect(page).toHaveURL(/tamanho=20/)

  await page.setViewportSize({ width: 1000, height: 900 })
  await expect(cards).toHaveCount(3)
  await expect(page).toHaveURL(/ordem=orgao/)
  await expect(page).toHaveURL(/pagina=2/)

  await page.getByLabel('Buscar contatos').fill(`${id} 1`)
  await expect(page).toHaveURL(/busca=/)
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(cards).toHaveCount(10)
  await page.reload()
  await expect(page.getByLabel('Buscar contatos')).toHaveValue(`${id} 1`)
  await expect(cards).toHaveCount(10)

  await openPanel()
  await page.getByRole('button', { name: /^Setor/ }).click()
  await page.getByRole('checkbox', { name: sector.name, exact: true }).click()
  await applyPanel()
  await expect(page).toHaveURL(/setor=todos/)
  await expect(page.locator('[data-filter-tag="setor"]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Filtros', exact: true })).toBeVisible()
  await expect(cards).toHaveCount(10)
})

test('em tamanho Maior no celular, as ações e a janela Novo chamado continuam alcançáveis', async ({
  page,
  baseURL,
}) => {
  const { agent, sector } = await seedSector(baseURL!)
  const { id } = unique()
  const name = `Sônia Regina ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name, phone: `5511${id}`, organization: 0, sector: sector.id }],
  )
  await page.addInitScript(() => localStorage.setItem('text-size', 'larger'))
  await signIn(page, agent, userPassword)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/contatos?busca=${id}`)

  const action = page.getByRole('button', { name: `Novo chamado para ${name}` })
  await action.focus()
  await expect(action).toBeFocused()
  await page.keyboard.press('Enter')

  const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
  await expectLockedDialog(page, sheet)
  await expectNoHorizontalScroll(page)
})

test('as ações do contato aparecem juntas, com o usuário ainda carregando', async ({
  page,
  baseURL,
}) => {
  const { agent, sector } = await seedSector(baseURL!)
  const { id } = unique()
  const name = `Tereza Cristina ${id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name, phone: `5511${id}`, organization: 0, sector: sector.id }],
  )
  await signIn(page, agent, userPassword)

  let releaseUser = () => {}
  const userGate = new Promise<void>((resolve) => {
    releaseUser = resolve
  })
  await page.route('**/api/auth/me', async (route) => {
    await userGate
    await route.continue()
  })

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`/contatos?busca=${id}`)
  await expect(page.getByRole('button', { name: `Histórico de ${name}` })).toHaveCount(0)
  await expect(page.getByRole('button', { name: `Editar ${name}` })).toHaveCount(0)
  await expect(page.getByRole('button', { name: `Novo chamado para ${name}` })).toHaveCount(0)

  releaseUser()
  const action = page.getByRole('button', { name: `Novo chamado para ${name}` })
  await expect(action).toBeVisible()
  await expect(page.getByRole('button', { name: `Histórico de ${name}` })).toBeVisible()
  await expect(page.getByRole('button', { name: `Editar ${name}` })).toBeVisible()
  await page.unroute('**/api/auth/me')
})

test('Contatos mantém Importar contatos e Novo contato no cabeçalho, sem breadcrumb', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await signIn(page, admin.email, admin.password)
  await page.goto('/contatos')
  const heading = page.getByRole('heading', { name: 'Contatos', exact: true })
  await expect(heading).toBeVisible()
  const header = heading.locator('xpath=ancestor::header')
  await expect(header.getByRole('button', { name: 'Importar contatos' })).toBeVisible()
  await expect(header.getByRole('button', { name: 'Novo contato' })).toBeVisible()
  await expect(header.getByText('Helpdesk')).toHaveCount(0)
  const metrics = await topbarMetrics(heading)
  expect(metrics.hasTextBeforeTitle).toBe(false)
  expect(metrics.titleTop).toBeCloseTo(30, 0)
  expect(metrics.contentGap).toBeCloseTo(16, 0)
})
