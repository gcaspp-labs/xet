import { execFileSync } from 'node:child_process'
import {
  expect,
  request as apiRequest,
  test,
  type APIRequestContext,
  type Page,
} from '@playwright/test'
import { admin, json, ok, seedSector, signIn, unique, userPassword } from './fixtures'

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
