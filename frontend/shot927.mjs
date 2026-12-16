import { chromium } from 'playwright'

// Capturas e conferências do protótipo #927 (card do Histórico e janela Visualizar).
// Só computador, 1440x1000. Dados fictícios.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5473/?prototype=927'
const browser = await chromium.launch()

async function abrir({ query = '', width = 1440, height = 1000, tema = 'claro' }) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    colorScheme: tema === 'escuro' ? 'dark' : 'light',
  })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log('CONSOLE:', m.text())
  })
  await page.goto(`${base}&captura=1&${query}${tema === 'escuro' ? '&tema=escuro' : ''}`, {
    waitUntil: 'networkidle',
  })
  await page.waitForTimeout(400)
  return { ctx, page }
}

async function captura(nome, opcoes = {}, preparar) {
  const { ctx, page } = await abrir(opcoes)
  if (preparar) await preparar(page)
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${out}/${nome}.png` })
  console.log('ok', nome)
  await ctx.close()
}

await captura('927-01-chamados-historico', { query: 'cena=chamados' })
await captura('927-02-chamados-busca', { query: 'cena=busca' })
await captura('927-03-chamados-sem-resultado', { query: 'cena=chamados' }, async (page) => {
  await page.getByLabel('Buscar no histórico do contato').fill('contrato')
  await page.waitForTimeout(450)
})
await captura('927-04-chamados-sem-historico', { query: 'cena=vazio' })
await captura('927-05-janela-encerrado', { query: 'cena=chamados' }, async (page) => {
  await page.getByRole('button', { name: 'Visualizar chamado 2026-000512' }).click()
  await page.waitForTimeout(350)
})
await captura('927-06-janela-avulso', { query: 'cena=avulso' })
await captura('927-07-janela-andamento', { query: 'cena=andamento' })
await captura('927-08-ficha-historico', { query: 'cena=ficha' })
await captura('927-09-ficha-historico-completo', { query: 'cena=ficha-historico' })
await captura('927-10-tooltip-visualizar', { query: 'cena=chamados' }, async (page) => {
  await page.getByRole('button', { name: 'Visualizar chamado 2026-000512' }).hover()
  await page.waitForTimeout(500)
})
await captura('927-11-janela-encerrado-escuro', { query: 'cena=janela', tema: 'escuro' })
await captura('927-12-ficha-do-orgao', { query: 'cena=ficha' }, async (page) => {
  await page.getByRole('heading', { name: 'Do órgão' }).scrollIntoViewIfNeeded()
  await page.waitForTimeout(200)
})

// --- conferências de comportamento -----------------------------------------
console.log('--- conferências ---')
{
  const { ctx, page } = await abrir({ query: 'cena=chamados' })
  const urlAntes = page.url()
  const botao = page.getByRole('button', { name: 'Visualizar chamado 2026-000512' })
  // rola a lista do histórico e guarda a posição
  const lista = page.locator('ul[aria-label="Chamados do contato"]').locator('..')
  await lista.evaluate((el) => {
    el.scrollTop = 240
  })
  const quinto = page.getByRole('button', { name: 'Visualizar chamado 2026-000452' })
  await quinto.scrollIntoViewIfNeeded()
  const rolagemAntes = await lista.evaluate((el) => el.scrollTop)
  await quinto.click()
  await page.waitForTimeout(250)
  const dialogo = page.getByRole('dialog')
  console.log('abre janela:', await dialogo.isVisible())
  console.log('rota não muda:', page.url() === urlAntes)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(250)
  console.log('Esc fecha:', !(await dialogo.isVisible()))
  const foco = await page.evaluate(
    () => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName,
  )
  console.log('foco volta ao Visualizar:', foco === 'Visualizar chamado 2026-000452', `(${foco})`)
  const rolagemDepois = await lista.evaluate((el) => el.scrollTop)
  console.log('rolagem preservada:', rolagemDepois === rolagemAntes, rolagemAntes, rolagemDepois)
  await lista.evaluate((el) => {
    el.scrollTop = 0
  })

  // clique fora fecha
  await botao.click()
  await page.waitForTimeout(250)
  await page.mouse.click(20, 20)
  await page.waitForTimeout(250)
  console.log('clique fora fecha:', !(await dialogo.isVisible()))

  // busca
  const busca = page.getByLabel('Buscar no histórico do contato')
  await busca.fill('cadastro')
  await page.waitForTimeout(450)
  console.log(
    'busca conta 3:',
    await page.getByText('3 chamados com').isVisible(),
    'cards:',
    await page.locator('ul[aria-label="Chamados do contato"] > li').count(),
  )
  await busca.fill('contrato')
  await page.waitForTimeout(450)
  console.log(
    'busca sem resultado:',
    await page.getByText('Nenhum chamado com “contrato”').isVisible(),
  )
  await page.getByRole('button', { name: 'Limpar busca' }).last().click()
  await page.waitForTimeout(450)
  console.log(
    'limpar busca volta:',
    (await page.locator('ul[aria-label="Chamados do contato"] > li').count()) === 5,
  )
  await ctx.close()
}

// janela de encerrado: conteúdo, sem ações de escrita
{
  const { ctx, page } = await abrir({ query: 'cena=janela' })
  const dialogo = page.getByRole('dialog')
  console.log(
    'encerrado: conversa',
    await dialogo.getByRole('region', { name: 'Conversa' }).isVisible(),
  )
  console.log(
    'encerrado: detalhes',
    await dialogo.getByRole('heading', { name: 'Detalhes do encerramento' }).isVisible(),
  )
  console.log(
    'encerrado: lançamento',
    await dialogo.getByRole('status', { name: 'Lançamento no 4R' }).isVisible(),
  )
  console.log(
    'encerrado: correções',
    await dialogo.getByRole('heading', { name: 'Histórico de alterações' }).isVisible(),
  )
  console.log(
    'encerrado: rodapé',
    await dialogo.getByRole('status', { name: 'Só leitura' }).isVisible(),
  )
  const botoes = await dialogo.getByRole('button').allInnerTexts()
  console.log('encerrado: botões', JSON.stringify(botoes))
  await ctx.close()
}

// janela de andamento: sem dados de encerramento
{
  const { ctx, page } = await abrir({ query: 'cena=andamento' })
  const dialogo = page.getByRole('dialog')
  console.log(
    'andamento: badge',
    await dialogo.getByText('Em atendimento', { exact: true }).isVisible(),
  )
  console.log(
    'andamento: sem detalhes',
    (await dialogo.getByRole('heading', { name: 'Detalhes do encerramento' }).count()) === 0,
  )
  console.log(
    'andamento: rodapé',
    await dialogo.getByText('Em atendimento com Juliana Prado.').isVisible(),
  )
  await ctx.close()
}

// avulso: sem conversa, com detalhes
{
  const { ctx, page } = await abrir({ query: 'cena=avulso' })
  const dialogo = page.getByRole('dialog')
  console.log(
    'avulso: sem conversa',
    await dialogo.getByText('Atendimento avulso, sem conversa').isVisible(),
  )
  console.log(
    'avulso: detalhes',
    await dialogo.getByRole('heading', { name: 'Detalhes do encerramento' }).isVisible(),
  )
  await ctx.close()
}

// ficha: Do contato e Do órgão com card novo; Ver os N abre a janela Histórico completa
{
  const { ctx, page } = await abrir({ query: 'cena=ficha' })
  console.log(
    'ficha: Do contato',
    await page.getByRole('heading', { name: 'Do contato' }).isVisible(),
  )
  console.log('ficha: Do órgão', await page.getByRole('heading', { name: 'Do órgão' }).isVisible())
  await page.getByRole('button', { name: 'Ver os 12 chamados' }).click()
  await page.waitForTimeout(300)
  const dialogo = page.getByRole('dialog')
  console.log(
    'ficha: janela Histórico',
    await dialogo.getByRole('heading', { name: 'Histórico' }).isVisible(),
  )
  console.log(
    'ficha: Este chamado mantido na tabela',
    await dialogo.getByText('Este chamado').isVisible(),
  )
  await ctx.close()
}

// celular: a janela ocupa a tela inteira
{
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  })
  const page = await ctx.newPage()
  await page.goto(`${base}&cena=janela`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  const box = await page.getByRole('dialog').boundingBox()
  console.log(
    'celular: janela em tela cheia:',
    !!box && box.x === 0 && box.y === 0 && box.width === 390 && Math.round(box.height) === 844,
    JSON.stringify(box),
  )
  await page.screenshot({ path: `/tmp/opencode/927-celular-janela.png` })
  await ctx.close()
}

await browser.close()
