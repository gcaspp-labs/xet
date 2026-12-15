import {
  expect,
  request as apiRequest,
  type APIRequestContext,
  type APIResponse,
} from '@playwright/test'
import {
  admin,
  json,
  openQueued,
  seedDirectory,
  seedSector,
  signIn,
  test,
  unique,
  userPassword,
} from './fixtures'

test.describe.configure({ mode: 'serial' })

const transcriber = '/api/test/transcriber'

const ok = (response: APIResponse) => expect(response.ok()).toBeTruthy()

async function connectSector(baseURL: string, sectorId: number) {
  const api = await apiRequest.newContext({ baseURL })
  ok(await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } }))
  ok(await api.post(`/api/sectors/${sectorId}/connection`))
  await api.dispose()
}

async function phone(request: APIRequestContext, sectorId: number, action: string, data?: object) {
  ok(await request.post(`/api/test/messaging/sectors/${sectorId}/${action}`, { data }))
}

async function control(
  request: APIRequestContext,
  action: 'hold' | 'release' | 'release-and-hold' | 'fail' | 'busy' | 'reset',
) {
  ok(await request.post(`${transcriber}/${action}`))
}

test.describe('balão do áudio recebido', () => {
  test.afterEach(async ({ request }) => {
    await control(request, 'release')
    await control(request, 'reset')
  })

  test('os cinco estados aparecem no balão, e o texto chega sem recarregar', async ({
    page,
    request,
    baseURL,
  }) => {
    const { sector, agent } = await seedSector(baseURL!)
    await connectSector(baseURL!, sector.id)
    await phone(request, sector.id, 'pair')
    const { phone: number } = unique()
    const receiveAudio = (durationSeconds: number) =>
      phone(request, sector.id, 'receive', {
        externalMessageId: `E2E-${unique().id}`,
        phone: number,
        contactName: 'Clara Cliente',
        type: 'audio',
        media: { data: 'T2dnUw==', mimeType: 'audio/ogg; codecs=opus', durationSeconds },
      })
    await receiveAudio(7)
    await receiveAudio(9)
    await receiveAudio(700)

    await signIn(page, agent, userPassword)
    await openQueued(page, 'Clara Cliente', number)
    const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
    const received = conversation.getByRole('listitem', { name: 'Mensagem recebida' })
    await expect(received).toHaveCount(3)

    const short = received.nth(0)
    const shortBlock = short.locator('[data-slot="audio-transcription"]')
    await expect(short.getByRole('button', { name: 'Transcrever' })).toBeVisible()

    await control(request, 'hold')
    await page.evaluate(
      () => ((window as unknown as { semRecarregar: boolean }).semRecarregar = true),
    )
    await short.getByRole('button', { name: 'Transcrever' }).click()
    await expect(short.getByRole('status')).toContainText('Transcrevendo…')
    await expect(shortBlock).toBeFocused()
    await expect(short).not.toContainText('Transcrição de teste do áudio.')

    await control(request, 'release')
    await expect(short).toContainText('Transcrição', { timeout: 15_000 })
    await expect(short).toContainText('Transcrição de teste do áudio.')
    await expect(short.getByRole('button', { name: 'Transcrever' })).toHaveCount(0)
    await expect(shortBlock).toBeFocused()
    expect(
      await page.evaluate(() => (window as unknown as { semRecarregar?: boolean }).semRecarregar),
    ).toBe(true)

    const long = received.nth(2)
    await expect(long).toContainText('Áudio longo demais para transcrever')
    await expect(long.getByRole('button', { name: 'Transcrever' })).toHaveCount(0)
    await expect(long.getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0)

    const failing = received.nth(1)
    const failingBlock = failing.locator('[data-slot="audio-transcription"]')
    await control(request, 'fail')
    await failing.getByRole('button', { name: 'Transcrever' }).click()
    await expect(failing).toContainText('Não foi possível transcrever.')
    await control(request, 'reset')
    await failing.getByRole('button', { name: 'Tentar de novo' }).click()
    await expect(failingBlock).toBeFocused()
    await expect(failing).toContainText('Transcrição de teste do áudio.', { timeout: 15_000 })

    await page.getByRole('button', { name: 'Assumir', exact: true }).click()
    await expect(page.getByText('Chamado assumido')).toBeVisible()
    await page.getByRole('button', { name: 'Gravar áudio' }).click()
    await expect(page.getByRole('status', { name: 'Gravação de áudio' })).toContainText('Gravando')
    await page.waitForTimeout(1500)
    await page.getByRole('button', { name: 'Concluir gravação' }).click()
    await page.getByRole('button', { name: 'Enviar áudio' }).click()
    const sent = conversation.getByRole('listitem', { name: 'Mensagem enviada' })
    await expect(sent.locator('[data-slot="message-status"]')).toHaveAttribute(
      'aria-label',
      'Enviada',
      { timeout: 15_000 },
    )
    await expect(sent.getByRole('button', { name: 'Transcrever' })).toHaveCount(0)
    await expect(sent).not.toContainText('Transcrição')
  })

  test('um clique só: o botão desabilita durante o pedido e o bloco fica com o foco', async ({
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
      contactName: 'Dora Duplo',
      type: 'audio',
      media: { data: 'T2dnUw==', mimeType: 'audio/ogg; codecs=opus', durationSeconds: 7 },
    })
    await signIn(page, agent, userPassword)
    await openQueued(page, 'Dora Duplo', number)
    const received = page
      .getByRole('region', { name: 'Conversa', exact: true })
      .getByRole('listitem', { name: 'Mensagem recebida' })
    const block = received.locator('[data-slot="audio-transcription"]')
    const button = received.getByRole('button', { name: 'Transcrever' })

    await control(request, 'hold')
    let calls = 0
    await page.route('**/api/messages/*/transcribe', async (route) => {
      calls += 1
      await new Promise((resolve) => setTimeout(resolve, 1000))
      await route.continue()
    })

    await button.click()
    await expect(button).toBeDisabled()
    await button.evaluate((element) => (element as HTMLButtonElement).click())
    await expect(received.getByRole('status')).toContainText('Transcrevendo…')
    await expect(block).toBeFocused()
    expect(calls).toBe(1)

    await control(request, 'release')
    await expect(received).toContainText('Transcrição de teste do áudio.', { timeout: 15_000 })
    expect(calls).toBe(1)
  })

  test('o texto e o botão também aparecem no detalhe do atendimento encerrado', async ({
    page,
    request,
    baseURL,
  }) => {
    const { sector, agent } = await seedSector(baseURL!)
    await connectSector(baseURL!, sector.id)
    await phone(request, sector.id, 'pair')
    const { id, phone: number } = unique()
    const [organization] = await seedDirectory(
      baseURL!,
      [{ name: `Prefeitura ${id}` }],
      [{ name: `Rita ${id}`, phone: number, organization: 0, sector: sector.id }],
    )
    const admins = await apiRequest.newContext({ baseURL })
    ok(
      await admins.post('/api/auth/login', {
        data: { email: admin.email, password: admin.password },
      }),
    )
    const sectorModule = await json<{ id: number }>(
      await admins.post(`/api/sectors/${sector.id}/modules`, { data: { name: 'Folha' } }),
    )
    await phone(request, sector.id, 'receive', {
      externalMessageId: `E2E-${id}`,
      phone: number,
      contactName: `Rita ${id}`,
      type: 'audio',
      media: { data: 'T2dnUw==', mimeType: 'audio/ogg; codecs=opus', durationSeconds: 7 },
    })

    const api = await apiRequest.newContext({ baseURL })
    ok(await api.post('/api/auth/login', { data: { email: agent, password: userPassword } }))
    const tickets = await json<{ id: number }[]>(await api.get(`/api/sectors/${sector.id}/tickets`))
    ok(await api.post(`/api/tickets/${tickets[0].id}/assign`))
    ok(
      await api.post(`/api/tickets/${tickets[0].id}/close`, {
        data: {
          subject: 'Áudio',
          resolution: 'Ouvido.',
          moduleIds: [sectorModule.id],
          organizationId: organization.id,
        },
      }),
    )
    await api.dispose()
    await admins.dispose()

    await signIn(page, agent, userPassword)
    await page.goto(`/atendimentos/${tickets[0].id}`)
    await expect(page.getByRole('status', { name: 'Só leitura' })).toBeVisible()
    const received = page
      .getByRole('region', { name: 'Conversa', exact: true })
      .getByRole('listitem', { name: 'Mensagem recebida' })
    await received.getByRole('button', { name: 'Transcrever' }).click()
    await expect(received).toContainText('Transcrição de teste do áudio.', { timeout: 15_000 })
  })

  test('o segundo áudio troca de Na fila para Transcrevendo… quando chega a vez', async ({
    page,
    request,
    baseURL,
  }) => {
    const { sector, agent } = await seedSector(baseURL!)
    await connectSector(baseURL!, sector.id)
    await phone(request, sector.id, 'pair')
    const { phone: number } = unique()
    const receiveAudio = () =>
      phone(request, sector.id, 'receive', {
        externalMessageId: `E2E-${unique().id}`,
        phone: number,
        contactName: 'Eva Vez',
        type: 'audio',
        media: { data: 'T2dnUw==', mimeType: 'audio/ogg; codecs=opus', durationSeconds: 7 },
      })
    await receiveAudio()
    await receiveAudio()

    await signIn(page, agent, userPassword)
    await openQueued(page, 'Eva Vez', number)
    const received = page
      .getByRole('region', { name: 'Conversa', exact: true })
      .getByRole('listitem', { name: 'Mensagem recebida' })
    await expect(received).toHaveCount(2)
    const first = received.nth(0)
    const second = received.nth(1)

    await control(request, 'hold')
    await first.getByRole('button', { name: 'Transcrever' }).click()
    await expect(first.getByRole('status')).toContainText('Transcrevendo…')
    await second.getByRole('button', { name: 'Transcrever' }).click()
    await expect(second.getByRole('status')).toContainText('Na fila')

    await control(request, 'release-and-hold')
    await expect(first).toContainText('Transcrição de teste do áudio.', { timeout: 15_000 })
    await expect(second.getByRole('status')).toContainText('Transcrevendo…')
    await expect(second).not.toContainText('Transcrição de teste do áudio.')

    await control(request, 'release')
    await expect(second).toContainText('Transcrição de teste do áudio.', { timeout: 15_000 })
    await expect(second.getByRole('button', { name: 'Transcrever' })).toHaveCount(0)
  })

  test('espera na fila a vez do serviço e volta para Na fila quando ele está ocupado', async ({
    page,
    request,
    baseURL,
  }) => {
    const { sector, agent } = await seedSector(baseURL!)
    await connectSector(baseURL!, sector.id)
    await phone(request, sector.id, 'pair')
    const { phone: number } = unique()
    const receiveAudio = () =>
      phone(request, sector.id, 'receive', {
        externalMessageId: `E2E-${unique().id}`,
        phone: number,
        contactName: 'Elisa Espera',
        type: 'audio',
        media: { data: 'T2dnUw==', mimeType: 'audio/ogg; codecs=opus', durationSeconds: 7 },
      })
    await receiveAudio()
    await receiveAudio()

    await signIn(page, agent, userPassword)
    await openQueued(page, 'Elisa Espera', number)
    const received = page
      .getByRole('region', { name: 'Conversa', exact: true })
      .getByRole('listitem', { name: 'Mensagem recebida' })
    await expect(received).toHaveCount(2)
    const first = received.nth(0)
    const second = received.nth(1)

    await control(request, 'hold')
    await control(request, 'busy')
    await first.getByRole('button', { name: 'Transcrever' }).click()
    await expect(first.getByRole('status')).toContainText('Transcrevendo…')

    await second.getByRole('button', { name: 'Transcrever' }).click()
    await expect(second.getByRole('status')).toContainText('Na fila')

    await control(request, 'release')
    await expect(first.getByRole('status')).toContainText('Na fila')

    await expect(first).toContainText('Transcrição de teste do áudio.', { timeout: 15_000 })
    await expect(second).toContainText('Transcrição de teste do áudio.', { timeout: 15_000 })
  })
})
