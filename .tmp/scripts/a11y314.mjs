import { chromium } from '/home/thiagocalazans/code/xet-designer/frontend/node_modules/playwright/index.mjs'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto('http://127.0.0.1:5314/chamados?prototype=314&estado=nao-lidas&tema=claro&captura=1')
await page.waitForTimeout(700)
const nomes = await page.locator('nav[aria-label="Meus chamados"] button').evaluateAll((els) =>
  els.map((el) => el.textContent.replace(/\s+/g, ' ').trim()),
)
for (const n of nomes.slice(0, 4)) console.log('-', n)
await page.evaluate(() => (document.documentElement.dataset.textSize = 'larger'))
await page.waitForTimeout(400)
await page.screenshot({ path: '/tmp/opencode/314-texto-maior.png' })
await browser.close()
