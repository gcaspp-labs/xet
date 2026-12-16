import { execFileSync } from 'node:child_process'
import { expect, request as apiRequest, type APIRequestContext, type Page } from '@playwright/test'
import {
  admin,
  e2eDbContainer,
  json,
  ok,
  openQueued,
  seedDirectory,
  seedSector,
  signIn,
  test,
  unique,
  userPassword,
} from './fixtures'

const png =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

const image = { type: 'image', media: { data: png, mimeType: 'image/png' } }

async function connectSector(baseURL: string, sectorId: number) {
  const api = await apiRequest.newContext({ baseURL })
  expect(
    (
      await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } })
    ).ok(),
  ).toBeTruthy()
  expect((await api.post(`/api/sectors/${sectorId}/connection`)).ok()).toBeTruthy()
  await api.dispose()
}

async function messaging(
  request: APIRequestContext,
  sectorId: number,
  action: string,
  data?: object,
) {
  const response = await request.post(`/api/test/messaging/sectors/${sectorId}/${action}`, {
    data,
  })
  expect(response.ok()).toBeTruthy()
}

function psql(sql: string) {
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
    sql,
  ])
}

function setSentAt(updates: [string, string][]) {
  psql(
    updates
      .map(
        ([externalId, ago]) =>
          `UPDATE messages SET sent_at = now() - interval '${ago}' WHERE external_message_id = '${externalId}';`,
      )
      .join('\n'),
  )
}

async function agentApiFor(baseURL: string, agent: string) {
  const api = await apiRequest.newContext({ baseURL })
  expect(
    (await api.post('/api/auth/login', { data: { email: agent, password: userPassword } })).ok(),
  ).toBeTruthy()
  return api
}

async function queuedTicketId(api: APIRequestContext, sectorId: number, phone: string) {
  const tickets = await json<{ id: number; contact: { phone: string } }[]>(
    await api.get(`/api/sectors/${sectorId}/tickets`),
  )
  const ticket = tickets.find((item) => item.contact.phone === phone)
  expect(ticket).toBeTruthy()
  return ticket!.id
}

async function closeTicket(
  baseURL: string,
  agent: string,
  sectorId: number,
  phone: string,
  organizationId: number,
  moduleId: number,
) {
  const api = await agentApiFor(baseURL, agent)
  const ticketId = await queuedTicketId(api, sectorId, phone)
  ok(await api.post(`/api/tickets/${ticketId}/assign`))
  ok(
    await api.post(`/api/tickets/${ticketId}/close`, {
      data: {
        subject: 'Fotos',
        resolution: 'Fotos enviadas.',
        moduleIds: [moduleId],
        organizationId,
      },
    }),
  )
  await api.dispose()
  return ticketId
}

async function seedModule(baseURL: string, sectorId: number) {
  const api = await apiRequest.newContext({ baseURL })
  ok(await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } }))
  const module = await json<{ id: number }>(
    await api.post(`/api/sectors/${sectorId}/modules`, { data: { name: 'Folha' } }),
  )
  await api.dispose()
  return module.id
}

const conversation = (page: Page) => page.getByRole('region', { name: 'Conversa', exact: true })
const group = (page: Page, count = 2) =>
  conversation(page).getByRole('group', { name: `Grupo de ${count} fotos` })
const viewer = (page: Page) => page.getByRole('dialog', { name: 'Imagem ampliada' })

test('fotos consecutivas formam grupos por intervalo de até um minuto e quebram por legenda ou mensagem intermediária', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await messaging(request, sector.id, 'pair')
  const { id, phone } = unique()
  const contact = `Clara Fotos ${id}`
  const ext = (label: string) => `E2E-${id}-${label}`
  const receive = async (label: string, data: object) => {
    await messaging(request, sector.id, 'receive', {
      externalMessageId: ext(label),
      phone,
      contactName: contact,
      ...data,
    })
  }

  await receive('start', { body: 'Bom dia' })
  await receive('p1', image)
  await receive('p2', image)
  await receive('cap', { ...image, body: 'Foto com legenda' })
  await receive('e1', image)
  await receive('e2', image)
  await receive('f1', image)
  await receive('f2', image)
  await receive('g1', image)
  await receive('mid', { body: 'Mensagem no meio' })
  await receive('g2', image)
  setSentAt([
    [ext('start'), '40 minutes'],
    [ext('p1'), '35 minutes'],
    [ext('p2'), '34 minutes'],
    [ext('cap'), '30 minutes'],
    [ext('e1'), '29 minutes'],
    [ext('e2'), '28 minutes'],
    [ext('f1'), '25 minutes'],
    [ext('f2'), '23 minutes 59 seconds'],
    [ext('g1'), '20 minutes'],
    [ext('mid'), '19 minutes 30 seconds'],
    [ext('g2'), '19 minutes'],
  ])

  await signIn(page, agent, userPassword)
  await openQueued(page, contact, phone)
  const rows = conversation(page).locator('ol > li')
  await expect(rows).toHaveCount(9)
  await expect(group(page)).toHaveCount(2)
  await expect(rows.nth(0)).toContainText('Bom dia')
  await expect(rows.nth(1).getByRole('group', { name: 'Grupo de 2 fotos' })).toBeVisible()
  await expect(rows.nth(1).getByRole('button', { name: 'Ampliar imagem' })).toHaveCount(2)
  await expect(rows.nth(2)).toContainText('Foto com legenda')
  await expect(rows.nth(2).locator('img[alt="Imagem"]')).toBeVisible()
  await expect(rows.nth(3).getByRole('group', { name: 'Grupo de 2 fotos' })).toBeVisible()
  for (const index of [4, 5, 6, 8]) {
    await expect(rows.nth(index).locator('img[alt="Imagem"]')).toBeVisible()
  }
  await expect(rows.nth(7)).toContainText('Mensagem no meio')
})

test('cada foto do grupo guarda reações, citação, ações, ordem, autoria e situação de envio', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await messaging(request, sector.id, 'pair')
  const { id, phone } = unique()
  const contact = `Clara Marcas ${id}`
  const ext = (label: string) => `E2E-${id}-${label}`
  const receive = async (label: string, data: object) => {
    await messaging(request, sector.id, 'receive', {
      externalMessageId: ext(label),
      phone,
      contactName: contact,
      ...data,
    })
  }

  await receive('target', { body: 'Qual o prazo da nota?' })
  await receive('r1', image)
  await receive('r2', {
    ...image,
    quote: {
      externalMessageId: ext('target'),
      snippet: { type: 'text', text: 'Qual o prazo da nota?' },
    },
  })
  await receive('confirm', {
    body: 'Confirmando a foto',
    quote: {
      externalMessageId: ext('r1'),
      snippet: { type: 'image' },
    },
  })
  setSentAt([
    [ext('target'), '25 minutes'],
    [ext('r1'), '20 minutes'],
    [ext('r2'), '19 minutes 30 seconds'],
    [ext('confirm'), '19 minutes'],
  ])

  await signIn(page, agent, userPassword)
  await openQueued(page, contact, phone)
  const ticketId = Number(page.url().split('/').pop())
  await messaging(request, sector.id, 'react', {
    targetExternalMessageId: ext('r1'),
    phone,
    emoji: '👍',
  })
  await expect
    .poll(async () => {
      const messages = (await (
        await page.request.get(`/api/tickets/${ticketId}/messages`)
      ).json()) as { reactions: { customer: { emoji: string } | null } }[]
      return messages.some((message) => message.reactions.customer?.emoji === '👍')
    })
    .toBe(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: contact })).toBeVisible()
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()

  const inboundGroup = conversation(page)
    .locator('ol > li')
    .filter({ has: page.getByRole('group', { name: 'Grupo de 2 fotos' }) })
    .first()
  await expect(inboundGroup).toHaveAttribute('aria-label', 'Mensagem recebida')
  await expect(inboundGroup.getByRole('img', { name: 'Cliente reagiu com 👍' })).toBeVisible()
  const quoteMark = inboundGroup.getByRole('img', {
    name: 'Citação de Cliente: Qual o prazo da nota?',
  })
  await expect(quoteMark).toBeVisible()
  await expect(quoteMark).toHaveAttribute('title', 'Citação de Cliente: Qual o prazo da nota?')

  await inboundGroup.getByRole('button', { name: 'Ampliar imagem' }).first().hover()
  await inboundGroup.getByRole('button', { name: 'Ações da mensagem' }).first().click()
  await expect(page.getByRole('menuitem', { name: 'Responder' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Editar' })).toHaveCount(0)
  await expect(page.getByRole('menuitem', { name: 'Excluir' })).toHaveCount(0)
  await page.keyboard.press('Escape')

  type ApiMessage = {
    id: number
    direction: string
    type: string
    reactions: { sector: { emoji: string } | null }
  }
  const apiMessages = async () =>
    (await (await page.request.get(`/api/tickets/${ticketId}/messages`)).json()) as ApiMessage[]
  const quotedPhotoId = (await apiMessages())
    .filter((message) => message.direction === 'inbound' && message.type === 'image')
    .sort((a, b) => a.id - b.id)[0].id
  const tiles = inboundGroup.locator('[data-slot="photo-tile"]')
  await expect(tiles).toHaveCount(2)
  await expect(
    conversation(page).locator(`[data-slot="photo-tile"]#message-${quotedPhotoId}`),
  ).toHaveCount(1)
  await tiles.first().getByRole('button', { name: 'Reagir', exact: true }).click()
  const reactionBar = page.getByRole('group', { name: 'Reagir à mensagem' })
  await expect(reactionBar).toBeVisible()
  await reactionBar.getByRole('button', { name: 'Reagir com ❤️' }).click()
  await expect(inboundGroup.getByRole('img', { name: /^Setor reagiu com ❤️/ })).toBeVisible()
  await expect
    .poll(
      async () =>
        (await apiMessages()).find((message) => message.id === quotedPhotoId)?.reactions.sector
          ?.emoji,
    )
    .toBe('❤️')

  await page.evaluate(() => {
    const scrolled: string[] = []
    const state = window as Window & { __photoScrolled?: string[] }
    state.__photoScrolled = scrolled
    const original = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = function (
      this: Element,
      arg?: boolean | ScrollIntoViewOptions,
    ) {
      if (this.id) scrolled.push(this.id)
      original.call(this, arg)
    }
  })
  const citation = conversation(page).getByRole('button', {
    name: 'Citação de Cliente: 🖼️ Imagem',
  })
  await expect(citation).toBeVisible()
  await citation.click()
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as Window & { __photoScrolled?: string[] }).__photoScrolled ?? [],
      ),
    )
    .toContain(`message-${quotedPhotoId}`)

  let sentImages = 0
  for (const name of ['primeira.png', 'segunda.png']) {
    sentImages += 1
    await page.getByLabel('Arquivo para enviar').setInputFiles({
      name,
      mimeType: 'image/png',
      buffer: Buffer.from(png, 'base64'),
    })
    await page.getByRole('button', { name: 'Enviar mensagem' }).click()
    await expect
      .poll(async () => {
        const messages = (await (
          await page.request.get(`/api/tickets/${ticketId}/messages`)
        ).json()) as { direction: string; type: string; status: string }[]
        return messages.filter(
          (message) =>
            message.direction === 'outbound' &&
            message.type === 'image' &&
            ['sent', 'delivered', 'read'].includes(message.status),
        ).length
      })
      .toBe(sentImages)
  }
  const outboundGroup = conversation(page)
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({ has: page.getByRole('group', { name: 'Grupo de 2 fotos' }) })
  await expect(outboundGroup).toBeVisible()
  await expect(outboundGroup.getByRole('group', { name: 'Grupo de 2 fotos' })).toHaveCount(1)

  psql(
    `UPDATE messages SET status = 'read' WHERE id = (SELECT id FROM messages WHERE ticket_id = ${ticketId} AND direction = 'outbound' AND type = 'image' ORDER BY id LIMIT 1);` +
      ` UPDATE messages SET status = 'delivered' WHERE id = (SELECT id FROM messages WHERE ticket_id = ${ticketId} AND direction = 'outbound' AND type = 'image' ORDER BY id OFFSET 1 LIMIT 1);`,
  )
  await page.reload()
  await expect(outboundGroup).toBeVisible()
  const statuses = outboundGroup.locator('[data-slot="message-status"]')
  await expect(statuses).toHaveCount(2)
  await expect(statuses.nth(0)).toHaveAttribute('aria-label', 'Lida')
  await expect(statuses.nth(1)).toHaveAttribute('aria-label', 'Entregue')

  await outboundGroup.getByRole('button', { name: 'Ampliar imagem' }).first().hover()
  await outboundGroup.getByRole('button', { name: 'Ações da mensagem' }).first().click()
  await expect(page.getByRole('menuitem', { name: 'Responder' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Editar' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Excluir' })).toBeVisible()
  await page.keyboard.press('Escape')
})

test('imagem ainda enviando ou com falha fica fora do grupo, em balão próprio', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await messaging(request, sector.id, 'pair')
  const { id, phone } = unique()
  const contact = `Clara Envio ${id}`
  const ext = (label: string) => `E2E-${id}-${label}`
  for (const label of ['r1', 'r2']) {
    await messaging(request, sector.id, 'receive', {
      externalMessageId: ext(label),
      phone,
      contactName: contact,
      ...image,
    })
  }
  setSentAt([
    [ext('r1'), '15 minutes'],
    [ext('r2'), '14 minutes 30 seconds'],
  ])

  await signIn(page, agent, userPassword)
  await openQueued(page, contact, phone)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()

  let mode: 'fail' | 'hold' = 'fail'
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/tickets/*/messages', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.continue()
      return
    }
    if (mode === 'fail') {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Não foi possível enviar agora.' }),
      })
      return
    }
    await gate
    await route.continue()
  })

  const sendImage = async (name: string) => {
    await page.getByLabel('Arquivo para enviar').setInputFiles({
      name,
      mimeType: 'image/png',
      buffer: Buffer.from(png, 'base64'),
    })
    await page.getByRole('button', { name: 'Enviar mensagem' }).click()
  }

  await sendImage('falha.png')
  const failed = conversation(page)
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({ has: page.locator('[data-slot="message-status"][aria-label="Falhou"]') })
  await expect(failed.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Falhou',
  )
  await expect(failed.getByRole('button', { name: /^Reenviar/ })).toBeVisible()
  await expect(failed.locator('img[alt="Imagem"]')).toBeVisible()

  mode = 'hold'
  await sendImage('enviando.png')
  await expect(conversation(page).getByRole('listitem', { name: 'Mensagem enviada' })).toHaveCount(
    2,
  )
  const sending = conversation(page).getByRole('listitem', { name: 'Mensagem enviada' }).nth(1)
  await expect(sending.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviando',
  )
  await expect(sending.locator('img[alt="Imagem"]')).toBeVisible()
  await expect(group(page)).toHaveCount(1)
  await expect(failed.getByRole('group')).toHaveCount(0)
  await expect(sending.getByRole('group')).toHaveCount(0)

  release()
  await expect(sending.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
    { timeout: 15_000 },
  )
  await expect(group(page)).toHaveCount(1)
  await expect(failed.locator('img[alt="Imagem"]')).toBeVisible()
})

test('navegar entre fotos do chamado passa por grupos e avulsas, inclui a cópia local e ignora outro chamado', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  const { id, phone } = unique()
  const contact = `Clara Navega ${id}`
  const [organization] = await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name: contact, phone, organization: 0, sector: sector.id }],
  )
  const moduleId = await seedModule(baseURL!, sector.id)
  await messaging(request, sector.id, 'pair')
  const ext = (label: string) => `E2E-${id}-${label}`
  const receive = async (label: string, data: object) => {
    await messaging(request, sector.id, 'receive', {
      externalMessageId: ext(label),
      phone,
      contactName: contact,
      ...data,
    })
  }

  await receive('old-start', { body: 'Chamado antigo' })
  await receive('old-1', image)
  await receive('old-2', image)
  setSentAt([
    [ext('old-start'), '40 minutes'],
    [ext('old-1'), '39 minutes'],
    [ext('old-2'), '38 minutes 30 seconds'],
  ])
  await closeTicket(baseURL!, agent, sector.id, phone, organization.id, moduleId)

  await receive('start', { body: 'Chamado novo' })
  await receive('g1', image)
  await receive('g2', image)
  await receive('cap', { ...image, body: 'Foto com legenda' })
  await receive('solo', image)
  setSentAt([
    [ext('start'), '12 minutes'],
    [ext('g1'), '10 minutes'],
    [ext('g2'), '9 minutes 30 seconds'],
    [ext('cap'), '8 minutes'],
    [ext('solo'), '5 minutes'],
  ])

  await signIn(page, agent, userPassword)
  await openQueued(page, contact, phone)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()

  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/tickets/*/messages', async (route) => {
    if (route.request().method() === 'POST') await gate
    await route.continue()
  })
  await page.getByLabel('Arquivo para enviar').setInputFiles({
    name: 'pendente.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  })
  await page.getByRole('button', { name: 'Enviar mensagem' }).click()
  await expect(
    conversation(page).locator('[data-slot="message-status"][aria-label="Enviando"]'),
  ).toBeVisible()

  const chamado = page.url()
  const firstGroup = conversation(page)
    .getByRole('listitem', { name: 'Mensagem recebida' })
    .filter({ has: page.getByRole('group', { name: 'Grupo de 2 fotos' }) })
  await firstGroup.getByRole('button', { name: 'Ampliar imagem' }).first().click()
  const dialog = viewer(page)
  await expect(dialog).toBeVisible()
  const picture = dialog.getByRole('img', { name: 'Imagem ampliada' })
  const counter = dialog.getByLabel('Foto 1 de 5')
  await expect(counter).toHaveText('1 de 5')
  const prev = dialog.getByRole('button', { name: 'Foto anterior' })
  const next = dialog.getByRole('button', { name: 'Próxima foto' })
  await expect(prev).toBeDisabled()
  await expect(next).toBeEnabled()
  const firstSrc = await picture.getAttribute('src')

  await dialog.getByRole('button', { name: 'Aumentar zoom' }).click()
  await expect(dialog.getByLabel('Zoom atual')).toHaveText('150%')
  await page.keyboard.press('ArrowRight')
  await expect(dialog.getByLabel('Foto 2 de 5')).toHaveText('2 de 5')
  await expect(dialog.getByLabel('Zoom atual')).toHaveText('100%')
  await expect(picture).not.toHaveAttribute('src', firstSrc!)
  const secondSrc = await picture.getAttribute('src')
  await expect(dialog.getByRole('link', { name: 'Abrir original em nova guia' })).toHaveAttribute(
    'href',
    secondSrc!,
  )

  await next.click()
  await expect(dialog.getByLabel('Foto 3 de 5')).toHaveText('3 de 5')
  await next.click()
  await expect(dialog.getByLabel('Foto 4 de 5')).toHaveText('4 de 5')
  await next.click()
  await expect(dialog.getByLabel('Foto 5 de 5')).toHaveText('5 de 5')
  await expect(next).toBeDisabled()
  await expect(prev).toBeEnabled()
  await expect(picture).toHaveAttribute('src', /^blob:/)
  const localPill = dialog.getByRole('link', { name: 'Baixar pendente.png' })
  await expect(localPill).toHaveAttribute('href', /^blob:/)
  await expect(localPill).toHaveAttribute('download', 'pendente.png')
  await expect(localPill).toHaveAttribute('title', 'pendente.png')

  await prev.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(dialog.getByLabel('Foto 4 de 5')).toHaveText('4 de 5')
  await expect(picture).toHaveAttribute('src', /^\/api\/media\/\d+$/)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(chamado)
  await expect(conversation(page)).toBeVisible()
  release()
  await expect(
    conversation(page).locator('[data-slot="message-status"][aria-label="Enviada"]'),
  ).toBeVisible({ timeout: 15_000 })
})

test('a ficha de Atendimentos agrupa e navega igual, com o recorte do atendimento consultado', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  const { id, phone } = unique()
  const contact = `Clara Ficha ${id}`
  const [organization] = await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name: contact, phone, organization: 0, sector: sector.id }],
  )
  const moduleId = await seedModule(baseURL!, sector.id)
  await messaging(request, sector.id, 'pair')
  const ext = (label: string) => `E2E-${id}-${label}`
  const receive = async (label: string, data: object) => {
    await messaging(request, sector.id, 'receive', {
      externalMessageId: ext(label),
      phone,
      contactName: contact,
      ...data,
    })
  }

  await receive('old-1', image)
  await receive('old-2', image)
  setSentAt([
    [ext('old-1'), '40 minutes'],
    [ext('old-2'), '39 minutes 30 seconds'],
  ])
  await closeTicket(baseURL!, agent, sector.id, phone, organization.id, moduleId)

  await receive('start', { body: 'Fotos do atendimento' })
  await receive('g1', image)
  await receive('g2', image)
  await receive('cap', { ...image, body: 'Foto com legenda' })
  await receive('solo', image)
  setSentAt([
    [ext('start'), '12 minutes'],
    [ext('g1'), '10 minutes'],
    [ext('g2'), '9 minutes 30 seconds'],
    [ext('cap'), '8 minutes'],
    [ext('solo'), '5 minutes'],
  ])
  const ticketId = await closeTicket(baseURL!, agent, sector.id, phone, organization.id, moduleId)

  await signIn(page, agent, userPassword)
  await page.goto(`/atendimentos/${ticketId}`)
  await expect(page.getByRole('status', { name: 'Só leitura' })).toBeVisible()
  const fichaGroup = conversation(page).getByRole('group', { name: 'Grupo de 2 fotos' })
  await expect(fichaGroup).toBeVisible()
  await expect(fichaGroup.getByRole('button', { name: 'Ampliar imagem' })).toHaveCount(2)
  await expect(conversation(page).getByRole('button', { name: 'Ações da mensagem' })).toHaveCount(0)
  await expect(conversation(page).locator('img[alt="Imagem"]')).toHaveCount(2)

  await fichaGroup.getByRole('button', { name: 'Ampliar imagem' }).first().click()
  const dialog = viewer(page)
  await expect(dialog).toBeVisible()
  await expect(dialog.getByLabel('Foto 1 de 4')).toHaveText('1 de 4')
  const picture = dialog.getByRole('img', { name: 'Imagem ampliada' })
  const firstSrc = await picture.getAttribute('src')
  await dialog.getByRole('button', { name: 'Aumentar zoom' }).click()
  await expect(dialog.getByLabel('Zoom atual')).toHaveText('150%')
  await dialog.getByRole('button', { name: 'Próxima foto' }).click()
  await expect(dialog.getByLabel('Foto 2 de 4')).toHaveText('2 de 4')
  await expect(dialog.getByLabel('Zoom atual')).toHaveText('100%')
  const secondSrc = await picture.getAttribute('src')
  await expect(secondSrc).not.toBe(firstSrc)
  await expect(dialog.getByRole('link', { name: 'Abrir original em nova guia' })).toHaveAttribute(
    'href',
    secondSrc!,
  )
  const baixar = dialog.getByRole('link', { name: 'Baixar imagem.png' })
  await expect(baixar).toHaveAttribute('href', /^\/api\/media\/\d+\?download=1$/)
  await expect(baixar).toHaveAttribute('download', 'imagem.png')
  await dialog.getByRole('button', { name: 'Próxima foto' }).click()
  await expect(dialog.getByLabel('Foto 3 de 4')).toHaveText('3 de 4')
  await dialog.getByRole('button', { name: 'Próxima foto' }).click()
  await expect(dialog.getByLabel('Foto 4 de 4')).toHaveText('4 de 4')
  await expect(dialog.getByRole('button', { name: 'Próxima foto' })).toBeDisabled()
  await expect(dialog.getByRole('button', { name: 'Foto anterior' })).toBeEnabled()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${ticketId}$`))
})
