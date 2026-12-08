import { chromium } from '/home/thiagocalazans/code/xet-designer/frontend/node_modules/playwright/index.mjs'
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
await p.goto('http://127.0.0.1:5262/chamados/101'); await p.waitForTimeout(800)
console.log(await p.evaluate(() => [...document.querySelectorAll('[role=region]')].map(e => e.getAttribute('aria-label') + ':' + e.getBoundingClientRect().bottom + '/' + e.offsetHeight)))
await b.close()
