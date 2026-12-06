import { chromium } from 'playwright'

// Capturas do protótipo #653 adaptado à spec #681 (uma resolução, no máximo um lançamento).
// Desktop 1440x1000 e celular 390x844, como as telas do helpdesk no design.md.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5653/chamados?prototype=653&captura=1'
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

// --- tela 1: o × da fila, com o chip da situação ---------------------------

await captura('653-30-fila-x-chip', { query: 'tela=fila' })
await captura('653-31-fila-x-chip-celular', { query: 'tela=fila', viewport: celular })
await captura('653-32-fila-x-chip-escuro', { query: 'tela=fila', tema: 'escuro' })
await captura('653-33-fila-x-enviando', { query: 'tela=fila&estado=enviando' })
await captura('653-34-fila-x-sem-destino', { query: 'tela=fila&estado=sem-destino' })
await captura('653-35-fila-x-cancelar', { query: 'tela=fila&estado=cancelar' })

// --- tela 2: escolher o destino -------------------------------------------

await captura('653-36-assumir-destino', { query: 'tela=destino' })
await captura('653-37-assumir-destino-celular', {
  query: 'tela=destino',
  viewport: celular,
})
{
  const { ctx, page } = await abrir({ query: 'tela=destino' })
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.waitForTimeout(200)
  await foto(page, '653-38-pergunta-editar-resolucao')
  await ctx.close()
}

// --- edição da resolução, uma por situação --------------------------------

for (const [sufixo, situacao] of [
  ['39', 'a_lancar'],
  ['40', 'lancado'],
  ['41', 'erro'],
  ['42', 'sem_lancamento'],
]) {
  await captura(`653-${sufixo}-resolucao-${situacao}`, {
    query: `tela=resolucao&lanc=${situacao}`,
  })
}

for (const [sufixo, situacao] of [
  ['43', 'a_lancar'],
  ['44', 'lancado'],
  ['45', 'erro'],
]) {
  await captura(`653-${sufixo}-resolucao-${situacao}-celular`, {
    query: `tela=resolucao&lanc=${situacao}`,
    viewport: celular,
  })
}

for (const [sufixo, situacao] of [
  ['46', 'a_lancar'],
  ['47', 'lancado'],
  ['48', 'erro'],
]) {
  await captura(`653-${sufixo}-resolucao-${situacao}-escuro`, {
    query: `tela=resolucao&lanc=${situacao}`,
    tema: 'escuro',
  })
}

// --- resultado -------------------------------------------------------------

await captura('653-49-resultado', { query: 'tela=resultado' })
{
  const { ctx, page } = await abrir({ query: 'tela=resultado', viewport: celular })
  await page.locator('[aria-label="Conversa"] .overflow-y-auto').evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
  await page.waitForTimeout(250)
  await foto(page, '653-50-resultado-celular')
  await ctx.close()
}

await browser.close()
