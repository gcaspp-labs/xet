import { chromium } from '/home/thiagocalazans/code/xet-designer/frontend/node_modules/playwright/index.mjs'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
await page.goto('http://127.0.0.1:5314/chamados?prototype=314&estado=nao-lidas&tema=escuro&captura=1')
await page.waitForTimeout(800)
console.log(await page.evaluate(() => {
  const el = document.querySelector('[data-testid=nao-lidas]')
  const cs = getComputedStyle(el)
  const root = getComputedStyle(document.documentElement)
  return {
    theme: document.documentElement.dataset.theme,
    color: cs.color, bg: cs.backgroundColor,
    onAccent: root.getPropertyValue('--on-accent'),
    accent: root.getPropertyValue('--accent'),
    primaryFg: root.getPropertyValue('--color-primary-foreground'),
  }
}))
await browser.close()
