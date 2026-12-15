import { chromium } from 'playwright'

// Capturas do protótipo #886 (coluna Status no legado na lista de Atendimentos), versão A aprovada.
// Dados fictícios, só computador. No celular, o mesmo link abre os cartões.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5473/?prototype=886'
const browser = await chromium.launch()

async function abrir({ tema = 'claro', viewport = { width: 1800, height: 1000 } }) {
  const ctx = await browser.newContext({
    viewport,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log('CONSOLE:', m.text())
  })
  await page.goto(`${base}${tema === 'escuro' ? '&tema=escuro' : ''}`, {
    waitUntil: 'networkidle',
  })
  await page.mouse.move(8, 8)
  await page.waitForTimeout(350)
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

const hoverBadge = (protocol, state) => async (page) => {
  await page.locator(`tr[data-protocol="${protocol}"] [data-badge="${state}"]`).hover()
  await page.waitForTimeout(250)
}

await captura('886-A-desktop', {})
await captura('886-A-detalhe-lancado', {}, hoverBadge('2026-000512', 'launched'))
await captura('886-A-detalhe-manual', {}, hoverBadge('2026-000511', 'manual'))
await captura('886-A-menu', {}, async (page) => {
  await page.locator('tr[data-protocol="2026-000509"] [data-actions-menu]').click()
  await page.waitForTimeout(300)
})
await captura('886-A-rolagem', {}, async (page) => {
  await page.locator('[data-slot="table-container"]').evaluate((el) => {
    el.scrollTop = 320
  })
  await page.waitForTimeout(250)
})
await captura('886-A-escuro', { tema: 'escuro' })

await browser.close()
