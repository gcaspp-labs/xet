import { chromium } from 'playwright'
const url = process.argv[2]
const out = process.argv[3]
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' })
const page = await ctx.newPage()
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE:', m.text()) })
page.on('pageerror', (e) => console.log('PAGEERROR:', e.message))
page.on('response', (r) => { if (r.status() >= 400) console.log(r.status(), r.url()) })
await page.goto(url, { waitUntil: 'networkidle' })
await page.waitForTimeout(700)
await page.screenshot({ path: out, fullPage: false })
await browser.close()
