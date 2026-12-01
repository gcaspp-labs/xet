import { expect, request, test } from '@playwright/test'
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

type Ticket = { id: number; protocol: string; status: string; contact: { name: string } }

// Um contato com sete chamados no mesmo setor: quatro encerrados, cada um com o termo
// buscado num lugar diferente, um encerrado com áudio transcrito, um pendente e outro na
// fila, o chamado "Este chamado" da aba.
// Um segundo contato fica com um chamado na fila para conferir a troca de chamado.
async function seedContactHistory(baseURL: string) {
  const { sector, agent } = await seedSector(baseURL)
  const { id, phone } = unique()
  const contactName = `Rita ${id}`
  const [organization] = await seedDirectory(
    baseURL,
    [{ name: `Prefeitura ${id}` }],
    [{ name: contactName, phone, organization: 0, sector: sector.id }],
  )

  const api = await request.newContext({ baseURL })
  ok(await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } }))
  ok(await api.post(`/api/sectors/${sector.id}/connection`))
  ok(await api.post(`/api/test/messaging/sectors/${sector.id}/pair`))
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

  // Cada encerrado deixa o termo num lugar só, para conferir o achado que a tela mostra.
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

  // Um encerrado cujo termo só existe na transcrição de um áudio recebido: o backend
  // transcreve pelo serviço falso e a aba precisa mostrar o achado como transcrição.
  ok(
    await api.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
      data: {
        externalMessageId: `E2E-${id}-audio`,
        phone,
        contactName,
        type: 'audio',
        media: { data: 'T2dnUw==', mimeType: 'audio/ogg; codecs=opus', durationSeconds: 7 },
      },
    }),
  )
  const [withAudio] = await queued()
  ok(await agentApi.post(`/api/tickets/${withAudio.id}/assign`))
  const messages = await json<{ id: number; type: string }[]>(
    await agentApi.get(`/api/tickets/${withAudio.id}/messages`),
  )
  const audio = messages.find((message) => message.type === 'audio')!
  ok(await agentApi.post(`/api/messages/${audio.id}/transcribe`))
  // A fila do backend transcreve em seguida: espera o estado done antes de encerrar.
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

  // Um segundo chamado aberto do mesmo contato: o pendente, que a aba abre em Chamados e o
  // "Voltar ao histórico" devolve ao chamado de onde saiu.
  await receive('Preciso de ajuda com o alvará')
  const [pending] = await queued()
  ok(await agentApi.post(`/api/tickets/${pending.id}/assign`))
  ok(
    await agentApi.post(`/api/tickets/${pending.id}/pending`, {
      data: { reason: 'Aguardando o alvará da prefeitura' },
    }),
  )

  // O chamado aberto, o "Este chamado": fica na fila para o teste assumir pela tela.
  await receive('O boleto veio com valor errado')
  const [current] = await queued()
  await agentApi.dispose()

  // Outro contato, com um chamado na fila, para trocar de chamado e limpar a busca.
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
    contactName,
    currentId: current.id,
    currentProtocol: current.protocol,
    closed,
    tickets,
    audioTicket: { id: withAudio.id, protocol: withAudio.protocol },
    pendingId: pending.id,
    pendingProtocol: pending.protocol,
    otherName,
    otherId: otherTicket.id,
    otherProtocol: otherTicket.protocol,
  }
}

const panelOf = (page: import('@playwright/test').Page) =>
  page.getByRole('region', { name: 'Fila, pendentes, assuntos e histórico' })

test('aba Histórico do contato: lista, busca com trecho, vazio, limpar e trocar de chamado', async ({
  page,
  baseURL,
}) => {
  const seed = await seedContactHistory(baseURL!)
  const { tickets, contactName } = seed
  await signIn(page, seed.agent, userPassword)

  // Sem chamado aberto não há contato, e a aba não aparece.
  await expect(page.getByRole('tab', { name: 'Histórico' })).toHaveCount(0)
  await page.getByRole('button', { name: `Assumir chamado de ${contactName}` }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.currentId}$`))
  const panel = panelOf(page)
  await panel.getByRole('tab', { name: 'Histórico' }).click()
  const list = panel.getByRole('list', { name: 'Chamados do contato' })
  await expect(list.getByRole('listitem')).toHaveCount(7)

  // O chamado aberto vem marcado, com o rótulo acima do protocolo.
  const current = list.getByRole('listitem').filter({ hasText: seed.currentProtocol })
  await expect(current).toContainText('Este chamado')

  const search = panel.getByRole('searchbox', { name: 'Buscar no histórico do contato' })
  await search.fill('boleto')
  await expect(list.getByRole('listitem')).toHaveCount(2)
  // O termo está na mensagem e no assunto do primeiro encerrado: vale a mensagem.
  const first = list.getByRole('listitem').filter({ hasText: tickets[0].protocol })
  await expect(first).toContainText('Mensagem: “Preciso da segunda via do boleto do IPTU”')
  await expect(first).not.toContainText('Assunto:')
  await expect(panel).toContainText('2 chamados com')
  await expect(list.getByRole('listitem').filter({ hasText: tickets[1].protocol })).toHaveCount(0)

  // O assunto, sem o termo na mensagem.
  await search.fill('cadastro')
  await expect(list.getByRole('listitem')).toHaveCount(1)
  await expect(list).toContainText('Assunto: Cadastro desatualizado no portal')

  // A resolução, sem o termo no assunto, e sem diferenciar maiúscula nem acento.
  await search.fill('certidao')
  await expect(list.getByRole('listitem')).toHaveCount(1)
  await expect(list).toContainText('Resolução: Certidão enviada por e-mail.')

  // A transcrição de um áudio recebido também é buscada.
  await search.fill('teste do audio')
  await expect(list.getByRole('listitem')).toHaveCount(1)
  await expect(list).toContainText('Transcrição: Transcrição de teste do áudio.')
  await expect(panel).toContainText('1 chamado com')

  // Com um caractere a lista continua completa.
  await search.fill('b')
  await expect(list.getByRole('listitem')).toHaveCount(7)

  // Sem resultado, a mensagem mostra o termo e limpar volta à lista completa.
  await search.fill('inexistente')
  await expect(panel).toContainText('Nenhum chamado com “inexistente”')
  await expect(list).toHaveCount(0)
  // O campo também tem o X "Limpar busca"; o botão do estado vazio é o último.
  await panel.getByRole('button', { name: 'Limpar busca' }).last().click()
  await expect(search).toHaveValue('')
  await expect(list.getByRole('listitem')).toHaveCount(7)

  // O encerrado abre a ficha com o Voltar para a conversa de onde saiu.
  await search.fill('cadastro')
  await expect(list.getByRole('listitem')).toHaveCount(1)
  await list
    .getByRole('listitem')
    .filter({ hasText: tickets[2].protocol })
    .getByRole('link', { name: tickets[2].protocol })
    .click()
  await expect(page).toHaveURL(new RegExp(`/atendimentos/${tickets[2].id}$`))
  await page.getByRole('link', { name: 'Voltar ao histórico' }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.currentId}$`))

  // Trocar de chamado atualiza o contato e limpa a busca.
  await panel.getByRole('tab', { name: 'Histórico' }).click()
  await search.fill('boleto')
  await expect(list.getByRole('listitem')).toHaveCount(2)
  await panel.getByRole('tab', { name: 'Fila' }).click()
  await page.getByRole('button', { name: `Assumir chamado de ${seed.otherName}` }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.otherId}$`))
  await panel.getByRole('tab', { name: 'Histórico' }).click()
  await expect(
    panel.getByRole('searchbox', { name: 'Buscar no histórico do contato' }),
  ).toHaveValue('')
  await expect(list.getByRole('listitem')).toHaveCount(1)
  await expect(panel).toContainText('Primeiro chamado deste contato')
  await expect(list).toContainText(seed.otherProtocol)
})

test('aba Histórico: o chamado aberto pelo histórico abre em Chamados e o Voltar devolve ao de onde saiu', async ({
  page,
  baseURL,
}) => {
  const seed = await seedContactHistory(baseURL!)
  await signIn(page, seed.agent, userPassword)
  // O "Este chamado" assumido pela fila é o de onde a navegação começa.
  await page.getByRole('button', { name: `Assumir chamado de ${seed.contactName}` }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.currentId}$`))
  const panel = panelOf(page)
  await panel.getByRole('tab', { name: 'Histórico' }).click()
  const list = panel.getByRole('list', { name: 'Chamados do contato' })

  // O segundo chamado aberto do contato, o pendente, aparece na lista como tal.
  const pending = list.getByRole('listitem').filter({ hasText: seed.pendingProtocol })
  await expect(pending).toContainText('Pendente')

  // Clicar num chamado que ainda está aberto abre a tela Chamados dele, não Atendimentos.
  await pending.getByRole('link', { name: seed.pendingProtocol }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.pendingId}$`))

  // O Voltar ao histórico devolve ao chamado de onde o histórico foi aberto.
  await page.getByRole('link', { name: 'Voltar ao histórico' }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.currentId}$`))
  await expect(page.getByRole('region', { name: 'Conversa', exact: true })).toBeVisible()
  await expect(panel.getByRole('tab', { name: 'Histórico' })).toBeVisible()
})

test('aba Histórico no celular e as quatro abas cabem no painel', async ({ page, baseURL }) => {
  const seed = await seedContactHistory(baseURL!)
  await signIn(page, seed.agent, userPassword)
  await page.setViewportSize({ width: 390, height: 800 })
  // No celular, a Fila abre pelo bloco de abas e o chamado é assumido ali.
  const blocks = page.getByRole('tablist', { name: 'Mostrar' })
  await blocks.getByRole('tab', { name: /^Fila/ }).click()
  await page.getByRole('button', { name: `Assumir chamado de ${seed.contactName}` }).click()
  await expect(page).toHaveURL(new RegExp(`/chamados/${seed.currentId}$`))
  // O painel volta pela aba Fila do bloco, com a fileira das quatro abas.
  await blocks.getByRole('tab', { name: /^Fila/ }).click()
  const panel = panelOf(page)
  const tabs = panel.getByRole('tablist')
  await expect(tabs.getByRole('tab')).toHaveCount(4)
  for (const name of ['Fila', 'Pendentes', 'Assuntos', 'Histórico']) {
    const tab = tabs.getByRole('tab', { name: new RegExp(`^${name}`) })
    await expect(tab).toBeVisible()
    expect(await tab.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  }
  expect(await tabs.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
  await tabs.getByRole('tab', { name: 'Histórico' }).click()
  await expect(panel.getByRole('list', { name: 'Chamados do contato' })).toContainText(
    seed.currentProtocol,
  )
  await expect(panel).toContainText('Este chamado')
})
