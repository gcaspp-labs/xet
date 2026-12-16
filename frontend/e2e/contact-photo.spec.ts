import { execFileSync } from 'node:child_process'
import { expect, request as apiRequest, type APIRequestContext, type Page } from '@playwright/test'
import {
  admin,
  e2eDbContainer,
  json,
  ok,
  seedDirectory,
  seedSector,
  signIn,
  test,
  unique,
  userPassword,
} from './fixtures'

const dbContainer = e2eDbContainer

type ListTicket = {
  id: number
  status: string
  contact: { id: number; name: string; photoVersion: string | null }
}

type ContactPage = {
  items: { id: number; name: string; photoVersion: string | null }[]
}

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

const queueRow = (page: Page, name: string) =>
  page
    .getByRole('listitem')
    .filter({ has: page.getByRole('button', { name: `Assumir chamado de ${name}` }) })

const contactRow = (page: Page, name: string) => page.getByRole('row').filter({ hasText: name })

test('foto do contato nas listas e nos contatos', async ({ page, request, baseURL }) => {
  const { sector, agent } = await seedSector(baseURL!)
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
  const phoneName = onlyPhone.phone

  await setProfilePicture(api, sector.id, withPhoto.phone)
  await receive(api, sector.id, withPhoto.phone, photoName)
  await receive(api, sector.id, withoutPhoto.phone, plainName)
  await receive(api, sector.id, onlyPhone.phone)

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
  for (const name of [plainName, phoneName]) {
    expect(tickets.find((ticket) => ticket.contact.name === name)?.contact.photoVersion).toBeNull()
  }

  await signIn(page, agent, userPassword)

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
  await expect
    .poll(() => image.evaluate((node) => (node as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0)
  await expect(photoAvatar.locator('a')).toHaveCount(0)

  const plainAvatar = queueRow(page, plainName).getByTestId('contact-avatar')
  await expect(plainAvatar).toHaveAttribute('data-kind', 'initials')
  await expect(plainAvatar).toContainText('SF')
  await expect(plainAvatar.locator('img')).toHaveCount(0)
  await expect(plainAvatar.locator('span[aria-hidden="true"]')).toHaveText('SF')

  const iconAvatar = queueRow(page, phoneName).getByTestId('contact-avatar')
  await expect(iconAvatar).toHaveAttribute('data-kind', 'icon')
  await expect(iconAvatar.locator('svg')).toHaveCount(1)
  await expect(iconAvatar.locator('img')).toHaveCount(0)
  await expect(iconAvatar.locator('span[aria-hidden="true"]')).toHaveCount(1)

  await page.getByRole('button', { name: `Assumir chamado de ${photoName}` }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${photoTicket.id}$`))
  const mineLink = page
    .getByRole('navigation', { name: 'Meus chamados' })
    .getByRole('link')
    .filter({ hasText: photoName })
  await expect(mineLink).toBeVisible()
  await expect(mineLink.getByTestId('contact-avatar')).toHaveAttribute('data-kind', 'photo')
  await mineLink.click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${photoTicket.id}$`))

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
  await expect(photoButton.locator('svg')).toHaveCount(1)

  await photoButton.click()
  const viewer = page.getByRole('dialog', { name: `Foto de ${photoName}` })
  await expect(viewer).toBeVisible()
  await expect(page.locator('[data-slot="photo-viewer-overlay"]')).toHaveCSS(
    'background-color',
    /^rgba\((0, 0, 0|10, 14, 16), 0\.[4-8]\d*\)$/,
  )
  await expect(viewer.getByRole('link', { name: /Baixar/ })).toHaveCount(0)
  await expect(viewer.getByText(/Baixar/)).toHaveCount(0)
  const full = viewer.locator('img')
  await expect(full).toHaveAttribute('alt', `Foto de ${photoName}`)
  await expect(viewer.getByText(photoName, { exact: true })).toBeVisible()
  await expect(full).toHaveAttribute('src', `/api/contacts/${contactId}/photo?v=${photoVersion}`)
  await expect
    .poll(() => full.evaluate((node) => (node as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0)
  const backButton = viewer.getByRole('button', { name: 'Voltar' })
  const closeButton = viewer.getByRole('button', { name: 'Fechar' })
  await expect(backButton).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(closeButton).toBeFocused()
  await expect(closeButton).toHaveCSS('outline-width', '2px')
  await page.keyboard.press('Tab')
  await expect(backButton).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(closeButton).toBeFocused()
  await expect(viewer.locator(':focus')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()
  await expect(photoButton).toBeFocused()

  await photoButton.click()
  await expect(viewer).toBeVisible()
  await viewer.getByRole('button', { name: 'Fechar' }).click()
  await expect(viewer).toBeHidden()
  await expect(photoButton).toBeFocused()

  await header.getByRole('heading', { name: photoName, level: 1 }).click()
  await expect(viewer).toHaveCount(0)

  await page.goto(`/chamados/${openTicket.id}`)
  const openHeader = ticketHeader(page, photoName)
  const openPhoto = openHeader.getByRole('button', { name: `Ver foto de ${photoName}` })
  await expect(openPhoto).toBeVisible()
  await expect(openPhoto.getByTestId('contact-avatar')).toHaveAttribute('data-kind', 'photo')
  await openPhoto.click()
  await expect(viewer).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()
  await openHeader.getByRole('button', { name: 'Mais ações' }).click()
  await expect(page.getByRole('menu')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toBeHidden()
  await expect(page.getByRole('button', { name: `Ver foto de ${photoName}` })).toHaveCount(1)

  await page.goto(`/chamados/${active.find((ticket) => ticket.contact.name === plainName)!.id}`)
  const plainHeader = ticketHeader(page, plainName)
  const plainAvatar = plainHeader.getByTestId('contact-avatar')
  await expect(plainAvatar).toHaveAttribute('data-kind', 'initials')
  await expect(plainAvatar).toContainText('SF')
  await expect(plainHeader.getByRole('button', { name: `Ver foto de ${plainName}` })).toHaveCount(0)

  await page.goto(`/chamados/${active.find((ticket) => ticket.contact.name === phoneName)!.id}`)
  const phoneHeader = ticketHeader(page, phoneName)
  const phoneAvatar = phoneHeader.getByTestId('contact-avatar')
  await expect(phoneAvatar).toHaveAttribute('data-kind', 'icon')
  await expect(phoneAvatar.locator('svg')).toHaveCount(1)
})

test('foto na ficha do contato, aberta pelos Contatos e pelo chamado', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, request, sector.id)
  const api = request
  ok(await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } }))

  const withPhoto = unique()
  const photoName = `Ficha Foto ${withPhoto.id}`
  const plain = unique()
  const plainName = `Ficha Sem Foto ${plain.id}`
  const onlyPhone = unique()
  const phoneName = onlyPhone.phone
  const fromTicket = unique()
  const ticketName = `Ficha Chamado ${fromTicket.id}`

  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura Ficha ${withPhoto.id}` }],
    [
      { name: photoName, phone: withPhoto.phone, organization: 0, sector: sector.id },
      { name: plainName, phone: plain.phone, organization: 0, sector: sector.id },
      { name: phoneName, phone: onlyPhone.phone, organization: 0, sector: sector.id },
    ],
  )
  await setProfilePicture(api, sector.id, withPhoto.phone)
  await receive(api, sector.id, withPhoto.phone, photoName)
  await receive(api, sector.id, plain.phone, plainName)
  await receive(api, sector.id, onlyPhone.phone)

  await setProfilePicture(api, sector.id, fromTicket.phone)
  await receive(api, sector.id, fromTicket.phone, ticketName)

  const waitForPhoto = (name: string) =>
    expect
      .poll(
        async () =>
          (await ticketsOf(api, sector.id)).find((ticket) => ticket.contact.name === name)?.contact
            .photoVersion,
        { timeout: 15_000 },
      )
      .toBeTruthy()
  await waitForPhoto(photoName)
  await waitForPhoto(ticketName)

  const tickets = await ticketsOf(api, sector.id)
  const photoTicket = tickets.find((ticket) => ticket.contact.name === photoName)!
  const photoContactId = photoTicket.contact.id
  const photoVersion = photoTicket.contact.photoVersion!
  const ticket = tickets.find((entity) => entity.contact.name === ticketName)!

  await signIn(page, agent, userPassword)
  await page.getByRole('link', { name: 'Contatos', exact: true }).click()
  const search = page.getByRole('searchbox', { name: 'Buscar contatos' })

  await search.fill(photoName)
  await page.getByRole('button', { name: `Editar ${photoName}` }).click()
  const sheet = page.getByRole('dialog', { name: 'Editar contato' })
  const avatar = sheet.getByTestId('contact-avatar')
  await expect(avatar).toHaveAttribute('data-kind', 'photo')
  await expect(avatar).toHaveCSS('width', '64px')
  const thumbnail = avatar.locator('img')
  await expect(thumbnail).toHaveAttribute('alt', photoName)
  await expect(thumbnail).toHaveAttribute(
    'src',
    `/api/contacts/${photoContactId}/photo/thumbnail?v=${photoVersion}`,
  )
  await expect
    .poll(() => thumbnail.evaluate((node) => (node as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0)
  await expect(sheet.getByText(photoName, { exact: true })).toBeVisible()
  const photoButton = sheet.getByRole('button', { name: `Ver foto de ${photoName}` })
  await expect(photoButton.locator('svg')).toHaveCount(1)

  await photoButton.click()
  const viewer = page.getByRole('dialog', { name: `Foto de ${photoName}` })
  await expect(viewer).toBeVisible()
  const full = viewer.locator('img')
  await expect(full).toHaveAttribute('alt', `Foto de ${photoName}`)
  await expect(full).toHaveAttribute(
    'src',
    `/api/contacts/${photoContactId}/photo?v=${photoVersion}`,
  )
  await expect
    .poll(() => full.evaluate((node) => (node as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0)
  await expect(viewer.getByText(photoName, { exact: true })).toBeVisible()

  await viewer.getByRole('button', { name: 'Fechar' }).click()
  await expect(viewer).toBeHidden()
  await expect(sheet).toBeVisible()
  await photoButton.click()
  await expect(viewer).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()
  await expect(sheet).toBeVisible()

  await expect(sheet.getByLabel('Nome')).toHaveValue(photoName)
  await sheet.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByText('Contato salvo')).toBeVisible()
  await expect(sheet).toBeHidden()
  await expect.poll(async () => contactVersion(api, photoContactId, photoName)).toBe(photoVersion)

  await search.fill(plainName)
  await page.getByRole('button', { name: `Editar ${plainName}` }).click()
  const plainSheet = page.getByRole('dialog', { name: 'Editar contato' })
  const plainAvatar = plainSheet.getByTestId('contact-avatar')
  await expect(plainAvatar).toHaveAttribute('data-kind', 'initials')
  await expect(plainAvatar).toContainText('FS')
  await expect(plainSheet.getByRole('button', { name: `Ver foto de ${plainName}` })).toHaveCount(0)
  await plainSheet.getByRole('button', { name: 'Cancelar' }).click()
  await expect(plainSheet).toBeHidden()

  await search.fill(phoneName)
  await page.getByRole('button', { name: `Editar ${phoneName}` }).click()
  const phoneSheet = page.getByRole('dialog', { name: 'Editar contato' })
  await expect(phoneSheet.getByTestId('contact-avatar')).toHaveAttribute('data-kind', 'icon')
  await phoneSheet.getByRole('button', { name: 'Cancelar' }).click()
  await expect(phoneSheet).toBeHidden()

  await page.goto(`/chamados/${ticket.id}`)
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  await expect(conversation).toContainText('Contato não cadastrado')
  await conversation.getByRole('button', { name: 'Cadastrar contato' }).click()
  const ticketSheet = page.getByRole('dialog', { name: 'Cadastrar contato' })
  const ticketAvatar = ticketSheet.getByTestId('contact-avatar')
  await expect(ticketAvatar).toHaveAttribute('data-kind', 'photo')
  await expect(ticketAvatar).toHaveCSS('width', '64px')
  const ticketPhotoButton = ticketSheet.getByRole('button', { name: `Ver foto de ${ticketName}` })
  await ticketPhotoButton.click()
  const ticketViewer = page.getByRole('dialog', { name: `Foto de ${ticketName}` })
  await expect(ticketViewer).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(ticketViewer).toBeHidden()
  await expect(ticketSheet).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(ticketSheet).toBeVisible()

  await expect(ticketSheet.getByLabel('Nome')).toHaveValue(ticketName)
  await ticketSheet.getByRole('button', { name: 'Salvar nome' }).click()
  await expect(page.getByText('Nome salvo')).toBeVisible()
  await expect(ticketSheet).toBeHidden()
  await expect
    .poll(async () => contactVersion(api, ticket.contact.id, ticketName))
    .toBe(ticket.contact.photoVersion)
})

test('foto de perfil ampliada fecha no celular sem fechar a ficha do contato', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, request, sector.id)
  const api = request
  ok(await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } }))

  const withPhoto = unique()
  const photoName = `Foto Celular ${withPhoto.id}`
  await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura Celular ${withPhoto.id}` }],
    [{ name: photoName, phone: withPhoto.phone, organization: 0, sector: sector.id }],
  )
  await setProfilePicture(api, sector.id, withPhoto.phone)
  await receive(api, sector.id, withPhoto.phone, photoName)
  await expect
    .poll(
      async () =>
        (await ticketsOf(api, sector.id)).find((ticket) => ticket.contact.name === photoName)
          ?.contact.photoVersion,
      { timeout: 15_000 },
    )
    .toBeTruthy()

  await signIn(page, agent, userPassword)
  await page.getByRole('link', { name: 'Contatos', exact: true }).click()
  await page.getByRole('searchbox', { name: 'Buscar contatos' }).fill(photoName)
  await page.getByRole('button', { name: `Editar ${photoName}` }).click()
  const sheet = page.getByRole('dialog', { name: 'Editar contato' })
  await expect(sheet).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  const photoButton = sheet.getByRole('button', { name: `Ver foto de ${photoName}` })
  const viewer = page.getByRole('dialog', { name: `Foto de ${photoName}` })
  const url = page.url()
  const phoneFormatted = `+55 (11) ${withPhoto.id.slice(0, 5)}-${withPhoto.id.slice(5)}`
  const open = async () => {
    await photoButton.click()
    await expect(viewer).toBeVisible()
  }

  await open()
  const voltar = viewer.getByRole('button', { name: 'Voltar' })
  const fechar = viewer.getByRole('button', { name: 'Fechar' })
  await expect(voltar).toBeVisible()
  await expect(fechar).toBeVisible()
  await expect(voltar).toBeFocused()
  await expect(page.locator('[data-slot="photo-viewer-overlay"]')).toHaveCSS(
    'background-color',
    /^rgba\((0, 0, 0|10, 14, 16), 0\.[4-8]\d*\)$/,
  )
  await expect(viewer.getByText(photoName, { exact: true })).toBeVisible()
  await expect(viewer.getByText(phoneFormatted, { exact: true })).toBeVisible()

  await voltar.click()
  await expect(viewer).toBeHidden()
  await expect(sheet).toBeVisible()
  expect(page.url()).toBe(url)

  await open()
  await fechar.click()
  await expect(viewer).toBeHidden()
  await expect(sheet).toBeVisible()
  expect(page.url()).toBe(url)

  await open()
  await page.mouse.click(8, 500)
  await expect(viewer).toBeHidden()
  await expect(sheet).toBeVisible()
  expect(page.url()).toBe(url)

  await open()
  await page.goBack()
  await expect(viewer).toBeHidden()
  await expect(sheet).toBeVisible()
  expect(page.url()).toBe(url)
})
