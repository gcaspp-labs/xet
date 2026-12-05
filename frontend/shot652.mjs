import { chromium } from 'playwright'

// Capturas do protótipo #652 (vários lançamentos no 4R).
// Desktop 1440x1000 e celular 390x844, como as telas do helpdesk no design.md.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5652/atendimentos?prototype=652&captura=1'
const browser = await chromium.launch()

const desktop = { width: 1440, height: 1000 }
const celular = { width: 390, height: 844 }

async function abrir({ query, viewport = desktop, tema = 'claro' }) {
  const ctx = await browser.newContext({
    viewport,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    colorScheme: tema === 'escuro' ? 'dark' : 'light',
  })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log('CONSOLE:', m.text())
  })
  const alvo = query.includes('tema=') ? query : `${query}&tema=${tema}`
  await page.goto(`${base}&${alvo}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(250)
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  })
  return { ctx, page }
}

async function foto(page, nome) {
  // Sem o foco do primeiro campo no print: o clique no título tira o foco do formulário.
  const titulo = page.locator('[data-slot="dialog-title"]')
  if ((await titulo.count()) > 0) {
    await titulo
      .first()
      .click({ position: { x: 4, y: 4 } })
      .catch(() => {})
    await page.waitForTimeout(100)
  }
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  })
  await page.screenshot({ path: `${out}/${nome}.png` })
  console.log('ok', nome)
}

async function captura(nome, opcoes) {
  const { ctx, page } = await abrir(opcoes)
  await foto(page, nome)
  await ctx.close()
}

const rolarDialogo = async (page, onde = 'baixo') => {
  await page.locator('[data-slot="dialog-body"]').evaluate((el, pos) => {
    el.scrollTop = pos === 'baixo' ? el.scrollHeight : 0
  }, onde)
  await page.waitForTimeout(250)
}

const rolarFicha = async (page, card = 'Lançamento 3') => {
  await page
    .locator(`section[aria-label="${card}"]`)
    .evaluate((el) => el.scrollIntoView({ block: 'center' }))
  await page.waitForTimeout(250)
}

// --- encerramento ----------------------------------------------------------

await captura('652-01-encerrar-1', { query: 'tela=encerrar&lancamentos=1' })
await captura('652-02-encerrar-3', { query: 'tela=encerrar&lancamentos=3' })
await captura('652-03-encerrar-3-fim', {
  query: 'tela=encerrar&lancamentos=3',
  viewport: desktop,
  // A rolagem é feita depois de abrir.
})

{
  const { ctx, page } = await abrir({ query: 'tela=encerrar&lancamentos=3' })
  await rolarDialogo(page, 'baixo')
  await foto(page, '652-03-encerrar-3-fim')
  // Adicionar um lançamento e remover.
  await page.getByRole('button', { name: 'Adicionar lançamento' }).click()
  const cards = page.locator('section[aria-label^="Lançamento "]')
  const antes = await cards.count()
  if (antes !== 4) throw new Error(`Esperava 4 lançamentos depois de adicionar; veio ${antes}`)
  await page
    .locator('section[aria-label="Lançamento 4"]')
    .getByRole('button', { name: 'Remover' })
    .click()
  const depois = await cards.count()
  if (depois !== 3) throw new Error(`Esperava 3 lançamentos depois de remover; veio ${depois}`)
  console.log('ok interação adicionar/remover (3 → 4 → 3)')
  await ctx.close()
}

await captura('652-04-encerrar-validacao', {
  query: 'tela=encerrar&lancamentos=3&validar=1',
})
{
  const { ctx, page } = await abrir({ query: 'tela=encerrar&lancamentos=3&validar=1' })
  await rolarDialogo(page, 'baixo')
  await page.waitForTimeout(200)
  await foto(page, '652-05-encerrar-validacao-fim')
  const erros = await page.locator('[data-slot="field-error"]').count()
  if (erros === 0) throw new Error('Esperava os erros dos campos incompletos')
  console.log('ok validação', erros, 'mensagens de campo')
  await ctx.close()
}

await captura('652-06-telefone-2', { query: 'tela=telefone&lancamentos=2' })
await captura('652-07-telefone-2-fim', { query: 'tela=telefone&lancamentos=2' })
{
  const { ctx, page } = await abrir({ query: 'tela=telefone&lancamentos=2' })
  await rolarDialogo(page, 'baixo')
  await foto(page, '652-07-telefone-2-fim')
  await ctx.close()
}

// --- ficha -----------------------------------------------------------------

await captura('652-08-ficha-misto', { query: 'tela=ficha&cenario=misto' })
{
  const { ctx, page } = await abrir({ query: 'tela=ficha&cenario=misto' })
  await rolarFicha(page)
  await foto(page, '652-09-ficha-misto-fim')
  // Retry sem pausa: o erro vira A lançar.
  await page.getByRole('button', { name: /Tentar de novo/ }).click()
  await page.waitForTimeout(200)
  const erro = await page
    .getByText('Módulo não configurado: Tributos sem Sistema no legado.')
    .count()
  if (erro !== 0) throw new Error('Esperava o erro sair da ficha depois do Tentar de novo')
  console.log('ok interação Tentar de novo sem pausa')
  await foto(page, '652-10-ficha-depois-de-tentar')
  await ctx.close()
}

{
  const { ctx, page } = await abrir({ query: 'tela=ficha&cenario=misto&pausa=1' })
  await rolarFicha(page)
  await page.getByRole('button', { name: /Tentar de novo/ }).click()
  await page.waitForTimeout(200)
  const aviso = page.getByText(/O lançamento está pausado por falhas seguidas/)
  if ((await aviso.count()) === 0) throw new Error('Esperava o aviso da pausa')
  await page.screenshot({ path: `${out}/652-11-ficha-pausado.png` })
  console.log('ok', '652-11-ficha-pausado')
  await ctx.close()
}

await captura('652-12-ficha-enviando', { query: 'tela=ficha&cenario=enviando' })
await captura('652-13-ficha-atendente', {
  query: 'tela=ficha&cenario=misto&perfil=atendente',
})
{
  const { ctx, page } = await abrir({ query: 'tela=ficha&cenario=misto&perfil=atendente' })
  const situacao = await page.getByText('Lançamentos no 4R').count()
  if (situacao !== 0) throw new Error('Atendente não deveria ver a situação dos lançamentos')
  console.log('ok atendente sem situação')
  await ctx.close()
}

// --- correção --------------------------------------------------------------

await captura('652-14-corrigir-3', { query: 'tela=corrigir&cenario=misto' })
{
  const { ctx, page } = await abrir({ query: 'tela=corrigir&cenario=misto' })
  await rolarDialogo(page, 'baixo')
  await foto(page, '652-15-corrigir-3-fim')
  const adicionar = await page.getByRole('button', { name: 'Adicionar lançamento' }).count()
  if (adicionar !== 0) throw new Error('Correção não deveria permitir adicionar lançamento')
  console.log('ok correção sem adicionar/remover')
  await ctx.close()
}

// --- mesclar ---------------------------------------------------------------

await captura('652-16-mesclar', { query: 'tela=ficha&cenario=misto&mesclar=1' })

// --- lista -----------------------------------------------------------------

await captura('652-28-lista', { query: 'tela=lista' })
await captura('652-29-lista-busca', { query: 'tela=lista&busca=IPTU' })

// --- lote ------------------------------------------------------------------

await captura('652-17-lote-contagem', { query: 'tela=lote' })
await captura('652-18-lote-pagina', { query: 'tela=lote&dialogo=0' })
{
  const { ctx, page } = await abrir({ query: 'tela=lote&dialogo=0' })
  await page.evaluate(() => {
    const area = document.querySelector('main > div:last-child')
    if (area instanceof HTMLElement) area.scrollTop = area.scrollHeight
  })
  await page.waitForTimeout(250)
  await foto(page, '652-19-lote-erros')
  const linhas = await page.locator('tbody tr').count()
  if (linhas !== 2) throw new Error(`Esperava 2 linhas de erro; veio ${linhas}`)
  console.log('ok lote com 2 erros de lançamentos do mesmo chamado')
  await ctx.close()
}

// --- celular ---------------------------------------------------------------

await captura('652-20-encerrar-1-celular', {
  query: 'tela=encerrar&lancamentos=1',
  viewport: celular,
})
await captura('652-21-encerrar-3-celular', {
  query: 'tela=encerrar&lancamentos=3',
  viewport: celular,
})
{
  const { ctx, page } = await abrir({ query: 'tela=encerrar&lancamentos=3', viewport: celular })
  await rolarDialogo(page, 'baixo')
  await foto(page, '652-22-encerrar-3-celular-fim')
  await ctx.close()
}
await captura('652-23-telefone-celular', {
  query: 'tela=telefone&lancamentos=2',
  viewport: celular,
})
await captura('652-24-ficha-celular', {
  query: 'tela=ficha&cenario=misto',
  viewport: celular,
})
{
  const { ctx, page } = await abrir({ query: 'tela=ficha&cenario=misto', viewport: celular })
  await rolarFicha(page, 'Lançamento 2')
  await foto(page, '652-25-ficha-celular-fim')
  await ctx.close()
}

// --- tema escuro -----------------------------------------------------------

await captura('652-26-ficha-escuro', {
  query: 'tela=ficha&cenario=misto',
  tema: 'escuro',
})
await captura('652-27-encerrar-escuro', {
  query: 'tela=encerrar&lancamentos=3',
  tema: 'escuro',
})

await browser.close()
