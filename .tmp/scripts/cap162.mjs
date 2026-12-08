import { chromium } from '/home/thiagocalazans/code/xet-designer/frontend/node_modules/playwright/index.mjs'
const out = process.argv[2]
const shots = [
  ['162-1-em-atendimento', 101],
  ['162-2-na-fila', 102],
  ['162-3-encerrado', 103],
  ['162-4-encerrado-resolucao-aberta', 103, true],
  ['162-5-transferido', 104],
  ['162-6-cancelado', 105],
]
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' })
for (const [name, id, expand] of shots) {
  await page.goto(`http://127.0.0.1:5293/chamados/${id}`)
  await page.getByRole('region', { name: 'Resumo do chamado' }).waitFor()
  await page.waitForTimeout(400)
  if (expand) await page.getByRole('button', { name: 'Ver tudo' }).click()
  const h = await page.getByRole('region', { name: 'Resumo do chamado' }).evaluate((e) => e.offsetHeight)
  const scroll = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
  console.log(name, 'summary', h, 'pageScroll', scroll)
  if (out) await page.screenshot({ path: `${out}/${name}.png` })
}
await browser.close()
