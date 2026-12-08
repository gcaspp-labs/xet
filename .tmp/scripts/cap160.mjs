import { chromium } from '/home/thiagocalazans/code/xet-designer/frontend/node_modules/playwright/index.mjs'
const out = process.argv[2]
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' })
for (const [name, q] of [['160-C-admin', ''], ['160-C-supervisor', '?as=supervisor']]) {
  await page.goto(`http://127.0.0.1:5291/dashboard${q}`)
  await page.getByRole('region', { name: /Fila/ }).waitFor()
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true })
  console.log(name)
}
await browser.close()
