import { readFile } from 'node:fs/promises'
import {
  expect,
  request as apiRequest,
  type APIRequestContext,
  type Locator,
  type Page,
} from '@playwright/test'
import {
  admin,
  agentDisplayName,
  seedDirectory,
  seedSector,
  signIn,
  test,
  unique,
  userPassword,
  openQueued,
} from './fixtures'

const png =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

const largePng =
  'iVBORw0KGgoAAAANSUhEUgAAAPAAAACgCAIAAAC9uXYyAAABRElEQVR42u3SQQ0AAAjEsJODRIQhEBV8SJMqWJbqgTciAYYGQ4OhwdAYGgwNhgZDg6ExNBgaDA2GBkNjaDA0GBoMDYbG0GBoMDQYGgyNocHQYGgwNBgaQ4OhwdBgaDA0hgZDg6HB0BgaDA2GBkODoTE0GBoMDYYGQ2NoMDQYGgwNhsbQYGgwNBgaDI2hwdBgaDA0GBpDg6HB0GBoMDSGBkODocHQYGgMDYYGQ4OhMTQYGgwNhgZDY2gwNBgaDA2GxtBgaDA0GBoMjaHB0GBoMDQYGkODocHQYGgwNIYGQ4OhwdBgaAwNhgZDg6ExtAoYGgwNhgZDY2gwNBgaDA2GxtBgaDA0GBoMjaHB0GBoMDQYGkODocHQYGgwNIYGQ4OhwdBgaAwNhgZDg6HB0BgaDA2GBkNjaDA0GBoMDYbG0GBoMDTcWOEhQ6qtXEgpAAAAAElFTkSuQmCC'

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

async function phone(request: APIRequestContext, sectorId: number, action: string, data?: object) {
  const response = await request.post(`/api/test/messaging/sectors/${sectorId}/${action}`, {
    data,
  })
  expect(response.ok()).toBeTruthy()
}

type AudioGrantWindow = {
  __audioRequests: () => number
  __grantAudio: (index: number) => Promise<void>
  __audioTrackStates: (index: number) => string[]
}

async function delayMicrophone(page: Page) {
  await page.addInitScript(() => {
    const media = navigator.mediaDevices
    const original = media.getUserMedia.bind(media)
    const pending: {
      resolve: (stream: MediaStream) => void
      reject: (error: unknown) => void
      constraints: MediaStreamConstraints
    }[] = []
    const streams: MediaStream[] = []
    const bridge = window as unknown as AudioGrantWindow
    bridge.__audioRequests = () => pending.length
    bridge.__grantAudio = async (index) => {
      const entry = pending[index]
      const stream = await original(entry.constraints)
      streams[index] = stream
      entry.resolve(stream)
    }
    bridge.__audioTrackStates = (index) =>
      (streams[index]?.getTracks() ?? []).map((track) => track.readyState)
    media.getUserMedia = (constraints = { audio: true }) =>
      new Promise<MediaStream>((resolve, reject) => {
        pending.push({ resolve, reject, constraints })
      })
  })
}

const audioRequestCount = (page: Page) =>
  page.evaluate(() => (window as unknown as AudioGrantWindow).__audioRequests())

async function grantMicrophone(page: Page, index: number) {
  await page.evaluate((at) => (window as unknown as AudioGrantWindow).__grantAudio(at), index)
}

const audioTrackStates = (page: Page, index: number) =>
  page.evaluate((at) => (window as unknown as AudioGrantWindow).__audioTrackStates(at), index)

test('arquivo indisponível vira aviso na conversa e na última mensagem do painel', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { phone: number, id } = unique()
  const delivery = {
    externalMessageId: `E2E-${id}`,
    phone: number,
    contactName: 'Clara Cliente',
    type: 'media_unavailable',
    body: 'video-grande.mp4',
  }
  await phone(request, sector.id, 'receive', delivery)
  await phone(request, sector.id, 'receive', delivery)

  await signIn(page, agent, userPassword)
  await expect(page.getByText('Arquivo não pôde ser baixado: video-grande.mp4')).toBeVisible()
  await openQueued(page, 'Clara Cliente', number)

  const received = page
    .getByRole('region', { name: 'Conversa', exact: true })
    .getByRole('listitem', { name: 'Mensagem recebida' })
  await expect(received).toHaveCount(1)
  await expect(received).toContainText('Arquivo não pôde ser baixado')
  await expect(received).toContainText('video-grande.mp4')
})

test('mídias recebidas aparecem no painel e o áudio gravado vai como mensagem de voz', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const agentName = agentDisplayName(agent)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { phone: number } = unique()
  const receive = (type: string, media: object, body = '') =>
    phone(request, sector.id, 'receive', {
      externalMessageId: `E2E-${unique().id}`,
      phone: number,
      contactName: 'Clara Cliente',
      type,
      body,
      media,
    })
  await receive('image', { data: png, mimeType: 'image/png' }, 'Foto do recibo')
  await receive('video', { data: 'AAAA', mimeType: 'video/mp4', durationSeconds: 3 })
  await receive('audio', {
    data: 'T2dnUw==',
    mimeType: 'audio/ogg; codecs=opus',
    durationSeconds: 7,
  })

  await signIn(page, agent, userPassword)
  await openQueued(page, 'Clara Cliente', number)
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  const received = conversation.getByRole('listitem', { name: 'Mensagem recebida' })
  await expect(received).toHaveCount(3)

  const image = received.nth(0).getByRole('img', { name: 'Imagem' })
  await expect(image).toBeVisible()
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1)
  await expect(received.nth(0)).toContainText('Foto do recibo')
  await expect(received.nth(0).getByRole('button', { name: 'Ampliar imagem' })).toBeVisible()
  await expect(received.nth(0).getByRole('link')).toHaveCount(1)
  const photo = received.nth(0)
  const imageDownload = photo.getByRole('link', { name: 'Baixar imagem.png' })
  await expect(imageDownload).toHaveAttribute('href', /^\/api\/media\/\d+\?download=1$/)
  await expect(imageDownload).toHaveAttribute('download', 'imagem.png')
  await expect(imageDownload).toHaveAttribute('title', 'imagem.png')
  const href = (await imageDownload.getAttribute('href'))!
  const downloaded = page.waitForEvent('download')
  await imageDownload.click()
  const downloadedFile = (await (await downloaded).path())!
  const downloadedBytes = await readFile(downloadedFile)
  expect(downloadedBytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  const viewer = page.getByRole('dialog', { name: 'Imagem ampliada' })
  await photo.getByRole('button', { name: 'Ampliar imagem' }).click()
  await expect(viewer).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()

  await photo.getByRole('button', { name: 'Ampliar imagem' }).focus()
  await page.keyboard.press('Tab')
  await expect(imageDownload).toBeFocused()
  await expect(imageDownload).toHaveCSS('outline-width', '2px')

  const otherSector = await seedSector(baseURL!)
  const other = await apiRequest.newContext({ baseURL })
  expect(
    (
      await other.post('/api/auth/login', {
        data: { email: otherSector.agent, password: userPassword },
      })
    ).ok(),
  ).toBeTruthy()
  expect((await other.get(href)).status()).toBe(403)
  await other.dispose()
  await expect(received.nth(1).locator('video[controls]')).toHaveAttribute(
    'src',
    /^\/api\/media\/\d+$/,
  )
  await expect(received.nth(2).locator('audio')).toHaveAttribute('src', /^\/api\/media\/\d+$/)
  await expect(received.nth(2).getByLabel('Duração do áudio')).toHaveText('0:07')

  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()

  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/tickets/*/messages', async (route) => {
    if (route.request().method() === 'POST') {
      await gate
    }
    await route.continue()
  })
  const mediaRequests: string[] = []
  page.on('request', (request) => {
    const { pathname } = new URL(request.url())
    if (pathname.startsWith('/api/media/')) mediaRequests.push(pathname)
  })

  await page.getByRole('button', { name: 'Gravar áudio' }).click()
  await expect(page.getByRole('status', { name: 'Gravação de áudio' })).toContainText('Gravando')
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: 'Concluir gravação' }).click()
  await expect(page.getByLabel('Áudio gravado')).toBeVisible()
  await page.getByRole('button', { name: 'Enviar áudio' }).click()

  const voice = conversation.getByRole('listitem', { name: 'Mensagem enviada' })
  await expect(voice.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviando',
  )
  const localSrc = await voice.locator('audio').getAttribute('src')
  expect(localSrc).toMatch(/^blob:/)

  release()
  await expect(voice.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
    { timeout: 15_000 },
  )
  await expect(voice.getByText(agentName, { exact: true })).toBeVisible()
  await expect(voice.getByLabel('Duração do áudio')).toHaveText(/^0:0[12]$/)
  // A confirmação não pode trocar a fonte do player nem baixar o áudio de novo do servidor.
  await expect(voice.locator('audio')).toHaveAttribute('src', localSrc!)
  const ticketId = page.url().split('/').pop()
  const messages = (await (await page.request.get(`/api/tickets/${ticketId}/messages`)).json()) as {
    id: number
    direction: string
    body: string | null
    media: { id: number } | null
  }[]
  const outbound = messages.filter((m) => m.direction === 'outbound')
  expect(outbound.map((m) => m.body)).toEqual([null])
  const localBytes = await page.evaluate(async (src) => {
    const response = await fetch(src)
    return Array.from(new Uint8Array(await response.arrayBuffer()))
  }, localSrc!)
  expect(localBytes.length).toBeGreaterThan(0)
  expect(mediaRequests).not.toContain(`/api/media/${outbound[0].media!.id}`)
  const file = await page.request.get(`/api/media/${outbound[0].media!.id}`)
  expect(file.ok()).toBeTruthy()
  expect(file.headers()['content-type']).toBe('audio/ogg; codecs=opus')
  expect((await file.body()).subarray(0, 4).toString()).toBe('OggS')
  await expect(page.getByRole('button', { name: 'Gravar áudio' })).toBeVisible()
})

test('concessão tardia do microfone depois de sair da tela encerra as faixas e não grava', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { phone: number } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: number,
    contactName: 'Clara Cliente',
    body: 'Grava um áudio?',
  })
  await delayMicrophone(page)
  await signIn(page, agent, userPassword)
  await openQueued(page, 'Clara Cliente', number)
  const ticketUrl = page.url()
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()

  await page.getByRole('button', { name: 'Gravar áudio' }).click()
  await expect.poll(() => audioRequestCount(page)).toBe(1)
  await page.getByRole('link', { name: 'Contatos' }).click()
  await expect(page.getByRole('heading', { name: 'Contatos' })).toBeVisible()
  await grantMicrophone(page, 0)
  await expect.poll(() => audioTrackStates(page, 0)).toEqual(['ended'])

  await page.goto(ticketUrl)
  await expect(page.getByRole('heading', { name: 'Clara Cliente' })).toBeVisible()
  await expect(page.getByRole('status', { name: 'Gravação de áudio' })).toHaveCount(0)
  await expect(page.getByLabel('Áudio gravado')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Gravar áudio' })).toBeVisible()
})

async function seedTwoOwnedTickets(page: Page, request: APIRequestContext, baseURL: string) {
  const { sector, agent } = await seedSector(baseURL)
  await connectSector(baseURL, sector.id)
  await phone(request, sector.id, 'pair')
  const { id } = unique()
  const first = `Lara Microfone ${id}`
  const second = `Murilo Microfone ${id}`
  const phones: Record<string, string> = {}
  for (const contactName of [first, second]) {
    const { phone: contactPhone } = unique()
    phones[contactName] = contactPhone
    await phone(request, sector.id, 'receive', {
      externalMessageId: `E2E-${unique().id}`,
      phone: contactPhone,
      contactName,
      body: 'Olá',
    })
  }
  await delayMicrophone(page)
  await signIn(page, agent, userPassword)
  for (const contactName of [first, second]) {
    await openQueued(page, contactName, phones[contactName])
    await page.getByRole('button', { name: 'Assumir', exact: true }).click()
    await expect(page.getByText('Chamado assumido')).toBeVisible()
  }
  const mine = page.getByRole('navigation', { name: 'Meus chamados' })
  const open = async (contactName: string) => {
    await mine.getByRole('link', { name: new RegExp(contactName) }).click()
    await expect(page.getByRole('heading', { name: contactName })).toBeVisible()
  }
  return { first, second, open }
}

test('concessão tardia do microfone depois de perder o direito de responder encerra as faixas', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { phone: number } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: number,
    contactName: 'Clara Cliente',
    body: 'Grava um áudio?',
  })
  await delayMicrophone(page)
  await signIn(page, agent, userPassword)
  await openQueued(page, 'Clara Cliente', number)
  const ticketId = page.url().split('/').pop()
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()

  await page.getByRole('button', { name: 'Gravar áudio' }).click()
  await expect.poll(() => audioRequestCount(page)).toBe(1)
  const pending = await page.request.post(`/api/tickets/${ticketId}/pending`, {
    data: { reason: 'Aguardando retorno do cliente' },
  })
  expect(pending.ok()).toBeTruthy()
  await expect(page.getByRole('status', { name: 'Somente leitura' })).toBeVisible()
  await grantMicrophone(page, 0)
  await expect.poll(() => audioTrackStates(page, 0)).toEqual(['ended'])
  await expect(page.getByRole('status', { name: 'Gravação de áudio' })).toHaveCount(0)
  await expect(page.getByLabel('Áudio gravado')).toHaveCount(0)
})

test('concessão tardia do microfone depois de trocar de chamado não grava no chamado novo', async ({
  page,
  request,
  baseURL,
}) => {
  const { first, second, open } = await seedTwoOwnedTickets(page, request, baseURL!)
  await open(first)
  await page.getByRole('button', { name: 'Gravar áudio' }).click()
  await expect.poll(() => audioRequestCount(page)).toBe(1)
  await open(second)

  await grantMicrophone(page, 0)
  await expect.poll(() => audioTrackStates(page, 0)).toEqual(['ended'])
  await expect(page.getByRole('status', { name: 'Gravação de áudio' })).toHaveCount(0)
  await expect(page.getByLabel('Áudio gravado')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Gravar áudio' })).toBeVisible()
})

test('resposta antiga do microfone não interrompe a gravação nova', async ({
  page,
  request,
  baseURL,
}) => {
  const { first, second, open } = await seedTwoOwnedTickets(page, request, baseURL!)
  await open(first)
  await page.getByRole('button', { name: 'Gravar áudio' }).click()
  await expect.poll(() => audioRequestCount(page)).toBe(1)
  await open(second)
  await page.getByRole('button', { name: 'Gravar áudio' }).click()
  await expect.poll(() => audioRequestCount(page)).toBe(2)

  await grantMicrophone(page, 1)
  await expect(page.getByRole('status', { name: 'Gravação de áudio' })).toContainText('Gravando')
  await expect.poll(() => audioTrackStates(page, 1)).toEqual(['live'])
  await grantMicrophone(page, 0)
  await expect.poll(() => audioTrackStates(page, 0)).toEqual(['ended'])
  expect(await audioTrackStates(page, 1)).toEqual(['live'])
  await expect(page.getByRole('status', { name: 'Gravação de áudio' })).toContainText('Gravando')

  await page.waitForTimeout(1200)
  await page.getByRole('button', { name: 'Concluir gravação' }).click()
  await expect(page.getByLabel('Áudio gravado')).toBeVisible()
  await page.getByRole('button', { name: 'Descartar áudio' }).click()
  await expect(page.getByLabel('Áudio gravado')).toHaveCount(0)
})

test('imagem enviada mostra Baixar com a URL local enquanto envia e a rota da mídia depois', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { phone: number } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: number,
    contactName: 'Clara Cliente',
    body: 'Manda a foto?',
  })

  await signIn(page, agent, userPassword)
  await openQueued(page, 'Clara Cliente', number)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()

  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/tickets/*/messages', async (route) => {
    if (route.request().method() === 'POST') {
      await gate
    }
    await route.continue()
  })

  const name = 'recibo-dezembro.png'
  await page.getByLabel('Arquivo para enviar').setInputFiles({
    name,
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  })
  await page.getByRole('button', { name: 'Enviar mensagem' }).click()

  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  const sent = conversation.getByRole('listitem', { name: 'Mensagem enviada' })
  await expect(sent.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviando',
  )
  const localDownload = sent.getByRole('link', { name: `Baixar ${name}` })
  await expect(localDownload).toHaveAttribute('download', name)
  await expect(localDownload).toHaveAttribute('title', name)
  await expect(localDownload).toHaveAttribute('href', /^blob:/)

  const viewer = page.getByRole('dialog', { name: 'Imagem ampliada' })
  await sent.getByRole('button', { name: 'Ampliar imagem' }).click()
  await expect(viewer).toBeVisible()
  const localViewerDownload = viewer.getByRole('link', { name: `Baixar ${name}` })
  await expect(localViewerDownload).toHaveAttribute('href', /^blob:/)
  await expect(localViewerDownload).toHaveAttribute('download', name)
  await expect(localViewerDownload).toHaveAttribute('title', name)
  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()

  release()
  await expect(sent.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
    { timeout: 15_000 },
  )
  const download = sent.getByRole('link', { name: `Baixar ${name}` })
  await expect(download).toHaveAttribute('href', /^\/api\/media\/\d+\?download=1$/)
  await expect(download).toHaveAttribute('download', name)
  const downloaded = page.waitForEvent('download')
  await download.click()
  expect((await downloaded).suggestedFilename()).toBe(name)

  await sent.getByRole('button', { name: 'Ampliar imagem' }).click()
  await expect(viewer).toBeVisible()
  const viewerDownload = viewer.getByRole('link', { name: `Baixar ${name}` })
  await expect(viewerDownload).toHaveAttribute('href', /^\/api\/media\/\d+\?download=1$/)
  await expect(viewerDownload).toHaveAttribute('download', name)
  await expect(viewerDownload).toHaveAttribute('title', name)
  const viewerDownloaded = page.waitForEvent('download')
  await viewerDownload.click()
  const viewerFile = await viewerDownloaded
  expect(viewerFile.suggestedFilename()).toBe(name)
  expect((await readFile((await viewerFile.path())!)).subarray(0, 8).toString('hex')).toBe(
    '89504e470d0a1a0a',
  )
  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()
})

async function playAndPause(player: Locator) {
  await player.getByRole('button', { name: 'Tocar áudio' }).click()
  await expect(player.getByLabel('Tempo do áudio')).not.toHaveText('0:00', { timeout: 5_000 })
  await player.getByRole('button', { name: 'Pausar áudio' }).click()
  await expect(player.getByRole('button', { name: 'Tocar áudio' })).toBeVisible()
  await expect.poll(() => position(player)).toBeGreaterThan(0)
}

const position = (player: Locator) =>
  player.locator('audio').evaluate((audio: HTMLAudioElement) => audio.currentTime)

test('player de áudio toca, avança e responde ao teclado na gravação e nas mensagens', async ({
  page,
  request,
  baseURL,
}) => {
  await page.emulateMedia({ colorScheme: 'light' })
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { phone: number } = unique()
  const receive = (data: string) =>
    phone(request, sector.id, 'receive', {
      externalMessageId: `E2E-${unique().id}`,
      phone: number,
      contactName: 'Clara Cliente',
      type: 'audio',
      media: { data, mimeType: 'audio/ogg; codecs=opus', durationSeconds: 3 },
    })
  await receive('T2dnUw==')

  await signIn(page, agent, userPassword)
  await openQueued(page, 'Clara Cliente', number)
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  const received = conversation.getByRole('listitem', { name: 'Mensagem recebida' })

  await expect(received.nth(0)).toContainText('Áudio indisponível')
  await expect(received.nth(0).getByLabel('Duração do áudio')).toHaveText('0:03')

  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()
  await page.getByRole('button', { name: 'Gravar áudio' }).click()
  await expect(page.getByRole('status', { name: 'Gravação de áudio' })).toContainText('Gravando')
  await page.waitForTimeout(3500)
  await page.getByRole('button', { name: 'Concluir gravação' }).click()

  const recorded = page.getByRole('group', { name: 'Áudio gravado' })
  await expect(recorded.locator('audio')).not.toHaveAttribute('controls')
  await expect(recorded.getByLabel('Duração do áudio')).toHaveText(/^0:03$/)
  await expect(recorded).toContainText(/0:00 \/ 0:03/)
  await playAndPause(recorded)

  const bar = recorded.getByRole('slider', { name: 'Posição do áudio' })
  await bar.focus()
  const before = await position(recorded)
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => position(recorded)).toBeGreaterThan(before)
  await page.keyboard.press('Home')
  await expect.poll(() => position(recorded)).toBe(0)
  await expect(recorded.getByLabel('Tempo do áudio')).toHaveText('0:00')

  await page.setViewportSize({ width: 320, height: 640 })
  const sendAudio = page.getByRole('button', { name: 'Enviar áudio' })
  await sendAudio.scrollIntoViewIfNeeded()
  await expect(sendAudio).toBeInViewport({ ratio: 1 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(320)
  await expect(bar).toBeVisible()
  await page.setViewportSize({ width: 1280, height: 720 })
  await sendAudio.click()

  const sent = conversation.getByRole('listitem', { name: 'Mensagem enviada' })
  await expect(sent.locator('[data-slot="message-status"]')).toHaveAttribute(
    'aria-label',
    'Enviada',
    { timeout: 15_000 },
  )
  const sentPlayer = sent.getByRole('group', { name: 'Áudio' })
  await playAndPause(sentPlayer)

  const ticketId = page.url().split('/').pop()
  const sentMessages = (await (
    await page.request.get(`/api/tickets/${ticketId}/messages`)
  ).json()) as { direction: string; media: { id: number } | null }[]
  const sentMediaId = sentMessages.filter((m) => m.direction === 'outbound').at(-1)!.media!.id
  const file = await page.request.get(`/api/media/${sentMediaId}`)
  await receive((await file.body()).toString('base64'))
  await expect(received).toHaveCount(2)
  const receivedPlayer = received.nth(1).getByRole('group', { name: 'Áudio' })
  await playAndPause(receivedPlayer)
  const lightSurface = await receivedPlayer.evaluate((el) => getComputedStyle(el).backgroundColor)

  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(9, 9, 11)')
  await expect(receivedPlayer).not.toHaveCSS('background-color', lightSurface)
  await playAndPause(receivedPlayer)
})

test('a imagem abre por cima da conversa, com zoom, arrastar e abrir o original', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { phone: number } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: number,
    contactName: 'Clara Cliente',
    type: 'image',
    body: 'Foto do recibo',
    media: { data: largePng, mimeType: 'image/png' },
  })
  await signIn(page, agent, userPassword)
  await openQueued(page, 'Clara Cliente', number)
  const chamado = page.url()

  const viewer = page.getByRole('dialog', { name: 'Imagem ampliada' })
  const zoom = viewer.getByLabel('Zoom atual')
  const zoomIn = viewer.getByRole('button', { name: 'Aumentar zoom' })
  const zoomOut = viewer.getByRole('button', { name: 'Diminuir zoom' })
  const fit = viewer.getByRole('button', { name: 'Ajustar à tela' })
  const picture = viewer.getByRole('img', { name: 'Imagem ampliada' })
  const thumbnail = page.getByRole('button', { name: 'Ampliar imagem' })
  const open = async () => {
    await thumbnail.click()
    await expect(viewer).toBeVisible()
  }
  const origin = async () => {
    const box = (await picture.boundingBox())!
    return { x: Math.round(box.x), y: Math.round(box.y) }
  }
  const settled = async () => {
    let current = await origin()
    await expect
      .poll(async () => {
        const before = current
        await page.waitForTimeout(250)
        current = await origin()
        return current.x === before.x && current.y === before.y
      })
      .toBe(true)
    return current
  }

  const popups: unknown[] = []
  page.context().on('page', (opened) => popups.push(opened))
  await open()
  expect(page.url()).toBe(chamado)
  expect(popups).toHaveLength(0)
  const baixar = viewer.getByRole('link', { name: 'Baixar imagem.png' })
  await expect(baixar).toHaveAttribute('href', /^\/api\/media\/\d+\?download=1$/)
  await expect(baixar).toHaveAttribute('download', 'imagem.png')
  await expect(baixar).toHaveAttribute('title', 'imagem.png')
  await expect(viewer.getByRole('link', { name: /Baixar todas/ })).toHaveCount(0)
  await expect(viewer.getByText(/Baixar todas/)).toHaveCount(0)
  await expect(zoom).toHaveText('100%')
  await expect(zoomOut).toBeDisabled()
  await expect(zoomIn).toBeEnabled()

  await zoomIn.click()
  await expect(zoom).toHaveText('150%')
  await expect(zoomOut).toBeEnabled()
  await zoomOut.click()
  await expect(zoom).toHaveText('100%')

  await zoomIn.click()
  await zoomIn.click()
  await expect(zoom).toHaveText('200%')
  await fit.click()
  await expect(zoom).toHaveText('100%')

  const fitted = await settled()
  const box = (await picture.boundingBox())!
  const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  await page.mouse.move(center.x, center.y)
  await page.mouse.down()
  await page.mouse.move(center.x + 80, center.y + 60, { steps: 4 })
  await page.mouse.up()
  expect(await settled()).toEqual(fitted)

  await page.mouse.move(center.x, center.y)
  await page.mouse.wheel(0, -100)
  await expect(zoom).toHaveText('125%')
  for (let i = 0; i < 20; i++) await page.mouse.wheel(0, -100)
  await expect(zoom).toHaveText('500%')
  await expect(zoomIn).toBeDisabled()
  await page.mouse.wheel(0, 100)
  await expect(zoom).toHaveText('475%')
  await fit.click()

  await zoomIn.click()
  await expect(zoom).toHaveText('150%')
  const zoomed = await settled()
  await page.mouse.move(center.x, center.y)
  await page.mouse.down()
  await page.mouse.move(center.x + 80, center.y + 60, { steps: 4 })
  await page.mouse.up()
  await expect.poll(origin).toEqual({ x: zoomed.x + 80, y: zoomed.y + 60 })
  await expect(viewer).toBeVisible()
  await fit.click()

  await picture.dblclick()
  await expect(zoom).toHaveText('200%')
  await picture.dblclick()
  await expect(zoom).toHaveText('100%')

  const original = viewer.getByRole('link', { name: 'Abrir original em nova guia' })
  await expect(original).toHaveAttribute('href', /^\/api\/media\/\d+$/)
  await expect(original).toHaveAttribute('target', '_blank')
  await expect(original).toHaveAttribute('rel', /noopener/)
  await expect(picture).toHaveAttribute('src', (await original.getAttribute('href'))!)

  await zoomIn.click()
  await expect(zoom).toHaveText('150%')
  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()
  await expect(thumbnail).toBeFocused()
  await open()
  await expect(zoom).toHaveText('100%')

  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab')
    await expect(viewer.locator(':focus')).toHaveCount(1)
  }

  await viewer.getByRole('button', { name: 'Fechar' }).click()
  await expect(viewer).toBeHidden()

  await open()
  await page.mouse.click(20, 400)
  await expect(viewer).toBeHidden()
  expect(page.url()).toBe(chamado)
  expect(popups).toHaveLength(0)
})

test('foto ampliada fecha no computador pelo Voltar, X, Esc e área escura, mantendo o chamado aberto', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { phone: number } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: number,
    contactName: 'Clara Cliente',
    type: 'image',
    body: 'Foto do recibo',
    media: { data: largePng, mimeType: 'image/png' },
  })
  await signIn(page, agent, userPassword)
  await openQueued(page, 'Clara Cliente', number)
  const chamado = page.url()
  const viewer = page.getByRole('dialog', { name: 'Imagem ampliada' })
  const overlay = page.locator('[data-slot="photo-viewer-overlay"]')
  const thumbnail = page.getByRole('button', { name: 'Ampliar imagem' })
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  const open = async () => {
    await thumbnail.click()
    await expect(viewer).toBeVisible()
  }

  await open()
  const voltar = viewer.getByRole('button', { name: 'Voltar' })
  const fechar = viewer.getByRole('button', { name: 'Fechar' })
  await expect(voltar).toBeVisible()
  await expect(fechar).toBeVisible()
  await expect(voltar).toBeFocused()
  await expect(overlay).toHaveCSS('background-color', /^rgba\((0, 0, 0|10, 14, 16), 0\.[4-8]\d*\)$/)
  const veil = page.locator('[data-slot="photo-viewer-veil"]')
  await expect(veil).toBeVisible()
  expect(await veil.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
    await overlay.evaluate((el) => getComputedStyle(el).backgroundColor),
  )

  await voltar.click()
  await expect(viewer).toBeHidden()
  await expect(page).toHaveURL(chamado)
  await expect(conversation).toBeVisible()

  await open()
  await fechar.click()
  await expect(viewer).toBeHidden()
  await expect(page).toHaveURL(chamado)
  await expect(conversation).toBeVisible()

  await open()
  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()
  await expect(page).toHaveURL(chamado)
  await expect(conversation).toBeVisible()

  await open()
  await page.mouse.click(20, 600)
  await expect(viewer).toBeHidden()
  await expect(page).toHaveURL(chamado)
  await expect(conversation).toBeVisible()
})

test('no celular a foto ampliada fecha pelo Voltar, X, área escura e voltar do aparelho sem sair do chamado', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { phone: number } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: number,
    contactName: 'Clara Cliente',
    type: 'image',
    body: 'Foto do recibo',
    media: { data: largePng, mimeType: 'image/png' },
  })
  await signIn(page, agent, userPassword)
  await openQueued(page, 'Clara Cliente', number)
  const chamado = page.url()
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  await page.setViewportSize({ width: 390, height: 844 })

  const viewer = page.getByRole('dialog', { name: 'Imagem ampliada' })
  const thumbnail = page.getByRole('button', { name: 'Ampliar imagem' })
  const open = async () => {
    await thumbnail.click()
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
  await voltar.click()
  await expect(viewer).toBeHidden()
  await expect(page).toHaveURL(chamado)
  await expect(conversation).toBeVisible()

  await open()
  await fechar.click()
  await expect(viewer).toBeHidden()
  await expect(page).toHaveURL(chamado)
  await expect(conversation).toBeVisible()

  await open()
  await page.mouse.click(8, 500)
  await expect(viewer).toBeHidden()
  await expect(page).toHaveURL(chamado)
  await expect(conversation).toBeVisible()

  await open()
  const voltarBox = (await voltar.boundingBox())!
  await page.mouse.click(voltarBox.x + voltarBox.width + 20, voltarBox.y + voltarBox.height / 2)
  await expect(viewer).toBeHidden()
  await expect(page).toHaveURL(chamado)
  await expect(conversation).toBeVisible()

  await open()
  await viewer.getByRole('button', { name: 'Aumentar zoom' }).click()
  await expect(viewer.getByLabel('Zoom atual')).toHaveText('150%')
  await page.goBack()
  await expect(viewer).toBeHidden()
  await expect(page).toHaveURL(chamado)
  await expect(conversation).toBeVisible()

  await open()
  await expect(viewer.getByLabel('Zoom atual')).toHaveText('100%')
  await voltar.click()
  await expect(viewer).toBeHidden()
})

test('na ficha de Atendimentos, a foto ampliada fecha sem sair da ficha', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { phone: number, id } = unique()
  const contactName = `Rita ${id}`
  const [organization] = await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name: contactName, phone: number, organization: 0, sector: sector.id }],
  )
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${id}`,
    phone: number,
    contactName,
    type: 'image',
    body: 'Foto do recibo',
    media: { data: png, mimeType: 'image/png' },
  })
  const api = await apiRequest.newContext({ baseURL })
  expect(
    (await api.post('/api/auth/login', { data: { email: agent, password: userPassword } })).ok(),
  ).toBeTruthy()
  const [ticket] = (await (await api.get(`/api/sectors/${sector.id}/tickets`)).json()) as {
    id: number
  }[]
  expect((await api.post(`/api/tickets/${ticket.id}/assign`)).ok()).toBeTruthy()
  const adminApi = await apiRequest.newContext({ baseURL })
  expect(
    (
      await adminApi.post('/api/auth/login', {
        data: { email: admin.email, password: admin.password },
      })
    ).ok(),
  ).toBeTruthy()
  const module = (await (
    await adminApi.post(`/api/sectors/${sector.id}/modules`, { data: { name: `Certidões ${id}` } })
  ).json()) as { id: number }
  await adminApi.dispose()
  expect(
    (
      await api.post(`/api/tickets/${ticket.id}/close`, {
        data: {
          subject: 'Certidão',
          resolution: 'Emitida a segunda via.',
          moduleIds: [module.id],
          organizationId: organization.id,
        },
      })
    ).ok(),
  ).toBeTruthy()
  await api.dispose()

  await signIn(page, agent, userPassword)
  const ficha = `/atendimentos/${ticket.id}`
  await page.goto(ficha)
  const viewer = page.getByRole('dialog', { name: 'Imagem ampliada' })
  const thumbnail = page.getByRole('button', { name: 'Ampliar imagem' })
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  const open = async () => {
    await thumbnail.click()
    await expect(viewer).toBeVisible()
  }

  await open()
  const voltar = viewer.getByRole('button', { name: 'Voltar' })
  const fechar = viewer.getByRole('button', { name: 'Fechar' })
  await expect(voltar).toBeVisible()
  await expect(fechar).toBeVisible()
  await expect(page.locator('[data-slot="photo-viewer-overlay"]')).toHaveCSS(
    'background-color',
    /^rgba\((0, 0, 0|10, 14, 16), 0\.[4-8]\d*\)$/,
  )
  await voltar.click()
  await expect(viewer).toBeHidden()
  await expect(page).toHaveURL(new RegExp(`${ficha}$`))
  await expect(conversation).toBeVisible()

  await open()
  await fechar.click()
  await expect(viewer).toBeHidden()
  await expect(page).toHaveURL(new RegExp(`${ficha}$`))

  await open()
  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()
  await expect(page).toHaveURL(new RegExp(`${ficha}$`))
  await expect(conversation).toBeVisible()

  await page.setViewportSize({ width: 390, height: 844 })
  await open()
  await page.goBack()
  await expect(viewer).toBeHidden()
  await expect(page).toHaveURL(new RegExp(`${ficha}$`))
  await expect(conversation).toBeVisible()
})

test('a pílula Baixar do visualizador baixa a foto selecionada ao navegar e é alcançável pelo teclado', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { phone: number } = unique()
  const receive = (fileName: string, data: string) =>
    phone(request, sector.id, 'receive', {
      externalMessageId: `E2E-${unique().id}`,
      phone: number,
      contactName: 'Clara Cliente',
      type: 'image',
      media: { data, mimeType: 'image/png', fileName },
    })
  await receive('recibo-janeiro.png', png)
  await receive('recibo-fevereiro.png', largePng)

  await signIn(page, agent, userPassword)
  await openQueued(page, 'Clara Cliente', number)
  const viewer = page.getByRole('dialog', { name: 'Imagem ampliada' })
  const open = async () => {
    await page.getByRole('button', { name: 'Ampliar imagem' }).first().click()
    await expect(viewer).toBeVisible()
  }
  const checkDownload = async (name: string, bytes: Buffer) => {
    const link = viewer.getByRole('link', { name: `Baixar ${name}` })
    await expect(link).toBeVisible()
    await expect(link).toHaveAttribute('href', /^\/api\/media\/\d+\?download=1$/)
    await expect(link).toHaveAttribute('download', name)
    await expect(link).toHaveAttribute('title', name)
    const pending = page.waitForEvent('download')
    await link.click()
    const file = await pending
    expect(file.suggestedFilename()).toBe(name)
    expect(await readFile((await file.path())!)).toEqual(bytes)
  }

  await open()
  await expect(viewer.locator('[aria-label="Foto 1 de 2"]')).toBeVisible()
  await expect(viewer.getByRole('link', { name: /Baixar todas/ })).toHaveCount(0)
  await expect(viewer.getByText(/Baixar todas/)).toHaveCount(0)
  await checkDownload('recibo-janeiro.png', Buffer.from(png, 'base64'))

  await viewer.getByRole('button', { name: 'Próxima foto' }).click()
  await expect(viewer.locator('[aria-label="Foto 2 de 2"]')).toBeVisible()
  await checkDownload('recibo-fevereiro.png', Buffer.from(largePng, 'base64'))

  await viewer.getByRole('button', { name: 'Foto anterior' }).click()
  await expect(viewer.locator('[aria-label="Foto 1 de 2"]')).toBeVisible()
  await expect(viewer.getByRole('link', { name: 'Baixar recibo-janeiro.png' })).toBeVisible()

  const reachByKeyboard = async () => {
    const link = viewer.getByRole('link', { name: 'Baixar recibo-janeiro.png' })
    for (let step = 0; step < 16; step += 1) {
      if (await link.evaluate((element) => element === document.activeElement)) break
      await page.keyboard.press('Tab')
    }
    await expect(link).toBeFocused()
    await expect(link).toHaveCSS('outline-width', '2px')
  }

  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()
  await open()
  await reachByKeyboard()
  const fromKeyboard = page.waitForEvent('download')
  await page.keyboard.press('Enter')
  expect((await fromKeyboard).suggestedFilename()).toBe('recibo-janeiro.png')

  await page.keyboard.press('Escape')
  await expect(viewer).toBeHidden()
  await page.setViewportSize({ width: 390, height: 844 })
  await open()
  await reachByKeyboard()
})

test('na ficha de Atendimentos, quem só lê baixa a foto ampliada selecionada', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent, supervisor } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { phone: number, id } = unique()
  const contactName = `Rita ${id}`
  const [organization] = await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name: contactName, phone: number, organization: 0, sector: sector.id }],
  )
  const name = 'recibo-ficha.png'
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${id}`,
    phone: number,
    contactName,
    type: 'image',
    body: 'Foto do recibo',
    media: { data: png, mimeType: 'image/png', fileName: name },
  })
  const api = await apiRequest.newContext({ baseURL })
  expect(
    (await api.post('/api/auth/login', { data: { email: agent, password: userPassword } })).ok(),
  ).toBeTruthy()
  const [ticket] = (await (await api.get(`/api/sectors/${sector.id}/tickets`)).json()) as {
    id: number
  }[]
  expect((await api.post(`/api/tickets/${ticket.id}/assign`)).ok()).toBeTruthy()
  const adminApi = await apiRequest.newContext({ baseURL })
  expect(
    (
      await adminApi.post('/api/auth/login', {
        data: { email: admin.email, password: admin.password },
      })
    ).ok(),
  ).toBeTruthy()
  const module = (await (
    await adminApi.post(`/api/sectors/${sector.id}/modules`, { data: { name: `Certidões ${id}` } })
  ).json()) as { id: number }
  await adminApi.dispose()
  expect(
    (
      await api.post(`/api/tickets/${ticket.id}/close`, {
        data: {
          subject: 'Certidão',
          resolution: 'Emitida a segunda via.',
          moduleIds: [module.id],
          organizationId: organization.id,
        },
      })
    ).ok(),
  ).toBeTruthy()
  await api.dispose()

  await signIn(page, supervisor, userPassword)
  await page.goto(`/atendimentos/${ticket.id}`)
  await expect(page.getByRole('status', { name: 'Só leitura' })).toBeVisible()
  const viewer = page.getByRole('dialog', { name: 'Imagem ampliada' })
  await page.getByRole('button', { name: 'Ampliar imagem' }).click()
  await expect(viewer).toBeVisible()
  const link = viewer.getByRole('link', { name: `Baixar ${name}` })
  await expect(link).toHaveAttribute('href', /^\/api\/media\/\d+\?download=1$/)
  await expect(link).toHaveAttribute('download', name)
  await expect(link).toHaveAttribute('title', name)
  const pending = page.waitForEvent('download')
  await link.click()
  const file = await pending
  expect(file.suggestedFilename()).toBe(name)
  expect(await readFile((await file.path())!)).toEqual(Buffer.from(png, 'base64'))
})

test('documento recebido tem Visualizar e Baixar, e o .docx só Baixar', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { phone: number } = unique()
  const pdfName = 'contrato-de-prestacao-de-servicos-2026-assinado.pdf'
  const docxName = 'termo-de-referencia-017-2026.docx'
  const receive = (data: string, mimeType: string, fileName: string, body = '') =>
    phone(request, sector.id, 'receive', {
      externalMessageId: `E2E-${unique().id}`,
      phone: number,
      contactName: 'Clara Cliente',
      type: 'document',
      body,
      media: { data, mimeType, fileName },
    })
  await receive(
    Buffer.from('%PDF-1.7 contrato de prestação').toString('base64'),
    'application/pdf',
    pdfName,
    'Segue o contrato',
  )
  await receive(
    Buffer.from('PK\x03\x04 termo de referência').toString('base64'),
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    docxName,
  )
  await receive(
    Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>').toString('base64'),
    'image/svg+xml',
    'desenho.svg',
  )
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: number,
    contactName: 'Clara Cliente',
    type: 'text',
    body: 'Mensagem longa para ocupar a largura do texto. '.repeat(8),
  })

  await signIn(page, agent, userPassword)
  await openQueued(page, 'Clara Cliente', number)
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  const received = conversation.getByRole('listitem', { name: 'Mensagem recebida' })
  await expect(received).toHaveCount(4)

  const pdf = received.nth(0)
  await expect(pdf).toContainText('Segue o contrato')
  const preview = pdf.getByRole('link', { name: `Visualizar ${pdfName}` })
  await expect(preview).toHaveAttribute('href', /^\/api\/media\/\d+$/)
  await expect(preview).toHaveAttribute('target', '_blank')
  await expect(preview).toHaveAttribute('rel', 'noopener')
  await expect(preview).toHaveAttribute('title', pdfName)
  const download = pdf.getByRole('link', { name: `Baixar ${pdfName}` })
  await expect(download).toHaveAttribute('href', /^\/api\/media\/\d+\?download=1$/)
  await expect(download).toHaveAttribute('download', pdfName)
  await expect(download).toHaveAttribute('title', pdfName)
  await expect(pdf.getByRole('link')).toHaveCount(2)

  const inline = await page.request.get((await preview.getAttribute('href'))!)
  expect(inline.ok()).toBeTruthy()
  expect(inline.headers()['content-type']).toBe('application/pdf')
  expect(inline.headers()['content-disposition']).toMatch(/^inline;.*contrato-de-prestacao/)
  const file = await page.request.get((await download.getAttribute('href'))!)
  expect(file.ok()).toBeTruthy()
  expect(file.headers()['content-disposition']).toMatch(/^attachment;.*contrato-de-prestacao/)

  const docx = received.nth(1)
  await expect(docx.getByRole('link')).toHaveCount(1)
  await expect(docx.getByRole('link', { name: /Visualizar/ })).toHaveCount(0)
  const docxDownload = docx.getByRole('link', { name: `Baixar ${docxName}` })
  await expect(docxDownload).toHaveAttribute('href', /^\/api\/media\/\d+\?download=1$/)
  await expect(docxDownload).toHaveAttribute('download', docxName)
  const cardBox = (await docx.locator('[data-slot="document-card"]').boundingBox())!
  const actionBox = (await docxDownload.boundingBox())!
  expect(Math.abs(actionBox.x - cardBox.x)).toBeLessThanOrEqual(1.5)
  expect(Math.abs(actionBox.x + actionBox.width - (cardBox.x + cardBox.width))).toBeLessThanOrEqual(
    1.5,
  )

  const svg = received.nth(2)
  await expect(svg.getByRole('link')).toHaveCount(1)
  await expect(svg.getByRole('link', { name: 'Baixar desenho.svg' })).toHaveAttribute(
    'href',
    /^\/api\/media\/\d+\?download=1$/,
  )

  const popups: string[] = []
  const downloads: string[] = []
  page.on('popup', (popup) => popups.push(popup.url()))
  page.on('download', (item) => downloads.push(item.suggestedFilename()))
  const url = page.url()
  await pdf.getByText('contrato-de-prestacao-de-servicos-2026-assinado', { exact: true }).click()
  await page.waitForTimeout(300)
  expect(page.url()).toBe(url)
  expect(popups).toHaveLength(0)
  expect(downloads).toHaveLength(0)
  await pdf.locator('[data-slot="document-card"] svg').first().click()
  await page.waitForTimeout(300)
  expect(page.url()).toBe(url)
  expect(popups).toHaveLength(0)
  expect(downloads).toHaveLength(0)

  const outlineOf = (link: Locator) =>
    link.evaluate((el) => {
      const style = getComputedStyle(el)
      return { style: style.outlineStyle, offset: style.outlineOffset }
    })
  await download.focus()
  await page.keyboard.press('Shift+Tab')
  await expect(preview).toBeFocused()
  const previewOutline = await outlineOf(preview)
  expect(previewOutline.style).not.toBe('none')
  expect(previewOutline.offset).toBe('-3px')
  await page.keyboard.press('Tab')
  await expect(download).toBeFocused()
  const outline = await outlineOf(download)
  expect(outline.style).not.toBe('none')
  expect(outline.offset).toBe('-3px')

  await page.setViewportSize({ width: 1920, height: 1000 })
  const rem = await page.evaluate(() =>
    Number.parseFloat(getComputedStyle(document.documentElement).fontSize),
  )
  const bubble = pdf.locator('[data-slot="message-bubble"]')
  await expect.poll(async () => (await bubble.boundingBox())!.width).toBeCloseTo(21.5 * rem, 0)

  await page.setViewportSize({ width: 390, height: 844 })
  const list = (await conversation.locator('ol').first().boundingBox())!.width
  await expect.poll(async () => (await pdf.boundingBox())!.width / list).toBeCloseTo(0.92, 1)
  await expect
    .poll(async () => (await received.nth(3).boundingBox())!.width / list)
    .toBeCloseTo(0.78, 1)
  await expect(pdf.getByText('.pdf', { exact: true })).toBeVisible()
  await expect(pdf.getByText('1 KB', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})

function wavBase64(seconds: number) {
  const rate = 8000
  const samples = rate * seconds
  const buffer = Buffer.alloc(44 + samples)
  buffer.write('RIFF', 0)
  buffer.writeUInt32LE(36 + samples, 4)
  buffer.write('WAVE', 8)
  buffer.write('fmt ', 12)
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(1, 22)
  buffer.writeUInt32LE(rate, 24)
  buffer.writeUInt32LE(rate, 28)
  buffer.writeUInt16LE(1, 32)
  buffer.writeUInt16LE(8, 34)
  buffer.write('data', 36)
  buffer.writeUInt32LE(samples, 40)
  buffer.fill(128, 44)
  return buffer.toString('base64')
}

const speedPill = (player: Locator) => player.getByRole('button', { name: /^Velocidade do áudio:/ })

const playbackRate = (player: Locator) =>
  player.locator('audio').evaluate((audio: HTMLAudioElement) => audio.playbackRate)

test('a velocidade do áudio cicla 1×, 1,5× e 2×, vale na hora para todos os players e cabe no celular', async ({
  page,
  request,
  baseURL,
}) => {
  await page.emulateMedia({ colorScheme: 'light' })
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { phone: number } = unique()
  const receiveAudio = (data: string, durationSeconds = 4) =>
    phone(request, sector.id, 'receive', {
      externalMessageId: `E2E-${unique().id}`,
      phone: number,
      contactName: 'Clara Cliente',
      type: 'audio',
      media: { data, mimeType: 'audio/wav', durationSeconds },
    })
  await receiveAudio(wavBase64(4))
  await receiveAudio(wavBase64(4))
  await receiveAudio('T2dnUw==')

  await signIn(page, agent, userPassword)
  await openQueued(page, 'Clara Cliente', number)
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  const received = conversation.getByRole('listitem', { name: 'Mensagem recebida' })
  await expect(received).toHaveCount(3)

  const first = received.nth(0).getByRole('group', { name: 'Áudio' })
  const second = received.nth(1).getByRole('group', { name: 'Áudio' })
  const unavailable = received.nth(2).getByRole('group', { name: 'Áudio' })
  await expect(unavailable).toContainText('Áudio indisponível')
  await expect(speedPill(unavailable)).toHaveCount(0)

  await expect(speedPill(first)).toHaveAccessibleName('Velocidade do áudio: 1×')
  await expect(speedPill(first)).toHaveText('1×')
  await expect(speedPill(first)).toHaveAttribute('title', 'Velocidade do áudio')
  await expect.poll(() => playbackRate(first)).toBe(1)
  await expect(speedPill(second)).toHaveText('1×')

  const width = async (player: Locator) => (await player.boundingBox())!.width
  const playerWidth = await width(first)

  await speedPill(first).hover()
  await expect(
    page.locator('[data-slot="tooltip-content"]', { hasText: 'Velocidade do áudio' }),
  ).toBeVisible()
  await page.mouse.move(0, 0)
  await speedPill(first).focus()
  await expect(speedPill(first)).toBeFocused()
  const outline = await speedPill(first).evaluate((element) => {
    const style = getComputedStyle(element)
    return { style: style.outlineStyle, width: style.outlineWidth }
  })
  expect(outline.style).not.toBe('none')
  expect(outline.width).not.toBe('0px')

  await speedPill(first).click()
  await expect(speedPill(first)).toHaveAccessibleName('Velocidade do áudio: 1,5×')
  await expect(speedPill(first)).toHaveText('1,5×')
  await expect.poll(() => playbackRate(first)).toBe(1.5)
  await expect(speedPill(second)).toHaveText('1,5×')
  await expect.poll(() => playbackRate(second)).toBe(1.5)
  expect(await width(first)).toBe(playerWidth)

  await speedPill(first).click()
  await expect(speedPill(first)).toHaveText('2×')
  await expect.poll(() => playbackRate(first)).toBe(2)
  await expect(speedPill(second)).toHaveText('2×')
  await expect.poll(() => playbackRate(second)).toBe(2)
  expect(await width(first)).toBe(playerWidth)

  await speedPill(first).click()
  await expect(speedPill(first)).toHaveText('1×')
  await expect.poll(() => playbackRate(first)).toBe(1)
  await expect(speedPill(second)).toHaveText('1×')
  await expect.poll(() => playbackRate(second)).toBe(1)

  const audio = first.locator('audio')
  const currentTime = () => audio.evaluate((element: HTMLAudioElement) => element.currentTime)
  await first.getByRole('button', { name: 'Tocar áudio' }).click()
  await expect.poll(currentTime, { timeout: 5_000 }).toBeGreaterThan(0.05)
  await speedPill(first).click()
  await expect(speedPill(first)).toHaveText('1,5×')
  await expect.poll(() => playbackRate(first)).toBe(1.5)
  expect(await audio.evaluate((element: HTMLAudioElement) => element.paused)).toBe(false)
  const during = await currentTime()
  expect(during).toBeGreaterThan(0.05)
  await expect.poll(currentTime, { timeout: 5_000 }).toBeGreaterThan(during)
  await first.getByRole('button', { name: 'Pausar áudio' }).click()
  await expect(first.getByRole('button', { name: 'Tocar áudio' })).toBeVisible()

  await speedPill(first).click()
  await expect(speedPill(first)).toHaveText('2×')
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()
  await page.getByRole('button', { name: 'Gravar áudio' }).click()
  await expect(page.getByRole('status', { name: 'Gravação de áudio' })).toContainText('Gravando')
  await page.waitForTimeout(1200)
  await page.getByRole('button', { name: 'Concluir gravação' }).click()
  const recorded = page.getByRole('group', { name: 'Áudio gravado' })
  await expect(speedPill(recorded)).toHaveText('2×')
  await expect.poll(() => playbackRate(recorded)).toBe(2)

  await page.setViewportSize({ width: 320, height: 640 })
  const recordedWidth = await width(recorded)
  await speedPill(recorded).click()
  await expect(speedPill(recorded)).toHaveText('1×')
  expect(await width(recorded)).toBe(recordedWidth)
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(320)
  for (const button of [speedPill(recorded), page.getByRole('button', { name: 'Enviar áudio' })]) {
    const box = (await button.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(320)
  }
})

test('a velocidade do áudio persiste ao recarregar e funciona com o armazenamento bloqueado', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await phone(request, sector.id, 'pair')
  const { phone: number } = unique()
  await phone(request, sector.id, 'receive', {
    externalMessageId: `E2E-${unique().id}`,
    phone: number,
    contactName: 'Clara Cliente',
    type: 'audio',
    media: { data: wavBase64(4), mimeType: 'audio/wav', durationSeconds: 4 },
  })

  await signIn(page, agent, userPassword)
  await openQueued(page, 'Clara Cliente', number)
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  const player = conversation.getByRole('listitem', { name: 'Mensagem recebida' }).first()
  const pill = speedPill(player)

  await pill.click()
  await pill.click()
  await expect(pill).toHaveText('2×')
  await expect.poll(() => playbackRate(player)).toBe(2)
  expect(await page.evaluate(() => localStorage.getItem('audio-speed'))).toBe('2')

  await page.reload()
  await expect(page.getByRole('heading', { name: 'Clara Cliente' })).toBeVisible()
  const reloaded = page
    .getByRole('region', { name: 'Conversa', exact: true })
    .getByRole('listitem', { name: 'Mensagem recebida' })
    .first()
  await expect(speedPill(reloaded)).toHaveText('2×')
  await expect.poll(() => playbackRate(reloaded)).toBe(2)
  const ticketUrl = page.url()

  const context = await browser.newContext()
  const blocked = await context.newPage()
  const errors: string[] = []
  blocked.on('pageerror', (error) => errors.push(error.message))
  await blocked.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('Armazenamento bloqueado', 'SecurityError')
      },
    })
  })
  await signIn(blocked, agent, userPassword)
  await blocked.goto(ticketUrl)
  const blockedPlayer = blocked
    .getByRole('region', { name: 'Conversa', exact: true })
    .getByRole('listitem', { name: 'Mensagem recebida' })
    .first()
  const blockedPill = speedPill(blockedPlayer)
  await expect(blockedPill).toHaveText('1×')
  await blockedPill.click()
  await expect(blockedPill).toHaveText('1,5×')
  await expect.poll(() => playbackRate(blockedPlayer)).toBe(1.5)
  await blockedPill.click()
  await expect(blockedPill).toHaveText('2×')
  await expect.poll(() => playbackRate(blockedPlayer)).toBe(2)
  expect(errors).toEqual([])
  await context.close()
})
