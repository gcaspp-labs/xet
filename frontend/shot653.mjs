import { chromium } from 'playwright'

// Capturas do protótipo #653 (mesclar chamado novo em atendimento encerrado).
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

// --- tela 1: o × da fila ---------------------------------------------------

for (const [sufixo, variante] of [
  ['A', 'A'],
  ['B', 'B'],
  ['C', 'C'],
]) {
  await captura(`653-01-fila-x-${sufixo}`, { query: `tela=fila&variante=${variante}` })
}

{
  const { ctx, page } = await abrir({ query: 'tela=fila&variante=C' })
  await page.getByRole('button', { name: 'Ver detalhes' }).click()
  await page.waitForTimeout(200)
  await foto(page, '653-02-fila-x-C-detalhes')
  await ctx.close()
}

await captura('653-03-fila-x-sem-destino', {
  query: 'tela=fila&variante=A&estado=sem-destino',
})
await captura('653-04-fila-x-enviando', { query: 'tela=fila&variante=A&estado=enviando' })
await captura('653-05-fila-x-outro-encerrado', {
  query: 'tela=fila&variante=B&estado=outro-encerrado',
})
await captura('653-06-fila-x-cancelar', { query: 'tela=fila&variante=A&estado=cancelar' })

// Celular
for (const [sufixo, variante] of [
  ['A', 'A'],
  ['B', 'B'],
  ['C', 'C'],
]) {
  await captura(`653-20-fila-x-${sufixo}-celular`, {
    query: `tela=fila&variante=${variante}`,
    viewport: celular,
  })
}
await captura('653-21-fila-x-sem-destino-celular', {
  query: 'tela=fila&variante=A&estado=sem-destino',
  viewport: celular,
})

// --- tela 2: escolher o destino -------------------------------------------

await captura('653-07-assumir-destino', { query: 'tela=destino' })
{
  const { ctx, page } = await abrir({ query: 'tela=destino' })
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.waitForTimeout(200)
  await foto(page, '653-08-assumir-pergunta-resolucoes')
  await ctx.close()
}
await captura('653-22-assumir-destino-celular', {
  query: 'tela=destino',
  viewport: celular,
})

// --- edição das resoluções -------------------------------------------------

await captura('653-09-resolucoes-A', { query: 'tela=resolucoes&variante=A' })
await captura('653-10-resolucoes-B', { query: 'tela=resolucoes&variante=B' })
await captura('653-11-resolucoes-C', { query: 'tela=resolucoes&variante=C' })
await captura('653-12-resolucoes-C-confirmar', {
  query: 'tela=resolucoes&variante=C&etapa=confirmar',
})
await captura('653-23-resolucoes-A-celular', {
  query: 'tela=resolucoes&variante=A',
  viewport: celular,
})
await captura('653-24-resolucoes-B-celular', {
  query: 'tela=resolucoes&variante=B',
  viewport: celular,
})
await captura('653-25-resolucoes-C-celular', {
  query: 'tela=resolucoes&variante=C',
  viewport: celular,
})

// --- resultado -------------------------------------------------------------

await captura('653-13-resultado', { query: 'tela=resultado' })
{
  const { ctx, page } = await abrir({ query: 'tela=resultado', viewport: celular })
  await page.locator('[aria-label="Conversa"] .overflow-y-auto').evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
  await page.waitForTimeout(250)
  await foto(page, '653-26-resultado-celular')
  await ctx.close()
}

// Tema escuro da tela 1.
await captura('653-14-fila-x-A-escuro', {
  query: 'tela=fila&variante=A',
  tema: 'escuro',
})

await browser.close()
