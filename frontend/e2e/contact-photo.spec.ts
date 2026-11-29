import { execFileSync } from 'node:child_process'
import {
  expect,
  request as apiRequest,
  test,
  type APIRequestContext,
  type Page,
} from '@playwright/test'
import {
  admin,
  json,
  ok,
  seedDirectory,
  seedSector,
  signIn,
  unique,
  userPassword,
} from './fixtures'

// Banco dos testes ponta a ponta criado pelo make test-e2e; um nome próprio permite rodar o
// arquivo sozinho sem o contêiner de outra execução.
const dbContainer = process.env.XET_E2E_DB_CONTAINER ?? 'xet-e2e-db'

type ListTicket = {
  id: number
  status: string
  contact: { id: number; name: string; photoVersion: string | null }
}

type ContactPage = {
  items: { id: number; name: string; photoVersion: string | null }[]
}

// Liga o número do setor pelo adaptador falso: conectar e o celular ler o QR code.
async function connectSector(baseURL: string, request: APIRequestContext, sectorId: number) {
  const api = await apiRequest.newContext({ baseURL })
  expect(
    (
      await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } })
    ).ok(),
  ).toBeTruthy()
  expect((await api.post(`/api/sectors/${sectorId}/connection`)).ok()).toBeTruthy()
  await api.dispose()
  ok(await request.post(`/api/test/messaging/sectors/${sectorId}/pair`))
}

// Mensagem recebida do contato: abre o chamado e, com ele, a busca da foto (spec #482).
async function receive(api: APIRequestContext, sectorId: number, phone: string, name?: string) {
  ok(
    await api.post(`/api/test/messaging/sectors/${sectorId}/receive`, {
      data: {
        externalMessageId: `E2E-${unique().id}`,
        phone,
        contactName: name,
        body: 'Bom dia',
      },
    }),
  )
}

// A foto do contato no fake: gera uma imagem nova a cada chamada, como a troca no WhatsApp.
async function setProfilePicture(api: APIRequestContext, sectorId: number, phone: string) {
  ok(
    await api.post(`/api/test/messaging/sectors/${sectorId}/profile-picture`, {
      data: { contactId: `${phone}@s.whatsapp.net` },
    }),
  )
}

async function ticketsOf(api: APIRequestContext, sectorId: number) {
  return json<ListTicket[]>(await api.get(`/api/sectors/${sectorId}/tickets`))
}

async function contactVersion(api: APIRequestContext, contactId: number, name: string) {
  const page = await json<ContactPage>(await api.get(`/api/contacts?q=${encodeURIComponent(name)}`))
  return page.items.find((contact) => contact.id === contactId)?.photoVersion ?? null
}

// A linha da Fila: o item da lista que tem o botão de assumir do contato.
const queueRow = (page: Page, name: string) =>
  page
    .getByRole('listitem')
    .filter({ has: page.getByRole('button', { name: `Assumir chamado de ${name}` }) })

// A linha da tela Contatos, achada pelo nome do contato.
const contactRow = (page: Page, name: string) => page.getByRole('row').filter({ hasText: name })

test('foto do contato nas listas e nos contatos', async ({ page, request, baseURL }) => {
  const { sector, agent } = await seedSector(baseURL!)
  // O segundo setor serve para criar outro chamado do mesmo contato, o que refaz a busca da foto.
  const { sector: otherSector } = await seedSector(baseURL!)
  await connectSector(baseURL!, request, sector.id)
  await connectSector(baseURL!, request, otherSector.id)

  const api = request
  ok(await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } }))

  const withPhoto = unique()
  const photoName = `Com Foto ${withPhoto.id}`
  const withoutPhoto = unique()
  const plainName = `Sem Foto ${withoutPhoto.id}`
  const onlyPhone = unique()
  // Sem nome no perfil, o contato fica com o próprio telefone no nome (spec #482).
  const phoneName = onlyPhone.phone

  await setProfilePicture(api, sector.id, withPhoto.phone)
  await receive(api, sector.id, withPhoto.phone, photoName)
  await receive(api, sector.id, withoutPhoto.phone, plainName)
  await receive(api, sector.id, onlyPhone.phone)

  // A foto é buscada fora da criação do chamado: espera a versão chegar nos dados da lista.
  await expect
    .poll(
      async () =>
        (await ticketsOf(api, sector.id)).find((ticket) => ticket.contact.name === photoName)
          ?.contact.photoVersion,
      { timeout: 15_000 },
    )
    .toBeTruthy()
  const tickets = await ticketsOf(api, sector.id)
  const photoTicket = tickets.find((ticket) => ticket.contact.name === photoName)!
  const photoVersion = photoTicket.contact.photoVersion!
  const contactId = photoTicket.contact.id
  // Contatos sem foto continuam sem versão, para a tela cair nas iniciais e no ícone.
  for (const name of [plainName, phoneName]) {
    expect(tickets.find((ticket) => ticket.contact.name === name)?.contact.photoVersion).toBeNull()
  }

  await signIn(page, agent, userPassword)

  // Fila: a foto, as iniciais e o ícone convivem na mesma lista.
  const photoRow = queueRow(page, photoName)
  await expect(photoRow).toBeVisible()
  const photoAvatar = photoRow.getByTestId('contact-avatar')
  await expect(photoAvatar).toHaveAttribute('data-kind', 'photo')
  const image = photoAvatar.locator('img')
  await expect(image).toHaveAttribute('alt', photoName)
  await expect(image).toHaveAttribute('loading', 'lazy')
  await expect(image).toHaveAttribute(
    'src',
    `/api/contacts/${contactId}/photo/thumbnail?v=${photoVersion}`,
  )
  // A miniatura é da nossa API, entregue a quem está logado, e carrega de verdade.
  await expect
    .poll(() => image.evaluate((node) => (node as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0)
  // A foto não é link: o clique da linha continua sendo o do chamado.
  await expect(photoAvatar.locator('a')).toHaveCount(0)

  const plainAvatar = queueRow(page, plainName).getByTestId('contact-avatar')
  await expect(plainAvatar).toHaveAttribute('data-kind', 'initials')
  await expect(plainAvatar).toContainText('SF')
  await expect(plainAvatar.locator('img')).toHaveCount(0)
  // Iniciais são decorativas: o leitor de tela não as anuncia.
  await expect(plainAvatar.locator('span[aria-hidden="true"]')).toHaveText('SF')

  const iconAvatar = queueRow(page, phoneName).getByTestId('contact-avatar')
  await expect(iconAvatar).toHaveAttribute('data-kind', 'icon')
  await expect(iconAvatar.locator('svg')).toHaveCount(1)
  await expect(iconAvatar.locator('img')).toHaveCount(0)
  await expect(iconAvatar.locator('span[aria-hidden="true"]')).toHaveCount(1)

  // Assumir pelo botão da Fila continua levando ao chamado, e a foto aparece em Meus chamados.
  await page.getByRole('button', { name: `Assumir chamado de ${photoName}` }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${photoTicket.id}$`))
  const mineLink = page
    .getByRole('navigation', { name: 'Meus chamados' })
    .getByRole('link')
    .filter({ hasText: photoName })
  await expect(mineLink).toBeVisible()
  await expect(mineLink.getByTestId('contact-avatar')).toHaveAttribute('data-kind', 'photo')
  // O clique na linha abre o chamado, como antes da foto.
  await mineLink.click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${photoTicket.id}$`))

  // Contatos: cada linha mostra a miniatura, as iniciais ou o ícone, conforme o contato.
  await page.getByRole('link', { name: 'Contatos', exact: true }).click()
  const search = page.getByRole('searchbox', { name: 'Buscar contatos' })

  await search.fill(photoName)
  const photoContact = contactRow(page, photoName)
  await expect(photoContact).toBeVisible()
  await expect(photoContact.getByTestId('contact-avatar')).toHaveAttribute('data-kind', 'photo')
  await expect(photoContact.locator('img')).toHaveAttribute('alt', photoName)

  await search.fill(plainName)
  const plainContact = contactRow(page, plainName)
  await expect(plainContact).toBeVisible()
  await expect(plainContact.getByTestId('contact-avatar')).toHaveAttribute('data-kind', 'initials')
  await expect(plainContact.getByTestId('contact-avatar')).toContainText('SF')

  await search.fill(phoneName)
  const phoneContact = contactRow(page, phoneName)
  await expect(phoneContact).toBeVisible()
  await expect(phoneContact.getByTestId('contact-avatar')).toHaveAttribute('data-kind', 'icon')

  // Troca a foto no fake e refaz a busca (mais de 24 h depois, pelo banco): a versão muda e a
  // tela pede a imagem nova pelo ?v=, sem foto velha do cache.
  await setProfilePicture(api, otherSector.id, withPhoto.phone)
  execFileSync('docker', [
    'exec',
    dbContainer,
    'psql',
    '-U',
    'xet',
    '-d',
    'xet',
    '-v',
    'ON_ERROR_STOP=1',
    '-c',
    `UPDATE contacts SET photo_checked_at = now() - interval '25 hours' WHERE id = ${contactId}`,
  ])
  await receive(api, otherSector.id, withPhoto.phone)

  await expect
    .poll(async () => contactVersion(api, contactId, photoName), { timeout: 15_000 })
    .not.toBe(photoVersion)
  const newVersion = await contactVersion(api, contactId, photoName)
  expect(newVersion).toBeTruthy()

  await page.reload()
  await page.getByRole('searchbox', { name: 'Buscar contatos' }).fill(photoName)
  const changed = contactRow(page, photoName)
  await expect(changed).toBeVisible()
  const changedImage = changed.getByTestId('contact-avatar').locator('img')
  await expect(changedImage).toHaveAttribute(
    'src',
    `/api/contacts/${contactId}/photo/thumbnail?v=${newVersion}`,
  )
  await expect
    .poll(() => changedImage.evaluate((node) => (node as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0)
})

// O cabeçalho da tela Chamados e o da ficha do atendimento: a foto ao lado do nome, a lupa e o
// clique abrindo a foto grande (spec #482, #490). O cabeçalho é o segundo `header` da página: o
// primeiro é o do aplicativo.
const ticketHeader = (page: Page, name: string) =>
  page.locator('header').filter({ has: page.getByRole('heading', { name, level: 1 }) })

test('foto no cabeçalho do chamado e da ficha, com a foto grande', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, request, sector.id)
  const api = request
  ok(await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } }))

  const withPhoto = unique()
  const photoName = `Foto Cabecalho ${withPhoto.id}`
  const plain = unique()
  const plainName = `Sem Foto ${plain.id}`
  const onlyPhone = unique()
  const phoneName = onlyPhone.phone

  // O contato cadastrado com órgão é o que permite encerrar o chamado e chegar à ficha.
  const [organization] = await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${withPhoto.id}` }],
    [{ name: photoName, phone: withPhoto.phone, organization: 0, sector: sector.id }],
  )
  const module = await json<{ id: number }>(
    await api.post(`/api/sectors/${sector.id}/modules`, {
      data: { name: `Certidões ${withPhoto.id}` },
    }),
  )

  // A foto precisa existir no contato antes do chamado: é a criação do chamado que a busca.
  await setProfilePicture(api, sector.id, withPhoto.phone)
  await receive(api, sector.id, withPhoto.phone, photoName)
  await receive(api, sector.id, plain.phone, plainName)
  await receive(api, sector.id, onlyPhone.phone)

  await expect
    .poll(
      async () =>
        (await ticketsOf(api, sector.id)).find((ticket) => ticket.contact.name === photoName)
          ?.contact.photoVersion,
      { timeout: 15_000 },
    )
    .toBeTruthy()
  const active = await ticketsOf(api, sector.id)
  const firstTicket = active.find((ticket) => ticket.contact.name === photoName)!
  const contactId = firstTicket.contact.id
  const photoVersion = firstTicket.contact.photoVersion!

  // Encerra o primeiro chamado pela API, para abrir a ficha do atendimento.
  const agentApi = await apiRequest.newContext({ baseURL })
  ok(await agentApi.post('/api/auth/login', { data: { email: agent, password: userPassword } }))
  ok(await agentApi.post(`/api/tickets/${firstTicket.id}/assign`))
  ok(
    await agentApi.post(`/api/tickets/${firstTicket.id}/close`, {
      data: {
        subject: 'Certidão',
        resolution: 'Emitida a segunda via da certidão.',
        moduleIds: [module.id],
        organizationId: organization.id,
      },
    }),
  )
  await agentApi.dispose()

  // O chamado encerrado não segura o contato: a mensagem nova abre outro, na fila.
  await receive(api, sector.id, withPhoto.phone, photoName)
  await expect
    .poll(
      async () =>
        (await ticketsOf(api, sector.id)).some(
          (ticket) => ticket.contact.name === photoName && ticket.id !== firstTicket.id,
        ),
      { timeout: 15_000 },
    )
    .toBe(true)
  const openTicket = (await ticketsOf(api, sector.id)).find(
    (ticket) => ticket.contact.name === photoName && ticket.id !== firstTicket.id,
  )!

  await signIn(page, agent, userPassword)

  // Ficha do atendimento encerrado.
  await page.goto(`/atendimentos/${firstTicket.id}`)
  const header = ticketHeader(page, photoName)
  const photoButton = header.getByRole('button', { name: `Ver foto de ${photoName}` })
  await expect(photoButton).toBeVisible()
  const headerAvatar = photoButton.getByTestId('contact-avatar')
  await expect(headerAvatar).toHaveAttribute('data-kind', 'photo')
  const thumbnail = headerAvatar.locator('img')
  await expect(thumbnail).toHaveAttribute('alt', photoName)
  await expect(thumbnail).toHaveAttribute(
    'src',
    `/api/contacts/${contactId}/photo/thumbnail?v=${photoVersion}`,
  )
  await expect
    .poll(() => thumbnail.evaluate((node) => (node as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0)
  // A lupa no canto marca que a foto do cabeçalho amplia; nas listas ela não existe.
  await expect(photoButton.locator('svg')).toHaveCount(1)

  // Abrir com clique: a foto inteira, pelo endereço da foto completa, com o nome acessível.
  await photoButton.click()
  const viewer = page.getByRole('dialog', { name: `Foto de ${photoName}` })
  await expect(viewer).toBeVisible()
  const full = viewer.locator('img')
  await expect(full).toHaveAttribute('alt', `Foto de ${photoName}`)
  // O nome do contato fica embaixo da foto, como no protótipo.
  await expect(viewer.getByText(photoName, { exact: true })).toBeVisible()
  await expect(full).toHaveAttribute('src', `/api/contacts/${contactId}/photo?v=${photoVersion}`)
  await expect
    .poll(() => full.evaluate((node) => (node as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0)
  // Foco preso na janela: Tab e Shift+Tab não escapam para a tela de trás.
  const closeButton = viewer.getByRole('button', { name: 'Fechar' })
  await expect(closeButton).toBeFocused()
  for (const key of ['Tab', 'Shift+Tab', 'Tab', 'Tab'] as const) {
    await page.keyboard.press(key)
    await expect(viewer.locator(':focus')).toHaveCount(1)
  }
  await expect(closeButton).toBeFocused()
  // E, ao fechar com Esc, de volta ao botão que abriu.
  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()
  await expect(photoButton).toBeFocused()

  // E com o X, no mesmo lugar.
  await photoButton.click()
  await expect(viewer).toBeVisible()
  await viewer.getByRole('button', { name: 'Fechar' }).click()
  await expect(viewer).toBeHidden()
  await expect(photoButton).toBeFocused()

  // O clique no nome continua sendo só o nome: não abre a foto grande.
  await header.getByRole('heading', { name: photoName, level: 1 }).click()
  await expect(viewer).toHaveCount(0)

  // Tela Chamados: o mesmo cabeçalho, com a foto e a foto grande.
  await page.goto(`/chamados/${openTicket.id}`)
  const openHeader = ticketHeader(page, photoName)
  const openPhoto = openHeader.getByRole('button', { name: `Ver foto de ${photoName}` })
  await expect(openPhoto).toBeVisible()
  await expect(openPhoto.getByTestId('contact-avatar')).toHaveAttribute('data-kind', 'photo')
  await openPhoto.click()
  await expect(viewer).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()
  // As ações do cabeçalho continuam iguais: o menu ⋯ abre sem tocar na foto.
  await openHeader.getByRole('button', { name: 'Mais ações' }).click()
  await expect(page.getByRole('menu')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toBeHidden()
  // A foto nas listas continua sem ampliar.
  await expect(page.getByRole('button', { name: `Ver foto de ${photoName}` })).toHaveCount(1)

  // Sem foto: as iniciais no cabeçalho, e nada de lupa nem janela.
  await page.goto(`/chamados/${active.find((ticket) => ticket.contact.name === plainName)!.id}`)
  const plainHeader = ticketHeader(page, plainName)
  const plainAvatar = plainHeader.getByTestId('contact-avatar')
  await expect(plainAvatar).toHaveAttribute('data-kind', 'initials')
  await expect(plainAvatar).toContainText('SF')
  await expect(plainHeader.getByRole('button', { name: `Ver foto de ${plainName}` })).toHaveCount(0)

  // Nome que é só o telefone: o ícone de pessoa.
  await page.goto(`/chamados/${active.find((ticket) => ticket.contact.name === phoneName)!.id}`)
  const phoneHeader = ticketHeader(page, phoneName)
  const phoneAvatar = phoneHeader.getByTestId('contact-avatar')
  await expect(phoneAvatar).toHaveAttribute('data-kind', 'icon')
  await expect(phoneAvatar.locator('svg')).toHaveCount(1)
})
