import { chromium } from '/home/thiagocalazans/code/xet-designer/frontend/node_modules/playwright/index.mjs'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' })
await page.goto('http://127.0.0.1:5293/chamados?prototype=309&estado=contador&tema=escuro&captura=1')
await page.waitForTimeout(900)
const info = await page.evaluate(() => {
  const header = document.querySelector('header')
  const cs = getComputedStyle(header)
  const html = getComputedStyle(document.documentElement)
  return {
    htmlTheme: document.documentElement.dataset.theme,
    htmlContrast: document.documentElement.dataset.contrast,
    headerClass: header.className,
    headerBg: cs.backgroundColor,
    tokenCard: html.getPropertyValue('--card'),
    tokenSurface: html.getPropertyValue('--surface'),
    tokenPaper: html.getPropertyValue('--paper'),
    bodyBg: getComputedStyle(document.body).backgroundColor,
    fundo: getComputedStyle(document.querySelector('.bg-background')).backgroundColor,
  }
})
console.log(JSON.stringify(info, null, 1))
await browser.close()
