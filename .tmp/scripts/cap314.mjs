import { chromium } from '/home/thiagocalazans/code/xet-designer/frontend/node_modules/playwright/index.mjs'
import { mkdirSync } from 'node:fs'
const out = process.argv[2]
mkdirSync(out, { recursive: true })
const base = 'http://127.0.0.1:5314/chamados?prototype=314&captura=1'
const casos = [
  ['314-nao-lidas-claro', 'estado=nao-lidas&tema=claro'],
  ['314-nao-lidas-escuro', 'estado=nao-lidas&tema=escuro'],
  ['314-nao-lidas-contraste', 'estado=nao-lidas&tema=contraste'],
  ['314-aberto-claro', 'estado=aberto&tema=claro'],
  ['314-limpo-claro', 'estado=limpo&tema=claro'],
]
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
for (const [nome, q] of casos) {
  await page.goto(`${base}&${q}`)
  await page.waitForTimeout(900)
  await page.screenshot({ path: `${out}/${nome}.png` })
  console.log(nome)
}
await browser.close()
