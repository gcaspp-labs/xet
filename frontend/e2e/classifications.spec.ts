import { execFileSync } from 'node:child_process'
import { type APIRequestContext, expect } from '@playwright/test'
import {
  admin,
  adminApi,
  clearSession,
  e2eDbContainer,
  json,
  openColumnFilter,
  seedClosedTicket,
  seedSector,
  signIn,
  test,
  unique,
  userPassword,
} from './fixtures'

async function createClassification(
  api: APIRequestContext,
  sectorId: number,
  name: string,
  legacy = name,
) {
  const created = await json<{ id: number }>(
    await api.post('/api/classifications', {
      data: { sectorId, name, legacyClassification: legacy },
    }),
  )
  return created.id
}

test('Classificações aparece em Configurações para supervisor e administrador, e o atendente não abre', async ({
  page,
  baseURL,
}) => {
  const { agent, supervisor } = await seedSector(baseURL!)
  await signIn(page, supervisor, userPassword)
  await page.getByRole('button', { name: 'Configurações' }).click()
  await page.getByRole('menuitem', { name: 'Classificações' }).click()
  await expect(page).toHaveURL(/\/classificacoes$/)
  const heading = page.getByRole('heading', { name: 'Classificações', exact: true })
  await expect(heading).toBeVisible()
  const headerText = await heading.evaluate((element) => element.closest('header')!.innerText)
  expect(headerText).not.toContain('Configurações')
  await expect(page.getByRole('button', { name: 'Nova classificação' })).toBeVisible()

  await clearSession(page)
  await signIn(page, admin.email, admin.password)
  await page.getByRole('button', { name: 'Configurações' }).click()
  await expect(page.getByRole('menuitem', { name: 'Classificações' })).toBeVisible()
  await page.keyboard.press('Escape')

  await clearSession(page)
  await signIn(page, agent, userPassword)
  await page.getByRole('button', { name: 'Configurações' }).click()
  await expect(page.getByRole('menuitem', { name: 'Classificações' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await page.goto('/classificacoes')
  await expect(page).toHaveURL(/\/atendimentos$/)
})

test('o supervisor cadastra, edita, desativa, reativa e apaga classificações do setor', async ({
  page,
  baseURL,
}) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  const other = await seedSector(baseURL!)
  const { id } = unique()
  const setup = await adminApi(baseURL!)
  await createClassification(setup, other.sector.id, `De outro ${id}`)
  await setup.dispose()
  await signIn(page, supervisor, userPassword)
  await page.goto('/classificacoes')
  await expect(page.getByText('Nenhuma classificação cadastrada.')).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Setor' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Nova classificação' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova classificação' })
  await expect(sheet.getByLabel('De-para no 4R')).toHaveValue('')
  await sheet.getByLabel('Nome').fill(`Erros ${id}`)
  await expect(sheet.getByLabel('De-para no 4R')).toHaveValue(`Erros ${id}`)
  await sheet.getByLabel('De-para no 4R').fill(`Falha ${id}`)
  await sheet.getByLabel('Nome').fill(`Falhas ${id}`)
  await expect(sheet.getByLabel('De-para no 4R')).toHaveValue(`Falha ${id}`)
  await sheet.getByRole('button', { name: 'Cadastrar classificação' }).click()
  await expect(page.getByText('Classificação salva').first()).toBeVisible()
  await expect(sheet).toHaveCount(0)
  const table = page.getByRole('table')
  await expect(table).toContainText(`Falhas ${id}`)
  await expect(table).toContainText(`Falha ${id}`)
  await expect(table).not.toContainText(`De outro ${id}`)
  await expect(page.getByRole('columnheader', { name: 'Setor' })).toHaveCount(0)
  await expect(page.locator(`[data-classification="Falhas ${id}"]`)).toContainText('Ativa')

  await page.getByRole('button', { name: 'Nova classificação' }).click()
  const second = page.getByRole('dialog', { name: 'Nova classificação' })
  await second.getByLabel('Nome').fill(`Sem de-para ${id}`)
  await second.getByLabel('De-para no 4R').fill('')
  await second.getByRole('button', { name: 'Cadastrar classificação' }).click()
  await expect(second).toHaveCount(0)
  const api = await adminApi(baseURL!)
  const saved = await json<{ items: { name: string; legacyClassification: string | null }[] }>(
    await api.get(
      `/api/classifications?sectorId=${sector.id}&name=${encodeURIComponent(`Sem de-para ${id}`)}`,
    ),
  )
  await api.dispose()
  expect(saved.items).toHaveLength(1)
  expect(saved.items[0].legacyClassification).toBeNull()

  await page.getByRole('button', { name: 'Nova classificação' }).click()
  const duplicate = page.getByRole('dialog', { name: 'Nova classificação' })
  await duplicate.getByLabel('Nome').fill(`FALHAS ${id} `)
  await duplicate.getByRole('button', { name: 'Cadastrar classificação' }).click()
  await expect(duplicate).toContainText('Já existe uma classificação com este nome neste setor.')
  await duplicate.getByRole('button', { name: 'Cancelar' }).click()
  await expect(duplicate).toBeHidden()

  await page.getByRole('button', { name: `Editar Falhas ${id}` }).click()
  const edit = page.getByRole('dialog', { name: 'Editar classificação' })
  await expect(edit.getByLabel('Nome')).toHaveValue(`Falhas ${id}`)
  await expect(edit.getByLabel('De-para no 4R')).toHaveValue(`Falha ${id}`)
  await expect(edit.getByRole('combobox', { name: 'Setor' })).toHaveCount(0)
  await edit.getByLabel('Nome').fill(`Erros de sistema ${id}`)
  await edit.getByLabel('De-para no 4R').fill(`Erro ${id}`)
  await edit.getByRole('button', { name: 'Salvar' }).click()
  await expect(edit).toHaveCount(0)
  await expect(table).toContainText(`Erros de sistema ${id}`)
  await expect(table).toContainText(`Erro ${id}`)

  const row = page.locator(`[data-classification="Erros de sistema ${id}"]`)
  await page.getByRole('button', { name: `Desativar Erros de sistema ${id}` }).click()
  await expect(page.getByText('Classificação desativada')).toBeVisible()
  await expect(row).toContainText('Desativada')
  await page.getByRole('button', { name: `Reativar Erros de sistema ${id}` }).click()
  await expect(page.getByText('Classificação reativada')).toBeVisible()
  await expect(row).toContainText('Ativa')

  await page.getByRole('button', { name: `Apagar Sem de-para ${id}` }).click()
  const confirm = page.getByRole('dialog', { name: 'Apagar classificação' })
  await expect(confirm).toContainText('A exclusão não pode ser desfeita')
  await confirm.getByRole('button', { name: 'Cancelar' }).click()
  await expect(confirm).toBeHidden()
  await expect(table).toContainText(`Sem de-para ${id}`)
  await page.getByRole('button', { name: `Apagar Sem de-para ${id}` }).click()
  await confirm.getByRole('button', { name: 'Apagar classificação' }).click()
  await expect(page.getByText('Classificação apagada')).toBeVisible()
  await expect(table).not.toContainText(`Sem de-para ${id}`)
})

test('apagar a classificação usada é recusado com aviso para desativar', async ({
  page,
  baseURL,
}) => {
  const { sector, supervisor, ticketId } = await seedClosedTicket(baseURL!)
  const api = await adminApi(baseURL!)
  const classificationId = await createClassification(api, sector.id, 'Erros', 'Erros')
  await api.dispose()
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
    `UPDATE tickets SET classification_id = ${classificationId} WHERE id = ${ticketId}`,
  ])

  await signIn(page, supervisor, userPassword)
  await page.goto('/classificacoes')
  await page.getByRole('button', { name: 'Apagar Erros' }).click()
  const confirm = page.getByRole('dialog', { name: 'Apagar classificação' })
  await confirm.getByRole('button', { name: 'Apagar classificação' }).click()
  await expect(confirm).toContainText(
    'Esta classificação está em uso por chamados. Desative-a em vez de apagar.',
  )
  await expect(page.locator('[data-classification="Erros"]')).toHaveCount(1)
  await confirm.getByRole('button', { name: 'Cancelar' }).click()

  await page.getByRole('button', { name: 'Desativar Erros' }).click()
  await expect(page.locator('[data-classification="Erros"]')).toContainText('Desativada')
})

test('apagar a classificação que ficou só no histórico de correção é recusado', async ({
  page,
  baseURL,
}) => {
  const { sector, supervisor, ticketId, agent, modules, organization } = await seedClosedTicket(
    baseURL!,
  )
  const api = await adminApi(baseURL!)
  const classificationId = await createClassification(api, sector.id, 'Erros', 'Erros')
  const ticket = await json<{ startedAt: string; endedAt: string }>(
    await api.get(`/api/tickets/${ticketId}`),
  )
  await api.dispose()

  const correctBody = (reason: string, id: number | null) => ({
    subject: 'Contracheque',
    resolution: 'Enviada a segunda via.',
    moduleIds: modules.map((module) => module.id),
    organizationId: organization.id,
    classificationId: id,
    startedAt: ticket.startedAt,
    endedAt: ticket.endedAt,
    reason,
  })
  await signIn(page, agent, userPassword)
  const set = await page.request.post(`/api/tickets/${ticketId}/correct`, {
    data: correctBody('Classificação registrada.', classificationId),
  })
  expect(set.status()).toBe(200)
  const cleared = await page.request.post(`/api/tickets/${ticketId}/correct`, {
    data: correctBody('Classificação removida.', null),
  })
  expect(cleared.status()).toBe(200)
  await clearSession(page)

  await signIn(page, supervisor, userPassword)
  await page.goto('/classificacoes')
  await page.getByRole('button', { name: 'Apagar Erros' }).click()
  const confirm = page.getByRole('dialog', { name: 'Apagar classificação' })
  await confirm.getByRole('button', { name: 'Apagar classificação' }).click()
  await expect(confirm).toContainText(
    'Esta classificação aparece no histórico de correções de chamados. Desative-a em vez de apagar.',
  )
  await expect(page.locator('[data-classification="Erros"]')).toHaveCount(1)
  await confirm.getByRole('button', { name: 'Cancelar' }).click()
})

test('o administrador vê todos os setores, filtra por Setor e escolhe o setor ao adicionar', async ({
  page,
  baseURL,
}) => {
  const first = await seedSector(baseURL!)
  const second = await seedSector(baseURL!)
  const { id } = unique()
  const api = await adminApi(baseURL!)
  await createClassification(api, first.sector.id, `Abertura ${id}`)
  await createClassification(api, second.sector.id, `Férias ${id}`)
  await api.dispose()

  await signIn(page, admin.email, admin.password)
  await page.goto(`/classificacoes?busca=${encodeURIComponent(id)}`)
  const table = page.getByRole('table')
  await expect(page.getByRole('columnheader', { name: 'Setor' })).toBeVisible()
  await expect(table).toContainText(`Abertura ${id}`)
  await expect(table).toContainText(`Férias ${id}`)
  await expect(table).toContainText(first.sector.name)
  await expect(table).toContainText(second.sector.name)

  await openColumnFilter(page, 'Setor')
  await page.getByRole('checkbox', { name: first.sector.name, exact: true }).click()
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`setor=${first.sector.id}`))
  await expect(table).toContainText(`Abertura ${id}`)
  await expect(table).not.toContainText(`Férias ${id}`)
  await expect(page.getByText(`Setor: ${first.sector.name}`)).toBeVisible()
  await page.getByRole('button', { name: 'Limpar filtros' }).click()
  await expect(page).not.toHaveURL(/setor=/)

  await page.getByRole('button', { name: 'Nova classificação' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova classificação' })
  await sheet.getByLabel('Nome').fill(`Nova ${id}`)
  await sheet.getByRole('button', { name: 'Cadastrar classificação' }).click()
  await expect(sheet).toContainText('Escolha o setor.')
  await sheet.getByRole('combobox', { name: 'Setor' }).click()
  await page.getByRole('option', { name: second.sector.name }).click()
  await sheet.getByRole('button', { name: 'Cadastrar classificação' }).click()
  await expect(sheet).toHaveCount(0)
  const search = page.getByRole('searchbox', { name: 'Buscar classificações' })
  await search.fill(`Nova ${id}`)
  await expect(page).toHaveURL(new RegExp(`busca=Nova`))
  await expect(page.locator(`[data-classification="Nova ${id}"]`)).toContainText(second.sector.name)
  const check = await adminApi(baseURL!)
  const list = await json<{ items: { sectorId: number; name: string }[] }>(
    await check.get(
      `/api/classifications?sectorId=${second.sector.id}&name=${encodeURIComponent(`Nova ${id}`)}`,
    ),
  )
  await check.dispose()
  expect(list.items).toHaveLength(1)
  expect(list.items[0].sectorId).toBe(second.sector.id)
})

test('Classificações paginam de 10 em 10, com busca, ordem, filtros e tamanho no endereço', async ({
  page,
  baseURL,
}) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  const id = unique().id.replace(/05/g, 'x')
  const api = await adminApi(baseURL!)
  const ids: number[] = []
  for (let n = 1; n <= 23; n++) {
    const number = String(n).padStart(2, '0')
    const legacy = n === 1 ? `Especial ${id}` : `De-para ${id} ${number}`
    ids.push(await createClassification(api, sector.id, `Lista ${id} ${number}`, legacy))
  }
  expect(
    (await api.put(`/api/classifications/${ids[22]}/active`, { data: { active: false } })).ok(),
  ).toBeTruthy()
  await api.dispose()

  await signIn(page, supervisor, userPassword)
  await page.goto('/classificacoes')
  const search = page.getByRole('searchbox', { name: 'Buscar classificações' })
  const rows = page.locator('[data-classification]')
  const pagination = page.getByRole('navigation', { name: 'Paginação' })
  const sizeSelect = () => page.getByRole('combobox', { name: 'Por página' })
  const chooseSize = async (size: number) => {
    await sizeSelect().click()
    await page.getByRole('option', { name: String(size), exact: true }).click()
  }
  await expect(search).toHaveAttribute('placeholder', 'Nome ou de-para no 4R')
  await expect(page.getByRole('columnheader', { name: 'Setor' })).toHaveCount(0)

  await search.fill(`LISTA ${id}`)
  await expect(page).toHaveURL(/busca=/)
  await expect(rows).toHaveCount(10)
  await expect(sizeSelect()).toContainText('10')
  await expect(page.getByText('Página 1 de 3 · 23 classificações')).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'Nome' })).toHaveAttribute(
    'aria-sort',
    'ascending',
  )

  await pagination.getByRole('button', { name: 'Próxima' }).click()
  await expect(page).toHaveURL(/pagina=2/)
  await expect(rows).toHaveCount(10)
  await openColumnFilter(page, 'Nome')
  await page.getByLabel('Contém', { exact: true }).fill('05')
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect(page).toHaveURL(/nome=05/)
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Lista ${id} 05`)
  await expect(page.getByText('Nome: 05')).toBeVisible()
  await page.getByRole('button', { name: 'Remover filtro Nome' }).click()
  await expect(page).not.toHaveURL(/nome=/)
  await expect(rows).toHaveCount(10)

  await pagination.getByRole('button', { name: 'Próxima' }).click()
  await expect(page).toHaveURL(/pagina=2/)
  await pagination.getByRole('button', { name: 'Próxima' }).click()
  await expect(page).toHaveURL(/pagina=3/)
  await expect(rows).toHaveCount(3)
  await expect(pagination.getByRole('button', { name: 'Próxima' })).toBeDisabled()

  await chooseSize(20)
  await expect(page).toHaveURL(/tamanho=20/)
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(rows).toHaveCount(20)
  await expect(page.getByText('Página 1 de 2 · 23 classificações')).toBeVisible()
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
  await chooseSize(10)
  await expect(page).not.toHaveURL(/tamanho=/)
  await expect(rows).toHaveCount(10)

  await page.getByRole('table').getByRole('button', { name: 'De-para no 4R', exact: true }).click()
  await page.getByRole('radio', { name: 'Decrescente', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/ordem=depara/)
  await expect(page).toHaveURL(/direcao=desc/)
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(page.getByRole('columnheader', { name: 'De-para no 4R' })).toHaveAttribute(
    'aria-sort',
    'descending',
  )
  await expect(search).toHaveValue(`LISTA ${id}`)

  await openColumnFilter(page, 'De-para no 4R')
  await page.getByLabel('Contém', { exact: true }).fill('especial')
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect(page).toHaveURL(/depara=especial/)
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Lista ${id} 01`)
  await expect(page.getByText('De-para no 4R: especial')).toBeVisible()
  await page.getByRole('button', { name: 'Remover filtro De-para no 4R' }).click()
  await expect(page).not.toHaveURL(/depara=/)
  await expect(rows).toHaveCount(10)

  await openColumnFilter(page, 'Situação')
  await expect(page.getByRole('checkbox', { name: 'Ativa', exact: true })).toBeVisible()
  await page.getByRole('checkbox', { name: 'Desativada', exact: true }).click()
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await expect(page).toHaveURL(/situacao=inactive/)
  await expect(rows).toHaveCount(1)
  await expect(rows.first()).toContainText(`Lista ${id} 23`)
  await expect(rows.first()).toContainText('Desativada')
  await expect(page.getByText('Situação: Desativada')).toBeVisible()
  await page.getByRole('button', { name: 'Remover filtro Situação' }).click()
  await expect(page).not.toHaveURL(/situacao=/)
  await expect(rows).toHaveCount(10)

  await search.fill(`ninguém ${id}`)
  await expect(page.getByText('Nenhuma classificação encontrada.')).toBeVisible()
  await expect(rows).toHaveCount(0)
  await expect(page.getByRole('columnheader', { name: 'Nome' })).toBeVisible()
})

test('mudar filtro em Classificações na página 2 desabilita a paginação com dados anteriores', async ({
  page,
  baseURL,
}) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  const { id } = unique()
  const api = await adminApi(baseURL!)
  const names = Array.from(
    { length: 23 },
    (_, i) => `Lista ${id} ${String(i + 1).padStart(2, '0')}`,
  )
  for (const name of names) {
    await createClassification(api, sector.id, name)
  }
  await api.dispose()

  await signIn(page, supervisor, userPassword)
  await page.goto(`/classificacoes?busca=${encodeURIComponent(`Lista ${id}`)}&pagina=2`)
  const rows = page.locator('[data-classification]').filter({ hasText: `Lista ${id}` })
  const pagination = page.getByRole('navigation', { name: 'Paginação' })
  await expect(page.getByText('Página 2 de 3 · 23 classificações')).toBeVisible()
  await expect(rows).toHaveCount(10)

  let markHeld = () => {}
  const held = new Promise<void>((resolve) => {
    markHeld = resolve
  })
  let releaseHold = () => {}
  const hold = new Promise<void>((resolve) => {
    releaseHold = resolve
  })
  await page.route('**/api/classifications?**', async (route) => {
    const url = new URL(route.request().url())
    if (
      url.pathname === '/api/classifications' &&
      url.searchParams.get('name') === id &&
      url.searchParams.get('page') === '1'
    ) {
      markHeld()
      await hold
    }
    await route.continue()
  })

  await openColumnFilter(page, 'Nome')
  await page.getByLabel('Contém', { exact: true }).fill(id)
  await page.getByRole('button', { name: 'Aplicar', exact: true }).click()
  await held
  await expect(page).not.toHaveURL(/pagina=/)
  await expect(page).toHaveURL(new RegExp(`nome=${id}`))
  await expect(page.getByText('Página 2 de 3 · 23 classificações')).toBeVisible()
  await expect(rows).toHaveCount(10)
  for (const name of ['Anterior', 'Próxima', 'Página 1', 'Página 2', 'Página 3']) {
    await expect(pagination.getByRole('button', { name, exact: true })).toBeDisabled()
  }
  await expect(page.getByRole('combobox', { name: 'Por página' })).toBeDisabled()

  releaseHold()
  await expect(page.getByText('Página 1 de 3 · 23 classificações')).toBeVisible()
  const next = pagination.getByRole('button', { name: 'Próxima', exact: true })
  await expect(next).toBeEnabled()
  await next.focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/pagina=2/)
  await expect(page.getByText('Página 2 de 3 · 23 classificações')).toBeVisible()
  await expect(next).toBeFocused()
})

test('no celular Classificações mostra cartões e o botão Filtros', async ({ page, baseURL }) => {
  const { sector, supervisor } = await seedSector(baseURL!)
  const { id } = unique()
  const api = await adminApi(baseURL!)
  await createClassification(api, sector.id, `Móvel ${id} A`, `De ${id} A`)
  await createClassification(api, sector.id, `Móvel ${id} B`, `De ${id} B`)
  await api.dispose()

  await signIn(page, supervisor, userPassword)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/classificacoes?busca=${encodeURIComponent(`Móvel ${id}`)}`)
  await expect(page.getByRole('table')).toHaveCount(0)
  const cards = page.locator('[data-classification]')
  await expect(cards).toHaveCount(2)
  await expect(cards.first()).toContainText(`Móvel ${id} A`)
  await expect(cards.first()).toContainText('De-para no 4R:')
  await expect(cards.first()).toContainText('Ativa')
  await expect(page.getByRole('button', { name: `Desativar Móvel ${id} A` })).toBeVisible()

  await page.getByRole('button', { name: /^Filtros/ }).click()
  const panel = page.getByRole('dialog', { name: 'Filtros' })
  await expect(panel).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Setor', exact: true })).toHaveCount(0)
  await panel.getByRole('button', { name: 'Situação', exact: true }).click()
  await panel.getByRole('checkbox', { name: 'Ativa', exact: true }).click()
  await panel.getByRole('button', { name: 'Aplicar' }).click()
  await expect(panel).toHaveCount(0)
  await expect(page).toHaveURL(/situacao=active/)
  await expect(cards).toHaveCount(2)
  await expect(page.getByText('Situação: Ativa')).toBeVisible()

  await page.getByRole('button', { name: 'Nova classificação' }).click()
  const sheet = page.getByRole('dialog', { name: 'Nova classificação' })
  await expect(sheet).toBeVisible()
  await sheet.getByRole('button', { name: 'Cancelar' }).click()
})
