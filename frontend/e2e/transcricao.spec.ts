import {
  expect,
  request as apiRequest,
  test,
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
  unique,
  userPassword,
} from './fixtures'

// O serviço falso da transcrição é um só para toda a execução, e os controles (/hold, /release,
// /release-and-hold e /fail) valem para todos os áudios: os testes deste arquivo seguem em série para não segurar
// nem forçar a falha de outro teste. Outro arquivo que passe a usar o falso (ou os controles)
// precisa rodar em série com este: com fullyParallel, isso pede uma execução só de um worker
// (--workers=1) ou uma dependência entre projetos — `test.describe.configure({ mode: 'serial' })`
// vale apenas dentro do arquivo.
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

// O controle do serviço falso: segura a resposta, solta, força falha e volta ao normal.
async function control(
  request: APIRequestContext,
  action: 'hold' | 'release' | 'release-and-hold' | 'fail' | 'busy' | 'reset',
) {
  ok(await request.post(`${transcriber}/${action}`))
}

test.describe('balão do áudio recebido', () => {
  test.afterEach(async ({ request }) => {
    // Uma falha no meio do teste não pode deixar o áudio preso nem o serviço falso falhando.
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
    await receiveAudio(7) // Transcrever
    await receiveAudio(9) // falha, com Tentar de novo
    await receiveAudio(700) // acima de 10 minutos

    await signIn(page, agent, userPassword)
    await openQueued(page, 'Clara Cliente', number)
    const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
    const received = conversation.getByRole('listitem', { name: 'Mensagem recebida' })
    await expect(received).toHaveCount(3)

    // Sem transcrição: o botão, no balão do áudio recebido.
    const short = received.nth(0)
    const shortBlock = short.locator('[data-slot="audio-transcription"]')
    await expect(short.getByRole('button', { name: 'Transcrever' })).toBeVisible()

    // O clique mostra Transcrevendo… na hora, com o serviço segurando a resposta, e leva o foco
    // para o bloco: o botão sai da tela e o teclado não volta ao início da conversa.
    await control(request, 'hold')
    await page.evaluate(
      () => ((window as unknown as { semRecarregar: boolean }).semRecarregar = true),
    )
    await short.getByRole('button', { name: 'Transcrever' }).click()
    await expect(short.getByRole('status')).toContainText('Transcrevendo…')
    await expect(shortBlock).toBeFocused()
    await expect(short).not.toContainText('Transcrição de teste do áudio.')

    // Soltar a resposta: o texto aparece sozinho, pelo aviso em tempo real, sem recarregar a página.
    await control(request, 'release')
    await expect(short).toContainText('Transcrição', { timeout: 15_000 })
    await expect(short).toContainText('Transcrição de teste do áudio.')
    await expect(short.getByRole('button', { name: 'Transcrever' })).toHaveCount(0)
    // O foco continua no bloco depois de o texto chegar.
    await expect(shortBlock).toBeFocused()
    expect(
      await page.evaluate(() => (window as unknown as { semRecarregar?: boolean }).semRecarregar),
    ).toBe(true)

    // Áudio acima de 10 minutos: o aviso, sem botão.
    const long = received.nth(2)
    await expect(long).toContainText('Áudio longo demais para transcrever')
    await expect(long.getByRole('button', { name: 'Transcrever' })).toHaveCount(0)
    await expect(long.getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0)

    // Falha: o aviso e Tentar de novo; o novo clique volta a transcrever e mostra o texto.
    const failing = received.nth(1)
    const failingBlock = failing.locator('[data-slot="audio-transcription"]')
    await control(request, 'fail')
    await failing.getByRole('button', { name: 'Transcrever' }).click()
    await expect(failing).toContainText('Não foi possível transcrever.')
    await control(request, 'reset')
    await failing.getByRole('button', { name: 'Tentar de novo' }).click()
    await expect(failingBlock).toBeFocused()
    await expect(failing).toContainText('Transcrição de teste do áudio.', { timeout: 15_000 })

    // Áudio enviado pelo atendente: sem botão e sem texto.
    await page.getByRole('button', { name: 'Assumir', exact: true }).click()
    await expect(page.getByText('Chamado assumido')).toBeVisible()
    await page.getByRole('button', { name: 'Gravar áudio' }).click()
    await expect(page.getByRole('status', { name: 'Gravação de áudio' })).toContainText('Gravando')
    await page.waitForTimeout(1500)
    await page.getByRole('button', { name: 'Concluir gravação' }).click()
    await page.getByRole('button', { name: 'Enviar áudio' }).click()
    const sent = conversation.getByRole('listitem', { name: 'Mensagem enviada' })
    await expect(sent).toContainText('Enviada', { timeout: 15_000 })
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

    // O pedido vai para o backend de verdade; o atraso é só na resposta, para o botão ficar
    // desabilitado tempo bastante para conferir, e o serviço falso segura o processamento.
    await control(request, 'hold')
    let calls = 0
    await page.route('**/api/messages/*/transcribe', async (route) => {
      calls += 1
      await new Promise((resolve) => setTimeout(resolve, 1000))
      await route.continue()
    })

    await button.click()
    await expect(button).toBeDisabled()
    // Um clique que ainda chegue no botão desabilitado não pede de novo.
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

    // O primeiro áudio fica preso no serviço e o segundo espera a vez: "Na fila".
    await control(request, 'hold')
    await first.getByRole('button', { name: 'Transcrever' }).click()
    await expect(first.getByRole('status')).toContainText('Transcrevendo…')
    await second.getByRole('button', { name: 'Transcrever' }).click()
    await expect(second.getByRole('status')).toContainText('Na fila')

    // Solta o primeiro e já segura o próximo no mesmo controle: o primeiro conclui, e o
    // segundo, quando a fila o pega, fica em "Transcrevendo…" sem depender de tempo.
    await control(request, 'release-and-hold')
    await expect(first).toContainText('Transcrição de teste do áudio.', { timeout: 15_000 })
    await expect(second.getByRole('status')).toContainText('Transcrevendo…')
    await expect(second).not.toContainText('Transcrição de teste do áudio.')

    // Solto, o segundo conclui sozinho.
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

    // O primeiro áudio fica preso no serviço: sai "Transcrevendo…" e segura a vez. O serviço já
    // fica armado para responder ocupado quando essa resposta for liberada: os dois controles
    // entram antes do clique, então a volta para "Na fila" não depende do tempo da nova tentativa.
    await control(request, 'hold')
    await control(request, 'busy')
    await first.getByRole('button', { name: 'Transcrever' }).click()
    await expect(first.getByRole('status')).toContainText('Transcrevendo…')

    // O segundo espera a vez: o serviço transcreve um áudio por vez.
    await second.getByRole('button', { name: 'Transcrever' }).click()
    await expect(second.getByRole('status')).toContainText('Na fila')

    // Liberado, o primeiro pedido volta ocupado: ele retorna para "Na fila", sem falhar.
    await control(request, 'release')
    await expect(first.getByRole('status')).toContainText('Na fila')

    // A fila tenta de novo sozinha e transcreve os dois, sem um clique novo.
    await expect(first).toContainText('Transcrição de teste do áudio.', { timeout: 15_000 })
    await expect(second).toContainText('Transcrição de teste do áudio.', { timeout: 15_000 })
  })
})
