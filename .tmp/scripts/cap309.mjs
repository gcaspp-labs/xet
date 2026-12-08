import { chromium } from '/home/thiagocalazans/code/xet-designer/frontend/node_modules/playwright/index.mjs'
import { mkdirSync } from 'node:fs'
const out = process.argv[2]
mkdirSync(out, { recursive: true })
const base = 'http://127.0.0.1:5293/chamados?prototype=309&captura=1'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const casos = [
  ['309-rolado-claro', 'estado=rolado&tema=claro'],
  ['309-contador-claro', 'estado=contador&tema=claro'],
  ['309-no-fim-claro', 'estado=fim&tema=claro'],
  ['309-rolado-escuro', 'estado=rolado&tema=escuro'],
  ['309-contador-escuro', 'estado=contador&tema=escuro'],
  ['309-no-fim-escuro', 'estado=fim&tema=escuro'],
  ['309-contador-contraste', 'estado=contador&tema=contraste'],
]
for (const [nome, q] of casos) {
  await page.goto(`${base}&${q}`)
  await page.waitForTimeout(900)
  await page.screenshot({ path: `${out}/${nome}.png` })
  console.log(nome)
}
await browser.close()
