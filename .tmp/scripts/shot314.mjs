import { chromium } from '/home/thiagocalazans/code/xet-designer/frontend/node_modules/playwright/index.mjs'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto('http://127.0.0.1:5314/chamados?prototype=314&estado=nao-lidas&tema=claro')
await page.waitForTimeout(1200)
await page.screenshot({ path: '/tmp/opencode/shot314.png' })
console.log(await page.evaluate(() => getComputedStyle(document.body).backgroundColor))
await browser.close()
