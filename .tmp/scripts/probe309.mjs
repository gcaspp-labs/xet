import { chromium } from '/home/thiagocalazans/code/xet-designer/frontend/node_modules/playwright/index.mjs'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' })
const erros = []
page.on('console', (m) => m.type() === 'error' && erros.push(m.text()))
await page.goto('http://127.0.0.1:5293/chamados?prototype=309&estado=contador&tema=claro&captura=1')
await page.waitForTimeout(1200)
const info = await page.evaluate(() => {
  const card = document.querySelector('[aria-label="Conversa"]')
  const lista = card?.querySelector('.overflow-y-auto')
  const r = (el) => el && { w: el.clientWidth, h: el.clientHeight, sh: el.scrollHeight, st: el.scrollTop }
  return {
    viewport: [window.innerWidth, window.innerHeight],
    body: [document.body.scrollWidth, document.body.scrollHeight],
    doc: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
    card: r(card),
    lista: r(lista),
    botao: (() => {
      const b = document.querySelector('button[aria-label^="Ir para"]')
      if (!b) return null
      const br = b.getBoundingClientRect()
      return { label: b.getAttribute('aria-label'), x: br.x, y: br.y, w: br.width, h: br.height }
    })(),
  }
})
console.log(JSON.stringify(info, null, 1), erros)
await browser.close()
