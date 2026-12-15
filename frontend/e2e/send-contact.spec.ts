import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test'
import {
  adminApi,
  json,
  municipalityId,
  ok,
  openQueued,
  seedSector,
  signIn,
  test,
  unique,
  userPassword,
} from './fixtures'

async function connectSector(baseURL: string, sectorId: number) {
  const api = await adminApi(baseURL)
  ok(await api.post(`/api/sectors/${sectorId}/connection`))
  await api.dispose()
}

async function phone(request: APIRequestContext, sectorId: number, action: string, data?: object) {
  ok(
    await request.post(`/api/test/messaging/sectors/${sectorId}/${action}`, {
      data,
    }),
  )
}

async function openOwnTicket(page: Page, request: APIRequestContext, baseURL: string) {
  const { sector, agent } = await seedSector(baseURL)
  await connectSector(baseURL, sector.id)
  await phone(request, sector.id, 'pair')
  const { phone: number } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: number,
    contactName: 'Paula Cliente',
    body: 'Bom dia',
  })
  await signIn(page, agent, userPassword)
  await openQueued(page, 'Paula Cliente', number)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  return { conversation, sector, agent }
}

async function seedContacts(
  baseURL: string,
  sectorId: number,
  organizations: { name: string; municipality: string }[],
  contacts: { name: string; phone: string; organization: number; sector?: number }[],
) {
  const api = await adminApi(baseURL)
  const created: { id: number; name: string }[] = []
  for (const organization of organizations) {
    created.push(
      await json<{ id: number; name: string }>(
        await api.post('/api/organizations', {
          data: {
            name: organization.name,
            municipalityId: await municipalityId(api, organization.municipality),
          },
        }),
      ),
    )
  }
  for (const contact of contacts) {
    const response = await api.post('/api/contacts', {
      data: {
        name: contact.name,
        phone: contact.phone,
        organizationId: created[contact.organization].id,
        sectorIds: [contact.sector ?? sectorId],
      },
    })
    if (!response.ok()) {
      throw new Error(
        `contato ${contact.name} ${contact.phone}: ${response.status()} ${await response.text()}`,
      )
    }
  }
  await api.dispose()
  return created
}

async function tabTo(page: Page, target: Locator, steps = 12) {
  for (let step = 0; step < steps; step++) {
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return
    await page.keyboard.press('Tab')
  }
}

const dialog = (page: Page) => page.getByRole('dialog', { name: 'Enviar contato' })
const search = (page: Page) => dialog(page).getByRole('searchbox', { name: 'Buscar contato' })
const results = (page: Page) => dialog(page).getByRole('table')
const row = (page: Page, name: string) => dialog(page).getByRole('row', { name: new RegExp(name) })
const empty = (page: Page) => dialog(page).getByText('Nenhum contato encontrado.')

async function openSendContact(page: Page) {
  await page.getByRole('button', { name: 'Anexar arquivo' }).click()
  await page.getByRole('menuitem', { name: 'Contato', exact: true }).click()
  await expect(dialog(page)).toBeVisible()
}

async function messages(page: Page, ticketId: number) {
  return json<
    {
      id: number
      type: string
      status: string | null
      body: string | null
      contactCards: { name: string; organization: string | null; phones: { phone: string }[] }[]
    }[]
  >(await page.request.get(`/api/tickets/${ticketId}/messages`))
}

const sentCard = (page: Page, name: string) =>
  page
    .getByRole('region', { name: 'Conversa', exact: true })
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({ has: page.getByRole('group', { name: new RegExp(`^Contato: ${name}$`) }) })

test('o responsável abre o menu, escolhe Contato, busca por nome, telefone, órgão e município, confere a prévia e envia', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector } = await openOwnTicket(page, request, baseURL!)
  const { id } = unique()
  const phones = {
    alves: `55119${id.slice(-8)}`,
    prado: `55119${String(Number(id.slice(-8)) + 1).padStart(8, '0')}`,
  }
  const names = { alves: `Joana ${id} Alves`, prado: `Joana ${id} Prado` }
  const organizations = { prefeitura: `Prefeitura ${id}`, camara: `Câmara ${id}` }
  await seedContacts(
    baseURL!,
    sector.id,
    [
      { name: organizations.prefeitura, municipality: 'Campinas' },
      { name: organizations.camara, municipality: 'Itu' },
    ],
    [
      { name: names.alves, phone: phones.alves, organization: 0 },
      { name: names.prado, phone: phones.prado, organization: 1 },
    ],
  )

  await page.getByRole('button', { name: 'Anexar arquivo' }).click()
  await expect(page.getByRole('menuitem', { name: 'Arquivo', exact: true })).toBeVisible()
  await page.getByRole('menuitem', { name: 'Contato', exact: true }).click()
  await expect(dialog(page)).toBeVisible()
  await expect(search(page)).toBeFocused()
  await expect(dialog(page).getByRole('button', { name: 'Novo contato' })).toHaveCount(0)
  await expect(dialog(page).getByRole('columnheader', { name: 'Contato' })).toBeVisible()
  await expect(dialog(page).getByRole('columnheader', { name: 'Órgão' })).toBeVisible()
  await expect(dialog(page).getByRole('columnheader', { name: 'Setores e módulos' })).toBeVisible()
  await expect(dialog(page).getByRole('columnheader', { name: 'Ações' })).toHaveCount(0)
  const box = await dialog(page).boundingBox()
  expect(box!.width).toBeCloseTo(880, 0)

  await search(page).fill(`Joana ${id}`)
  await expect(
    results(page)
      .getByRole('row')
      .filter({ hasText: `Joana ${id}` }),
  ).toHaveCount(2)
  await expect(row(page, names.alves)).toContainText('+55 (11)')
  await expect(row(page, names.alves)).toContainText(organizations.prefeitura)
  await expect(row(page, names.alves)).toContainText('Campinas')
  await expect(row(page, names.prado)).toContainText(organizations.camara)
  await expect(row(page, names.prado)).toContainText('Itu')

  const identityCell = row(page, names.alves).locator('td').first()
  await expect(identityCell).toContainText(names.alves)
  await expect(identityCell).toContainText('+55 (11)')

  await search(page).fill(phones.alves)
  await expect(row(page, names.alves)).toBeVisible()
  await expect(row(page, names.prado)).toHaveCount(0)
  await search(page).fill(organizations.camara)
  await expect(row(page, names.prado)).toBeVisible()
  await expect(row(page, names.alves)).toHaveCount(0)
  await search(page).fill('Itu')
  await expect(row(page, names.prado)).toBeVisible()
  await expect(row(page, names.alves)).toHaveCount(0)

  await search(page).fill(names.alves)
  await row(page, names.alves).click()
  const card = dialog(page).getByRole('group', { name: new RegExp(`^Contato: ${names.alves}$`) })
  await expect(card).toBeVisible()
  await expect(card).toContainText(names.alves)
  await expect(card).not.toContainText('+55 (11)')
  await expect(card).not.toContainText(`${organizations.prefeitura} — Campinas`)
  await expect(card.getByText('Conversar', { exact: true })).toBeVisible()
  await expect(card.getByRole('button', { name: 'Conversar' })).toHaveCount(0)
  await expect(dialog(page)).toContainText(
    'Sem legenda, como o áudio. O cliente toca para conversar ou salvar.',
  )
  await dialog(page).getByRole('button', { name: 'Voltar' }).click()
  await expect(search(page)).toBeVisible()
  await search(page).fill(names.alves)
  await row(page, names.alves).click()

  await dialog(page).getByRole('button', { name: 'Enviar' }).click()
  await expect(dialog(page)).toHaveCount(0)
  const ticketCard = sentCard(page, names.alves)
  await expect(ticketCard.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
  )
  await expect(ticketCard.getByRole('group', { name: `Contato: ${names.alves}` })).toContainText(
    names.alves,
  )
  await expect(ticketCard).not.toContainText(`${organizations.prefeitura} — Campinas`)
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toBeFocused()

  const ticketId = (await page.request
    .get(`/api/sectors/${sector.id}/tickets`)
    .then((r) => r.json())) as {
    id: number
    contact: { name: string }
  }[]
  const ticket = ticketId.find((item) => item.contact.name === 'Paula Cliente')!.id
  const list = await messages(page, ticket)
  const last = list.at(-1)!
  expect(last.type).toBe('contact')
  expect(last.status).toBe('sent')
  expect(last.body).toBeNull()
  expect(last.contactCards[0].name).toBe(names.alves)
  expect(last.contactCards[0].phones[0].phone).toBe(phones.alves)
  expect(last.contactCards[0].organization).toContain('Campinas')
})

test('a busca abre em Meu setor, mostra todos com a opção e deixa de fora contato de outro setor e não cadastrado', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector } = await openOwnTicket(page, request, baseURL!)
  const { id } = unique()
  const other = await seedSector(baseURL!)
  const names = { own: `Bruno ${id} Setor`, other: `Bia ${id} Outro`, unknown: `Zeca ${id} Sem` }
  await seedContacts(
    baseURL!,
    sector.id,
    [{ name: `Órgão ${id}`, municipality: 'Itu' }],
    [
      { name: names.own, phone: `5511${id.slice(-9)}`, organization: 0 },
      {
        name: names.other,
        phone: `5511${String(Number(id.slice(-9)) + 1).padStart(9, '0')}`,
        organization: 0,
        sector: other.sector.id,
      },
    ],
  )
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${id}-desconhecido`,
    phone: unique().phone,
    contactName: names.unknown,
    body: 'Oi',
  })

  await openSendContact(page)
  await expect(dialog(page).locator('[data-filter-tag="setor"]')).toContainText(
    `Setor: ${sector.name}`,
  )
  await search(page).fill(names.own)
  await expect(row(page, names.own)).toBeVisible()
  await search(page).fill(names.other)
  await expect(empty(page)).toBeVisible()

  await dialog(page).getByRole('button', { name: 'Remover filtro Setor' }).click()
  await search(page).fill(names.other)
  await expect(row(page, names.other)).toBeVisible()

  await search(page).fill(names.unknown)
  await expect(empty(page)).toBeVisible()
})

test('Voltar na prévia devolve à mesma lista, com a busca, os filtros e o foco, e Cancelar fecha sem enviar nada', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector } = await openOwnTicket(page, request, baseURL!)
  const { id } = unique()
  const other = await seedSector(baseURL!)
  const name = `Célia ${id} Rocha`
  await seedContacts(
    baseURL!,
    sector.id,
    [{ name: `Órgão ${id}`, municipality: 'Itu' }],
    [{ name, phone: `55119${id.slice(-8)}`, organization: 0, sector: other.sector.id }],
  )
  const ticket = (
    (await (await page.request.get(`/api/sectors/${sector.id}/tickets`)).json()) as {
      id: number
      contact: { name: string }
    }[]
  ).find((item) => item.contact.name === 'Paula Cliente')!.id
  const before = await messages(page, ticket)
  await openSendContact(page)
  await dialog(page).getByRole('button', { name: 'Remover filtro Setor' }).click()
  await search(page).fill(`Célia ${id}`)
  await row(page, name).click()
  const card = dialog(page).getByRole('group', { name: new RegExp(`^Contato: ${name}$`) })
  await expect(card).toBeVisible()

  await dialog(page).getByRole('button', { name: 'Voltar' }).click()
  await expect(search(page)).toHaveValue(`Célia ${id}`)
  await expect(dialog(page).locator('[data-filter-tag="setor"]')).toHaveCount(0)
  await expect(row(page, name)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(card).toBeVisible()

  await dialog(page).getByRole('button', { name: 'Cancelar' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toBeFocused()
  expect(await messages(page, ticket)).toEqual(before)
})

test('Voltar preserva a página da lista, e reabrir a janela recomeça o estado', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector } = await openOwnTicket(page, request, baseURL!)
  const { id } = unique()
  const marker = Array.from(
    { length: 4 },
    () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(Math.random() * 26)],
  ).join('')
  const names = Array.from(
    { length: 21 },
    (_, index) => `Volta ${marker} ${String(index + 1).padStart(2, '0')}`,
  )
  await seedContacts(
    baseURL!,
    sector.id,
    [{ name: `Órgão ${marker}`, municipality: 'Itu' }],
    names.map((name, index) => ({
      name,
      phone: `5511${id.slice(0, 5)}${String(index).padStart(3, '0')}`,
      organization: 0,
    })),
  )

  await openSendContact(page)
  await search(page).fill(`Volta ${marker}`)
  const rows = results(page)
    .getByRole('row')
    .filter({ hasText: `Volta ${marker}` })
  await expect(rows).toHaveCount(10)
  await dialog(page).getByRole('combobox', { name: 'Por página' }).click()
  await page.getByRole('option', { name: '20', exact: true }).click()
  await expect(rows).toHaveCount(20)
  await dialog(page)
    .getByRole('navigation', { name: 'Paginação' })
    .getByRole('button', { name: 'Próxima' })
    .click()
  await expect(rows).toHaveCount(1)
  await expect(dialog(page).getByText('Página 2 de 2 · 21 contatos')).toBeVisible()

  const last = row(page, names[20])
  await last.click()
  await expect(
    dialog(page).getByRole('group', { name: new RegExp(`^Contato: ${names[20]}$`) }),
  ).toBeVisible()

  await dialog(page).getByRole('button', { name: 'Voltar' }).click()
  await expect(rows).toHaveCount(1)
  await expect(dialog(page).getByText('Página 2 de 2 · 21 contatos')).toBeVisible()
  await expect(last).toBeFocused()
  await expect(last).toBeVisible()

  await dialog(page).getByRole('button', { name: 'Cancelar' }).click()
  await expect(dialog(page)).toHaveCount(0)
  await openSendContact(page)
  await expect(search(page)).toHaveValue('')
  await expect(dialog(page).locator('[data-filter-tag="setor"]')).toContainText(
    `Setor: ${sector.name}`,
  )
  await expect(dialog(page).getByRole('combobox', { name: 'Por página' })).toContainText('10')
  await expect(dialog(page).getByText(/Página 1 de 3 · 21 contatos/)).toBeVisible()
})

test('a linha é alcançável por Tab e escolhida com Espaço na lista de contatos', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector } = await openOwnTicket(page, request, baseURL!)
  const { id } = unique()
  const marker = Array.from(
    { length: 4 },
    () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(Math.random() * 26)],
  ).join('')
  const names = [1, 2, 3].map((index) => `Seta ${marker} ${index}`)
  await seedContacts(
    baseURL!,
    sector.id,
    [{ name: `Órgão ${marker}`, municipality: 'Itu' }],
    names.map((name, index) => ({
      name,
      phone: `5511${id.slice(0, 5)}9${String(index).padStart(3, '0')}`,
      organization: 0,
    })),
  )

  await openSendContact(page)
  await search(page).fill(`Seta ${marker}`)
  await expect(
    results(page)
      .getByRole('row')
      .filter({ hasText: `Seta ${marker}` }),
  ).toHaveCount(3)

  await tabTo(page, row(page, names[0]))
  await expect(row(page, names[0])).toBeFocused()
  await page.keyboard.press('Space')
  await expect(
    dialog(page).getByRole('group', { name: new RegExp(`^Contato: ${names[0]}$`) }),
  ).toBeVisible()
})

test('o fluxo inteiro funciona pelo teclado, com nomes acessíveis', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector } = await openOwnTicket(page, request, baseURL!)
  const { id } = unique()
  const name = `Dora ${id} Lima`
  const phoneNumber = `55119${id.slice(-8)}`
  await seedContacts(
    baseURL!,
    sector.id,
    [{ name: `Órgão ${id}`, municipality: 'Itu' }],
    [{ name, phone: phoneNumber, organization: 0 }],
  )

  const trigger = page.getByRole('button', { name: 'Anexar arquivo' })
  await trigger.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menuitem', { name: 'Arquivo', exact: true })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByRole('menuitem', { name: 'Contato', exact: true })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(dialog(page)).toBeVisible()
  await expect(search(page)).toBeFocused()

  await page.keyboard.type(name)
  await expect(row(page, name)).toBeVisible()
  await tabTo(page, row(page, name))
  await page.keyboard.press('Enter')
  const card = dialog(page).getByRole('group', { name: new RegExp(`^Contato: ${name}$`) })
  await expect(card).toBeVisible()

  const preview = dialog(page).locator('[data-slot="contact-preview"]')
  await expect(preview).toBeFocused()
  const focusRing = await preview.evaluate((el) => {
    const style = getComputedStyle(el)
    return { style: style.outlineStyle, width: style.outlineWidth, offset: style.outlineOffset }
  })
  expect(focusRing).toEqual({ style: 'solid', width: '2px', offset: '2px' })

  await tabTo(page, dialog(page).getByRole('button', { name: 'Voltar' }))
  await page.keyboard.press('Tab')
  await expect(dialog(page).getByRole('button', { name: 'Cancelar' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(dialog(page).getByRole('button', { name: 'Enviar' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(dialog(page)).toHaveCount(0)
  await expect(sentCard(page, name).locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
  )
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toBeFocused()
})

test('Esc fecha a janela e o foco volta ao campo de mensagem; "Arquivo" pelo menu segue anexando', async ({
  page,
  request,
  baseURL,
}) => {
  const { conversation } = await openOwnTicket(page, request, baseURL!)

  await openSendContact(page)
  await page.keyboard.press('Escape')
  await expect(dialog(page)).toHaveCount(0)
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toBeFocused()

  await page.getByRole('button', { name: 'Anexar arquivo' }).click()
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('menuitem', { name: 'Arquivo', exact: true }).click()
  await (
    await chooser
  ).setFiles({ name: 'balancete.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') })
  await expect(conversation.getByText('balancete.pdf')).toBeVisible()
})

test('quem não é o responsável não vê o menu do anexo', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  await openOwnTicket(page, request, baseURL!)
  const other = await seedSector(baseURL!)

  const context = await browser.newContext()
  const outsider = await context.newPage()
  await signIn(outsider, other.agent, userPassword)
  const { phone: rita } = unique()
  await phone(request, other.sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: rita,
    contactName: 'Rita Cliente',
    body: 'Bom dia',
  })
  await openQueued(outsider, 'Rita Cliente', rita, other.sector.id)
  await expect(outsider.getByRole('button', { name: 'Anexar arquivo' })).toHaveCount(0)
  await expect(outsider.getByRole('button', { name: 'Contato', exact: true })).toHaveCount(0)
  await context.close()
})
