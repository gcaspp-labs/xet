import { chromium } from 'playwright'

// Capturas do protótipo #862 (situação de entrega e hora no balão do chat de Chamados).
// Dados fictícios, só computador.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5473/?prototype=862&captura=1'
const browser = await chromium.launch()

async function abrir({
  cena,
  tema = 'claro',
  contraste = '',
  viewport = { width: 1440, height: 1000 },
}) {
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
  const extra = contraste ? `&contraste=${contraste}` : ''
  await page.goto(`${base}&cena=${cena}&tema=${tema}${extra}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(350)
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  })
  return { ctx, page }
}

async function foto(page, nome) {
  await page.screenshot({ path: `${out}/${nome}.png` })
  console.log('ok', nome)
}

async function captura(nome, opcoes, preparar) {
  const { ctx, page } = await abrir(opcoes)
  if (preparar) await preparar(page)
  await page.waitForTimeout(250)
  await foto(page, nome)
  await ctx.close()
}

await captura('862-01-conversa', { cena: 'conversa' })

await captura('862-02-tooltip-entregue', { cena: 'conversa' }, async (page) => {
  await page.locator('[data-slot="message-status"][data-status="delivered"]').hover()
  await page.waitForTimeout(250)
})

await captura('862-03-tooltip-lida', { cena: 'conversa' }, async (page) => {
  await page.locator('[data-slot="message-status"][data-status="read"]').hover()
  await page.waitForTimeout(250)
})

await captura('862-04-falha', { cena: 'falha' })

await captura('862-05-falha-tooltip-falhou', { cena: 'falha' }, async (page) => {
  await page.locator('[data-slot="message-status"][data-status="failed"]').first().hover()
  await page.waitForTimeout(250)
})

await captura('862-06-falha-tooltip-reenviar', { cena: 'falha' }, async (page) => {
  await page
    .getByRole('button', { name: /^Reenviar/ })
    .first()
    .hover()
  await page.waitForTimeout(250)
})

await captura('862-07-foco-teclado', { cena: 'conversa' }, async (page) => {
  for (let i = 0; i < 4; i += 1) {
    await page.keyboard.press('Tab')
  }
  await page.waitForTimeout(250)
})

await captura('862-08-mesmo-balao', { cena: 'mesmo-balao' })

await captura('862-09-tipos', { cena: 'tipos', viewport: { width: 1440, height: 1540 } })

await captura('862-10-recebidas', { cena: 'recebidas' })

await captura('862-11-escuro', { cena: 'conversa', tema: 'escuro' })

await captura('862-12-alto-contraste', { cena: 'conversa', contraste: 'alto' })

await browser.close()
