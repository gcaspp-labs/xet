import { expect, type Locator, request } from '@playwright/test'
import {
  admin,
  adminApi,
  agentDisplayName,
  json,
  ok,
  seedDirectory,
  seedSector,
  signIn,
  test,
  unique,
  unrouteAfterEach,
  userPassword,
} from './fixtures'

type Ticket = { id: number; protocol: string; status: string; contact: { name: string } }

unrouteAfterEach()

function dropPrevented(target: Locator, type: 'dragover' | 'drop') {
  return target.evaluate((el, eventType) => {
    const data = new DataTransfer()
    data.items.add(
      new File([new Uint8Array([1, 2, 3])], 'balancete.pdf', { type: 'application/pdf' }),
    )
    const event = new DragEvent(eventType, {
      dataTransfer: data,
      bubbles: true,
      cancelable: true,
    })
    el.dispatchEvent(event)
    return event.defaultPrevented
  }, type)
}

async function contactIdOf(baseURL: string, name: string) {
  const api = await adminApi(baseURL)
  const response = await api.get(`/api/contacts?q=${encodeURIComponent(name)}`)
  expect(response.ok()).toBeTruthy()
  const listed = (await response.json()) as { items: { id: number; name: string }[] }
  await api.dispose()
  const contact = listed.items.find((item) => item.name === name)
  expect(contact, `contato ${name}`).toBeDefined()
  return contact!.id
}

async function seedContactHistory(baseURL: string, { extraResolved = 0 } = {}) {
  const { sector, agent } = await seedSector(baseURL)
  const destination = await seedSector(baseURL)
  const { id, phone } = unique()
  const contactName = `Rita ${id}`
  const [organization] = await seedDirectory(
    baseURL,
    [{ name: `Prefeitura ${id}` }],
    [{ name: contactName, phone, organization: 0, sector: sector.id }],
  )

  const api = await request.newContext({ baseURL })
  ok(await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } }))
  for (const sectorId of [sector.id, destination.sector.id]) {
    ok(await api.post(`/api/sectors/${sectorId}/connection`))
    ok(await api.post(`/api/test/messaging/sectors/${sectorId}/pair`))
  }
  const module = await json<{ id: number }>(
    await api.post(`/api/sectors/${sector.id}/modules`, { data: { name: 'Folha' } }),
  )

  const agentApi = await request.newContext({ baseURL })
  ok(await agentApi.post('/api/auth/login', { data: { email: agent, password: userPassword } }))
  const queued = async () => {
    const tickets = await json<Ticket[]>(await agentApi.get(`/api/sectors/${sector.id}/tickets`))
    return tickets.filter(
      (ticket) => ticket.status === 'queued' && ticket.contact.name === contactName,
    )
  }
  let sent = 0
  const receive = async (body: string) =>
    ok(
      await api.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
        data: { externalMessageId: `E2E-${id}-${sent++}`, phone, contactName, body },
      }),
    )

  const closed = [
    {
      body: 'Preciso da segunda via do boleto do IPTU',
      subject: 'Segunda via do boleto do IPTU',
      resolution: 'Boleto reenviado por e-mail.',
    },
    {
      body: 'A senha do portal não funciona',
      subject: 'Senha do portal do cidadão',
      resolution: 'Senha redefinida no atendimento.',
    },
    {
      body: 'Preciso de ajuda com meus documentos',
      subject: 'Cadastro desatualizado no portal',
      resolution: 'Orientado a atualizar o e-mail.',
    },
    {
      body: 'Preciso de ajuda com meus documentos',
      subject: 'Isenção de IPTU',
      resolution: 'Certidão enviada por e-mail.',
    },
  ]
  const tickets: { id: number; protocol: string }[] = []
  for (const ticket of closed) {
    await receive(ticket.body)
    const [current] = await queued()
    ok(await agentApi.post(`/api/tickets/${current.id}/assign`))
    ok(
      await agentApi.post(`/api/tickets/${current.id}/close`, {
        data: {
          subject: ticket.subject,
          resolution: ticket.resolution,
          moduleIds: [module.id],
          organizationId: organization.id,
        },
      }),
    )
    tickets.push({ id: current.id, protocol: current.protocol })
  }

  await api.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
    data: {
      externalMessageId: `E2E-${id}-audio`,
      phone,
      contactName,
      type: 'audio',
      media: { data: 'T2dnUw==', mimeType: 'audio/ogg; codecs=opus', durationSeconds: 7 },
    },
  })
  const [withAudio] = await queued()
  ok(await agentApi.post(`/api/tickets/${withAudio.id}/assign`))
  const messages = await json<{ id: number; type: string }[]>(
    await agentApi.get(`/api/tickets/${withAudio.id}/messages`),
  )
  const audio = messages.find((message) => message.type === 'audio')!
  ok(await agentApi.post(`/api/messages/${audio.id}/transcribe`))
  await expect
    .poll(async () => {
      const list = await json<{ id: number; transcription: { status: string } | null }[]>(
        await agentApi.get(`/api/tickets/${withAudio.id}/messages`),
      )
      return list.find((message) => message.id === audio.id)?.transcription?.status
    })
    .toBe('done')
  ok(
    await agentApi.post(`/api/tickets/${withAudio.id}/close`, {
      data: {
        subject: 'Gravação recebida',
        resolution: 'Ouvida pela equipe.',
        moduleIds: [module.id],
        organizationId: organization.id,
      },
    }),
  )

  const contactId = await contactIdOf(baseURL, contactName)
  const ended = new Date(Date.now() - 60_000)
  const started = new Date(ended.getTime() - 30 * 60_000)
  const phoneTicket = await json<{ id: number; protocol: string }>(
    await agentApi.post(`/api/sectors/${sector.id}/phone-tickets`, {
      data: {
        contactId,
        organizationId: organization.id,
        moduleIds: [module.id],
        subject: 'Acesso por telefone',
        resolution: 'Orientado por telefone.',
        startedAt: started.toISOString(),
        endedAt: ended.toISOString(),
        clientRequestId: crypto.randomUUID(),
      },
    }),
  )

  await receive('Cancelado por engano')
  const [cancelled] = await queued()
  ok(await agentApi.post(`/api/tickets/${cancelled.id}/assign`))
  ok(await agentApi.post(`/api/tickets/${cancelled.id}/cancel`, { data: { reason: 'Engano.' } }))

  await receive('Transferir para outro setor')
  const [transferred] = await queued()
  ok(await agentApi.post(`/api/tickets/${transferred.id}/assign`))
  ok(
    await agentApi.post(`/api/tickets/${transferred.id}/sector-transfer`, {
      data: { sectorId: destination.sector.id },
    }),
  )

  await receive('Mensagem mesclada de teste')
  const [merged] = await queued()
  ok(await agentApi.post(`/api/tickets/${merged.id}/assign`))
  ok(
    await agentApi.post(`/api/tickets/${merged.id}/merge-into-closed`, {
      data: { targetTicketId: tickets[0].id, via: 'assigned' },
    }),
  )

  await receive('Preciso de ajuda com o alvará')
  const [pending] = await queued()
  ok(await agentApi.post(`/api/tickets/${pending.id}/assign`))
  ok(
    await agentApi.post(`/api/tickets/${pending.id}/pending`, {
      data: { reason: 'Aguardando o alvará da prefeitura' },
    }),
  )

  const extras: { id: number; protocol: string }[] = []
  for (let i = 0; i < extraResolved; i++) {
    await receive(`Mensagem extra ${i}`)
    const [extra] = await queued()
    ok(await agentApi.post(`/api/tickets/${extra.id}/assign`))
    ok(
      await agentApi.post(`/api/tickets/${extra.id}/close`, {
        data: {
          subject: `Assunto extra ${i}`,
          resolution: `Resolução extra ${i}`,
          moduleIds: [module.id],
          organizationId: organization.id,
        },
      }),
    )
    extras.push({ id: extra.id, protocol: extra.protocol })
  }

  await receive('O boleto veio com valor errado')
  const [current] = await queued()
  await agentApi.dispose()

  const other = unique()
  const otherName = `Bruno ${other.id}`
  await seedDirectory(
    baseURL,
    [{ name: `Prefeitura ${other.id}` }],
    [{ name: otherName, phone: other.phone, organization: 0, sector: sector.id }],
  )
  ok(
    await api.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
      data: {
        externalMessageId: `E2E-${other.id}`,
        phone: other.phone,
        contactName: otherName,
        body: 'Preciso de ajuda',
      },
    }),
  )
  const others = await json<Ticket[]>(await api.get(`/api/sectors/${sector.id}/tickets`))
  const otherTicket = others.find((ticket) => ticket.contact.name === otherName)!
  await api.dispose()

  return {
    agent,
    agentName: agentDisplayName(agent),
    destination,
    organizationName: `Prefeitura ${id}`,
    contactName,
    currentId: current.id,
    currentProtocol: current.protocol,
    closed,
    tickets,
    audioTicket: { id: withAudio.id, protocol: withAudio.protocol },
    phoneTicket,
    cancelled: { id: cancelled.id, protocol: cancelled.protocol },
    transferred: { id: transferred.id, protocol: transferred.protocol },
    merged: { id: merged.id, protocol: merged.protocol },
    pendingId: pending.id,
    pendingProtocol: pending.protocol,
    extras,
    otherName,
    otherId: otherTicket.id,
    otherProtocol: otherTicket.protocol,
  }
}

const panelOf = (page: import('@playwright/test').Page) =>
  page.getByRole('region', { name: 'Fila, pendentes, em atendimento e histórico' })

test('aba Histórico do contato: só encerrados resolvidos, card novo, busca restrita e paginação', async ({
  page,
  baseURL,
}) => {
  const seed = await seedContactHistory(baseURL!, { extraResolved: 15 })
  const { tickets, contactName } = seed
  await signIn(page, seed.agent, userPassword)

  await expect(page.getByRole('tab', { name: 'Histórico' })).toHaveCount(0)
  await page.getByRole('button', { name: `Assumir chamado de ${contactName}` }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.currentId}$`))
  const panel = panelOf(page)
  await panel.getByRole('tab', { name: 'Histórico' }).click()
  const list = panel.getByRole('list', { name: 'Chamados do contato' })

  await expect(list.getByRole('listitem')).toHaveCount(20)
  await expect(panel.getByRole('button', { name: 'Carregar mais' })).toBeVisible()

  for (const hidden of [
    seed.currentProtocol,
    seed.pendingProtocol,
    seed.cancelled.protocol,
    seed.transferred.protocol,
    seed.merged.protocol,
  ]) {
    await expect(list.getByText(hidden)).toHaveCount(0)
  }
  await expect(list.getByText('Este chamado')).toHaveCount(0)

  const search = panel.getByRole('searchbox', { name: 'Buscar no histórico do contato' })
  await search.fill('boleto')
  await expect(list.getByRole('listitem')).toHaveCount(1)
  const first = list.getByRole('listitem').filter({ hasText: tickets[0].protocol })
  await expect(first).toContainText('Mensagem: “Preciso da segunda via do boleto do IPTU”')
  await expect(first).toContainText('Boleto reenviado por e-mail.')
  await expect(first).toContainText('Segunda via do boleto do IPTU')
  await expect(first).toContainText(seed.agentName)
  await expect(first).toContainText(/\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/)
  await expect(first).not.toContainText('Este chamado')
  await expect(first).not.toContainText(seed.organizationName)
  await expect(first.getByRole('link')).toHaveCount(0)
  await expect(
    first.getByRole('button', { name: `Visualizar chamado ${tickets[0].protocol}` }),
  ).toBeVisible()
  await expect(panel).toContainText('1 chamado com')
  await expect(list.getByRole('listitem').filter({ hasText: tickets[1].protocol })).toHaveCount(0)

  await search.fill('cadastro')
  await expect(list.getByRole('listitem')).toHaveCount(1)
  await expect(list).toContainText('Assunto: Cadastro desatualizado no portal')

  await search.fill('certidao')
  await expect(list.getByRole('listitem')).toHaveCount(1)
  await expect(list).toContainText('Resolução: Certidão enviada por e-mail.')

  await search.fill('teste do audio')
  await expect(list.getByRole('listitem')).toHaveCount(1)
  await expect(list).toContainText('Transcrição: Transcrição de teste do áudio.')
  await expect(panel).toContainText('1 chamado com')

  for (const excluded of ['alvará', 'engano', 'transferir', 'valor errado']) {
    await search.fill(excluded)
    await expect(panel).toContainText(`Nenhum chamado com “${excluded}”`)
    await expect(list).toHaveCount(0)
  }

  await search.fill('b')
  await expect(list.getByRole('listitem')).toHaveCount(20)

  await search.fill('inexistente')
  await expect(panel).toContainText('Nenhum chamado com “inexistente”')
  await expect(list).toHaveCount(0)
  await panel.getByRole('button', { name: 'Limpar busca' }).last().click()
  await expect(search).toHaveValue('')
  await expect(list.getByRole('listitem')).toHaveCount(20)

  await panel.getByRole('button', { name: 'Carregar mais' }).click()
  await expect(list.getByRole('listitem')).toHaveCount(21)
  await expect(panel.getByRole('button', { name: 'Carregar mais' })).toHaveCount(0)
  await expect(list).toContainText(tickets[0].protocol)
  await expect(
    list.getByRole('listitem').filter({ hasText: seed.phoneTicket.protocol }),
  ).toContainText('Avulso')
})

test('aba Histórico: Visualizar abre e fecha sem trocar de rota, devolve o foco e mantém a rolagem', async ({
  page,
  baseURL,
}) => {
  const seed = await seedContactHistory(baseURL!)
  const { tickets, contactName } = seed
  await signIn(page, seed.agent, userPassword)
  await page.getByRole('button', { name: `Assumir chamado de ${contactName}` }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.currentId}$`))
  const panel = panelOf(page)
  await panel.getByRole('tab', { name: 'Histórico' }).click()
  const list = panel.getByRole('list', { name: 'Chamados do contato' })

  const card = list.getByRole('listitem').filter({ hasText: tickets[1].protocol })
  const trigger = card.getByRole('button', { name: `Visualizar chamado ${tickets[1].protocol}` })
  await trigger.scrollIntoViewIfNeeded()
  const scroller = list.locator('..')
  const before = await scroller.evaluate((element) => {
    element.scrollTop = Math.floor((element.scrollHeight - element.clientHeight) / 2)
    return element.scrollTop
  })
  expect(before).toBeGreaterThan(0)

  await trigger.click()
  const dialog = page.getByRole('dialog', { name: contactName })
  await expect(dialog).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.currentId}$`))
  await expect(dialog).toContainText('A senha do portal não funciona')
  await expect(dialog.getByRole('heading', { name: 'Detalhes do encerramento' })).toBeVisible()
  await expect(dialog).toContainText('Senha do portal do cidadão')
  await expect(dialog).toContainText('Senha redefinida no atendimento.')
  await expect(dialog).toContainText('Folha')
  await expect(dialog.getByRole('status', { name: 'Só leitura' })).toContainText('Encerrado em')
  await expect(dialog.getByRole('textbox', { name: 'Mensagem' })).toHaveCount(0)
  for (const name of [
    'Gravar áudio',
    'Anexar arquivo',
    'Enviar mensagem',
    'Reenviar',
    'Assumir',
    'Encerrar',
    'Corrigir',
    'Devolver à fila',
    'Transferir',
    'Cancelar chamado',
    'Mais ações',
  ]) {
    await expect(dialog.getByRole('button', { name, exact: true })).toHaveCount(0)
  }
  await expect(
    dialog.getByRole('button', { name: /^(Reagir|Responder|Editar|Excluir)/ }),
  ).toHaveCount(0)

  for (const target of [
    dialog.getByRole('heading', { name: contactName }),
    dialog.getByRole('complementary', { name: 'Detalhes do encerramento' }),
  ]) {
    expect(await dropPrevented(target, 'dragover')).toBe(true)
    expect(await dropPrevented(target, 'drop')).toBe(true)
  }
  await expect(dialog.getByRole('textbox')).toHaveCount(0)

  await dialog.getByRole('button', { name: 'Fechar' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.currentId}$`))
  expect(await scroller.evaluate((element) => element.scrollTop)).toBe(before)

  await trigger.click()
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.currentId}$`))

  await trigger.click()
  await expect(dialog).toBeVisible()
  await page.mouse.click(5, 5)
  await expect(dialog).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.currentId}$`))
})

test('aba Histórico: a janela aberta por chamado em andamento mostra só a conversa', async ({
  page,
  baseURL,
}) => {
  const seed = await seedContactHistory(baseURL!)
  const { tickets, contactName } = seed
  await signIn(page, seed.agent, userPassword)
  await page.getByRole('button', { name: `Assumir chamado de ${contactName}` }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.currentId}$`))
  const panel = panelOf(page)
  await panel.getByRole('tab', { name: 'Histórico' }).click()
  const list = panel.getByRole('list', { name: 'Chamados do contato' })

  const target = tickets[1]
  await page.route(`**/api/tickets/${target.id}`, async (route) => {
    if (route.request().method() !== 'GET') return route.continue()
    try {
      const response = await route.fetch()
      const body = (await response.json()) as Record<string, unknown>
      await route.fulfill({
        response,
        json: {
          ...body,
          status: 'in_progress',
          closureType: null,
          closedAt: null,
          closedBy: null,
          assignee: { id: 1, name: 'Atendente Exemplo' },
        },
      })
    } catch {
      // A página fechou no fim do teste com a busca em voo; nenhuma conferência a espera.
    }
  })

  const trigger = list
    .getByRole('listitem')
    .filter({ hasText: target.protocol })
    .getByRole('button', { name: `Visualizar chamado ${target.protocol}` })
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: contactName })
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('Em atendimento')
  await expect(dialog).toContainText('A senha do portal não funciona')
  await expect(dialog.getByRole('status', { name: 'Só leitura' })).toContainText(
    'Em atendimento com Atendente Exemplo',
  )
  await expect(dialog.getByRole('heading', { name: 'Detalhes do encerramento' })).toHaveCount(0)
  await expect(dialog.getByRole('complementary', { name: 'Detalhes do encerramento' })).toHaveCount(
    0,
  )
  await dialog.getByRole('button', { name: 'Fechar' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

test('aba Histórico: contato sem encerrado resolvido mostra o começo do histórico', async ({
  page,
  baseURL,
}) => {
  const seed = await seedContactHistory(baseURL!)
  await signIn(page, seed.agent, userPassword)
  await page.getByRole('button', { name: `Assumir chamado de ${seed.contactName}` }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.currentId}$`))
  const panel = panelOf(page)
  await panel.getByRole('tab', { name: 'Histórico' }).click()
  await panel.getByRole('tab', { name: 'Fila' }).click()
  await page.getByRole('button', { name: `Assumir chamado de ${seed.otherName}` }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.otherId}$`))
  await panel.getByRole('tab', { name: 'Histórico' }).click()
  await expect(
    panel.getByRole('searchbox', { name: 'Buscar no histórico do contato' }),
  ).toHaveValue('')
  await expect(panel).toContainText('Primeiro chamado deste contato. O histórico começa aqui.')
  await expect(panel.getByRole('list', { name: 'Chamados do contato' })).toHaveCount(0)
  await expect(panel).not.toContainText(seed.otherProtocol)

  await page.setViewportSize({ width: 390, height: 800 })
  for (const size of ['', 'large', 'larger']) {
    await page.evaluate((value) => {
      if (value) localStorage.setItem('text-size', value)
      else localStorage.removeItem('text-size')
    }, size)
    await page.goto(`/chamados/${seed.otherId}`)
    await page.getByRole('tablist', { name: 'Mostrar' }).getByRole('tab', { name: /^Fila/ }).click()
    await panel.getByRole('tab', { name: 'Histórico' }).click()
    await expect(panel).toContainText('Primeiro chamado deste contato. O histórico começa aqui.')
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
  }
})

test('aba Histórico no celular, a janela de Visualizar ocupa a tela inteira e as abas cabem no painel', async ({
  page,
  baseURL,
}) => {
  const seed = await seedContactHistory(baseURL!)
  await signIn(page, seed.agent, userPassword)
  await page.setViewportSize({ width: 390, height: 800 })
  const blocks = page.getByRole('tablist', { name: 'Mostrar' })
  await blocks.getByRole('tab', { name: /^Fila/ }).click()
  await page.getByRole('button', { name: `Assumir chamado de ${seed.contactName}` }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.currentId}$`))
  await blocks.getByRole('tab', { name: /^Fila/ }).click()
  const panel = panelOf(page)
  const tabs = panel.getByRole('tablist')
  await expect(tabs.getByRole('tab')).toHaveCount(4)
  for (const name of ['Fila', 'Pendentes', 'Em atendimento', 'Histórico']) {
    const tab = tabs.getByRole('tab', { name: new RegExp(`^${name}`) })
    await expect(tab).toBeVisible()
    expect(await tab.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  }
  expect(await tabs.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  await tabs.getByRole('tab', { name: 'Histórico' }).click()
  const list = panel.getByRole('list', { name: 'Chamados do contato' })
  await expect(list).toContainText(seed.tickets[0].protocol)
  await expect(panel).not.toContainText(seed.currentProtocol)
  await expect(panel).not.toContainText('Este chamado')

  const trigger = list
    .getByRole('listitem')
    .filter({ hasText: seed.tickets[0].protocol })
    .getByRole('button', { name: `Visualizar chamado ${seed.tickets[0].protocol}` })
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: seed.contactName })
  await expect(dialog).toBeVisible()
  const box = await dialog.boundingBox()
  expect(box?.width).toBe(390)
  expect(box?.height).toBe(800)
  await dialog.getByRole('button', { name: 'Fechar' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(trigger).toBeFocused()
})
