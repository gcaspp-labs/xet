import { expect, request as apiRequest, type APIRequestContext, type Page } from '@playwright/test'
import {
  adminApi,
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

// PNG de 1×1 pixel: a miniatura ilustrativa da prévia, como o WhatsApp a entrega.
const png =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

// Setor conectado ao WhatsApp falso, pronto para receber mensagens.
async function connectedSector(baseURL: string) {
  const seed = await seedSector(baseURL)
  const api = await adminApi(baseURL)
  ok(await api.post(`/api/sectors/${seed.sector.id}/connection`))
  ok(await api.post(`/api/test/messaging/sectors/${seed.sector.id}/pair`))
  await api.dispose()
  return seed
}

// Uma mensagem do contato, com prévia opcional (url, título, descrição e miniatura).
async function receive(
  request: APIRequestContext,
  sectorId: number,
  phone: string,
  contactName: string,
  body: string,
  preview?: { url: string; title: string; description?: string; thumbnail?: string },
  quote?: { externalMessageId: string; snippet: string },
) {
  const externalMessageId = `E2E-${unique().id}`
  ok(
    await request.post(`/api/test/messaging/sectors/${sectorId}/receive`, {
      data: {
        externalMessageId,
        phone,
        contactName,
        body,
        ...(preview ? { preview } : {}),
        ...(quote
          ? {
              quote: {
                externalMessageId: quote.externalMessageId,
                snippet: { text: quote.snippet },
              },
            }
          : {}),
      },
    }),
  )
  return externalMessageId
}

// Gira o tema antes de abrir a página, como quem já escolheu nas preferências.
async function preferDarkTheme(page: Page) {
  await page.addInitScript(() => localStorage.setItem('theme', 'dark'))
}

// Entra, abre o chamado da fila e assume, como o atendente faz antes de ler a conversa.
async function signInAndAssume(page: Page, agent: string, contact: string, phone: string) {
  await signIn(page, agent, userPassword)
  await openQueued(page, contact, phone)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()
}

test('prévia com miniatura: cartão dentro do balão, miniatura em cima, texto inteiro embaixo', async ({
  page,
  context,
  request,
  baseURL,
}) => {
  const { sector, agent } = await connectedSector(baseURL!)
  const { phone } = unique()
  const contact = 'Lia Cliente'
  const title = 'Chuva forte deixa bairros de Campinas sem energia'
  const description = 'Cerca de 12 mil clientes ficaram sem luz depois do temporal da madrugada.'
  const url = 'https://www.exemplo.com/noticia/chuva'
  await receive(
    request,
    sector.id,
    phone,
    contact,
    'Olha a notícia: https://www.exemplo.com/noticia/chuva *urgente*',
    { url, title, description, thumbnail: png },
  )

  await signInAndAssume(page, agent, contact, phone)

  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  const bubble = conversation.getByRole('listitem', { name: 'Mensagem recebida' }).first()
  const card = bubble.getByRole('link', { name: title, exact: true })

  // O cartão inteiro é o link: endereço, aba nova e nome acessível com o título do site.
  await expect(card).toBeVisible()
  await expect(card).toHaveAttribute('href', url)
  await expect(card).toHaveAttribute('target', '_blank')
  await expect(card).toHaveAttribute('rel', 'noopener noreferrer')
  await expect(card).toHaveAccessibleName(title)
  // O leitor de tela lê o título, não a descrição e o domínio de novo.
  await expect(card).not.toHaveAccessibleName(/12 mil/)

  // Miniatura, título, descrição e domínio dentro do cartão.
  const image = card.locator('img')
  await expect(image).toBeVisible()
  await expect(image).toHaveAttribute('src', /^\/api\/media\/\d+$/)
  await expect(card).toContainText(title)
  await expect(card.getByText(description)).toBeVisible()
  await expect(card.getByText('exemplo.com', { exact: true })).toBeVisible()
  await expect(card.getByText('www.exemplo.com', { exact: true })).toHaveCount(0)

  // Versão A do protótipo: a miniatura ocupa a largura do cartão e fica acima do texto.
  const imageBox = (await image.boundingBox())!
  const titleBox = (await card.getByText(title).boundingBox())!
  expect(imageBox.width).toBeGreaterThan(imageBox.height)
  expect(imageBox.y + imageBox.height).toBeLessThanOrEqual(titleBox.y + 1)

  // O texto continua inteiro abaixo do cartão, com o link e a formatação (regras 45 e 47).
  const body = bubble.locator('p.whitespace-pre-wrap')
  await expect(body).toHaveText('Olha a notícia: https://www.exemplo.com/noticia/chuva urgente')
  await expect(body.locator('strong')).toHaveText('urgente')
  const textLink = body.getByRole('link', {
    name: 'https://www.exemplo.com/noticia/chuva',
    exact: true,
  })
  await expect(textLink).toHaveAttribute('href', 'https://www.exemplo.com/noticia/chuva')
  const bodyBox = (await body.boundingBox())!
  const cardBox = (await card.boundingBox())!
  expect(bodyBox.y).toBeGreaterThanOrEqual(cardBox.y + cardBox.height - 1)

  // Clicar no cartão abre o endereço em outra aba, sem sair do chamado nem abrir ação do balão.
  await context.route('https://www.exemplo.com/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', body: '<p>ok</p>' }),
  )
  const [popup] = await Promise.all([page.waitForEvent('popup'), card.click()])
  await expect(popup).toHaveURL(url)
  await popup.close()
  await context.unroute('https://www.exemplo.com/**')
  await expect(page).toHaveURL(/\/chamados\/\d+$/)
  await expect(page.getByRole('dialog')).toHaveCount(0)

  // Recarregar a página não perde o cartão: a prévia fica guardada com a mensagem.
  await page.reload()
  await expect(conversation.getByRole('link', { name: title, exact: true })).toBeVisible()

  // O tema escuro muda as cores do cartão, como o resto da tela.
  const lightBackground = await conversation
    .getByRole('link', { name: title, exact: true })
    .evaluate((element) => getComputedStyle(element).backgroundColor)
  await preferDarkTheme(page)
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  const darkCard = conversation.getByRole('link', { name: title, exact: true })
  await expect(darkCard).toBeVisible()
  await expect(darkCard.locator('img')).toBeVisible()
  const darkBackground = await darkCard.evaluate(
    (element) => getComputedStyle(element).backgroundColor,
  )
  expect(darkBackground).not.toBe(lightBackground)
})

test('sem miniatura, o cartão fica só com título, descrição e domínio, sem espaço vazio', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await connectedSector(baseURL!)
  const { phone } = unique()
  const contact = 'Rui Cliente'
  const title = 'Prefeitura publica o calendário do IPTU 2027'
  const description =
    'O documento traz as datas de vencimento e o passo a passo para emitir a guia.'
  await receive(
    request,
    sector.id,
    phone,
    contact,
    'O calendário está aqui: https://sumare.sp.gov.br/iptu',
    { url: 'https://sumare.sp.gov.br/iptu', title, description },
  )

  await signInAndAssume(page, agent, contact, phone)

  const bubble = page
    .getByRole('region', { name: 'Conversa', exact: true })
    .getByRole('listitem', { name: 'Mensagem recebida' })
    .first()
  const card = bubble.getByRole('link', { name: title, exact: true })
  await expect(card).toBeVisible()
  await expect(card).toContainText(title)
  await expect(card.getByText(description)).toBeVisible()
  await expect(card.getByText('sumare.sp.gov.br', { exact: true })).toBeVisible()
  await expect(card.locator('img')).toHaveCount(0)

  // Sem imagem, o título encosta no topo do cartão: o lugar da miniatura não fica reservado.
  const cardBox = (await card.boundingBox())!
  const titleBox = (await card.getByText(title).boundingBox())!
  expect(titleBox.y - cardBox.y).toBeLessThan(24)

  // O texto com o link continua inteiro abaixo do cartão.
  const body = bubble.locator('p.whitespace-pre-wrap')
  await expect(body).toHaveText('O calendário está aqui: https://sumare.sp.gov.br/iptu')
  await expect(
    body.getByRole('link', { name: 'https://sumare.sp.gov.br/iptu', exact: true }),
  ).toBeVisible()
})

test('link sem prévia fica só com o texto; citação, lista e enviada nunca têm cartão', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await connectedSector(baseURL!)
  const { phone } = unique()
  const contact = 'Bia Cliente'
  const previewTitle = 'Prefeitura abre inscrições para o programa de estágio'
  const previewBody = 'Saiu a notícia: https://exemplo.com/noticia'
  await receive(
    request,
    sector.id,
    phone,
    contact,
    'Só o texto: https://exemplo.com/sem-previa e *negrito*',
  )
  // Uma mensagem com prévia, para provar que citação e lista continuam só com o texto mesmo
  // quando a mensagem original tem cartão na conversa.
  const previewed = await receive(request, sector.id, phone, contact, previewBody, {
    url: 'https://exemplo.com/noticia',
    title: previewTitle,
    description: 'A inscrição segue até sexta-feira.',
    thumbnail: png,
  })

  await signInAndAssume(page, agent, contact, phone)

  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  const received = conversation.getByRole('listitem', { name: 'Mensagem recebida' })
  await expect(received).toHaveCount(2)

  // Link recebido sem prévia: nenhum cartão, só o texto com link e formatação de hoje.
  const plain = received.nth(0)
  await expect(plain.locator('img')).toHaveCount(0)
  await expect(plain.getByRole('link')).toHaveCount(1)
  const body = plain.locator('p.whitespace-pre-wrap')
  await expect(body).toHaveText('Só o texto: https://exemplo.com/sem-previa e negrito')
  await expect(body.locator('strong')).toHaveText('negrito')
  await expect(
    body.getByRole('link', { name: 'https://exemplo.com/sem-previa', exact: true }),
  ).toHaveAttribute('href', 'https://exemplo.com/sem-previa')

  // A mensagem com prévia tem cartão na conversa: é ela que a lista e a citação devem ignorar.
  const previewedMessage = received.nth(1)
  await expect(
    previewedMessage.getByRole('link', { name: previewTitle, exact: true }),
  ).toBeVisible()

  // A prévia da lista de chamados mostra só o texto da última mensagem, sem cartão, mesmo
  // quando essa última mensagem tem prévia.
  const row = page
    .getByRole('region', { name: /^Meus chamados/ })
    .getByRole('link', { name: new RegExp(contact) })
  await expect(row).toContainText(previewBody)
  await expect(row.getByText(previewTitle)).toHaveCount(0)
  await expect(row.locator('img')).toHaveCount(0)

  // Uma resposta citando a mensagem que tem prévia: a citação mostra só o trecho, sem cartão.
  await receive(request, sector.id, phone, contact, 'Vi o que você mandou', undefined, {
    externalMessageId: previewed,
    snippet: previewBody,
  })
  await page.reload()
  await expect(received).toHaveCount(3)
  const quoted = received.nth(2)
  const quote = quoted.getByRole('button', { name: /^Citação de/ })
  await expect(quote).toBeVisible()
  await expect(quote).toContainText(previewBody)
  await expect(quote.locator('img')).toHaveCount(0)
  await expect(quote.getByRole('link')).toHaveCount(0)

  // Mensagem enviada pelo responsável com link: continua sem cartão.
  const sending = page.waitForRequest(
    (req) => req.url().endsWith('/messages') && req.method() === 'POST',
  )
  await page
    .getByRole('textbox', { name: 'Mensagem' })
    .fill('O edital está em https://exemplo.com/edital.pdf')
  await page.getByRole('textbox', { name: 'Mensagem' }).press('Enter')
  await sending
  const sent = conversation
    .getByRole('listitem', { name: 'Mensagem enviada' })
    .filter({ hasText: 'O edital está' })
  await expect(sent).toContainText('Enviada')
  await expect(sent.locator('img')).toHaveCount(0)
  await expect(sent.getByRole('link')).toHaveCount(1)
  await expect(
    sent.getByRole('link', { name: 'https://exemplo.com/edital.pdf', exact: true }),
  ).toHaveAttribute('href', 'https://exemplo.com/edital.pdf')
})

test('o cartão aparece no chamado encerrado em Atendimentos, só para leitura', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const { id, phone } = unique()
  const contact = `Rita ${id}`
  const [organization] = await seedDirectory(
    baseURL!,
    [{ name: `Prefeitura ${id}` }],
    [{ name: contact, phone, organization: 0, sector: sector.id }],
  )
  const api = await adminApi(baseURL!)
  ok(await api.post(`/api/sectors/${sector.id}/connection`))
  ok(await api.post(`/api/test/messaging/sectors/${sector.id}/pair`))
  const module = await json<{ id: number }>(
    await api.post(`/api/sectors/${sector.id}/modules`, { data: { name: 'Protocolo' } }),
  )
  const title = 'Portal publica o resultado do chamamento'
  await receive(request, sector.id, phone, contact, 'Segue o link: https://exemplo.com/resultado', {
    url: 'https://exemplo.com/resultado',
    title,
    description: 'A lista definitiva saiu no Diário Oficial.',
    thumbnail: png,
  })
  await api.dispose()

  const agentApi = await apiRequest.newContext({ baseURL })
  ok(
    await agentApi.post('/api/auth/login', {
      data: { email: agent, password: userPassword },
    }),
  )
  const [ticket] = await json<{ id: number }[]>(
    await agentApi.get(`/api/sectors/${sector.id}/tickets`),
  )
  ok(await agentApi.post(`/api/tickets/${ticket.id}/assign`))
  ok(
    await agentApi.post(`/api/tickets/${ticket.id}/close`, {
      data: {
        subject: 'Protocolo',
        resolution: 'Link enviado ao contato.',
        moduleIds: [module.id],
        organizationId: organization.id,
      },
    }),
  )
  await agentApi.dispose()

  await signIn(page, agent, userPassword)
  await page.goto(`/atendimentos/${ticket.id}`)
  await expect(page.getByRole('heading', { name: contact })).toBeVisible()
  await expect(page.getByText('Só leitura.')).toBeVisible()

  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  const card = conversation.getByRole('link', { name: title, exact: true })
  await expect(card).toBeVisible()
  await expect(card.locator('img')).toBeVisible()
  await expect(card.getByText('exemplo.com', { exact: true })).toBeVisible()
  // Só leitura: sem campo de mensagem para responder.
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toHaveCount(0)

  // Reabrir o chamado encerrado continua mostrando o cartão.
  await page.reload()
  await expect(conversation.getByRole('link', { name: title, exact: true })).toBeVisible()
  await expect(
    conversation.getByRole('link', { name: title, exact: true }).locator('img'),
  ).toBeVisible()
})
