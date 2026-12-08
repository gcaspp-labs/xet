import { chromium } from '/home/thiagocalazans/code/xet-designer/frontend/node_modules/playwright/index.mjs'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const url = 'http://127.0.0.1:5293/chamados?prototype=309&estado=fim&tema=claro'
const ler = () =>
  page.evaluate(() => {
    const el = document.querySelector('[aria-label="Conversa"] .overflow-y-auto')
    const b = document.querySelector('button[aria-label^="Ir para"]')
    return {
      scrollTop: Math.round(el.scrollTop),
      fromBottom: Math.round(el.scrollHeight - el.scrollTop - el.clientHeight),
      botao: b ? b.getAttribute('aria-label') : null,
      ultima: el.querySelector('li:last-child')?.textContent?.slice(0, 40),
    }
  })
await page.goto(url)
await page.waitForTimeout(900)
console.log('1 fim          ', await ler())

await page.getByRole('button', { name: 'Receber mensagem' }).click()
await page.waitForTimeout(300)
console.log('2 recebida fim ', await ler())

await page.getByRole('button', { name: 'Rolar para cima' }).click()
await page.waitForTimeout(300)
console.log('3 rolado       ', await ler())

const antes = (await ler()).scrollTop
await page.getByRole('button', { name: 'Receber mensagem' }).click()
await page.waitForTimeout(200)
await page.screenshot({ path: '/tmp/opencode/309-1-nova.png' })
console.log('4 uma nova     ', await ler(), 'scrollTop antes', antes)
await page.getByRole('button', { name: 'Receber mensagem' }).click()
await page.waitForTimeout(200)
const tres = await ler()
console.log('5 duas novas   ', tres)

await page.screenshot({ path: '/tmp/opencode/309-2-novas.png' })
await page.getByRole('button', { name: /Ir para a última mensagem/ }).click()
await page.waitForTimeout(900)
console.log('6 clique       ', await ler())

await page.getByRole('button', { name: 'Rolar para cima' }).click()
await page.waitForTimeout(200)
await page.getByRole('button', { name: 'Receber mensagem' }).click()
await page.waitForTimeout(200)
await page.locator('textarea[aria-label="Mensagem"]').fill('Mensagem do atendente')
await page.getByRole('button', { name: 'Enviar mensagem' }).click()
await page.waitForTimeout(900)
console.log('7 envio        ', await ler())
await browser.close()
