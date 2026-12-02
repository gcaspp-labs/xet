import { chromium } from 'playwright'

// Capturas do protótipo #624 (cartão de documento com Visualizar e Baixar).
// Desktop 1440x1000; celular 390x844, como as telas do helpdesk no design.md.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5624'

const browser = await chromium.launch()

async function abrir(variante, viewport, tema = 'claro') {
  const ctx = await browser.newContext({
    viewport,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    colorScheme: tema === 'escuro' ? 'dark' : 'light',
  })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log('CONSOLE:', m.text())
  })
  await page.goto(`${base}/chamados?prototype=624&variante=${variante}&tema=${tema}&captura=1`, {
    waitUntil: 'networkidle',
  })
  await page.waitForTimeout(400)
  return { ctx, page }
}

const desktop = { width: 1440, height: 1000 }
const celular = { width: 390, height: 844 }

// A tela inteira de cada versão.
let n = 0
for (const variante of ['A', 'B', 'C']) {
  for (const [tamanho, viewport] of [
    ['desktop', desktop],
    ['celular', celular],
  ]) {
    const { ctx, page } = await abrir(variante, viewport)
    n += 1
    const nome = `624-${n}-${variante}-${tamanho}`
    await page.screenshot({ path: `${out}/${nome}.png` })
    console.log('ok', nome)
    await ctx.close()
  }
}

// Recorte de um balão, com folga para o foco e o tooltip não serem cortados.
async function recorte(nome, variante, seletor, folga = 44, viewport = desktop) {
  const { ctx, page } = await abrir(variante, viewport)
  const caixa = await page.locator(seletor).boundingBox()
  await page.screenshot({
    path: `${out}/${nome}.png`,
    clip: {
      x: Math.max(0, caixa.x - folga),
      y: Math.max(0, caixa.y - folga),
      width: caixa.width + folga * 2,
      height: caixa.height + folga * 2,
    },
  })
  console.log('ok', nome)
  await ctx.close()
  return { page }
}

// A: o tooltip do botão de olho.
{
  const { ctx, page } = await abrir('A', desktop)
  await page.locator('#msg-3 a[aria-label^="Visualizar"]').hover()
  await page.waitForTimeout(400)
  const caixa = await page.locator('#msg-3').boundingBox()
  await page.screenshot({
    path: `${out}/624-7-A-tooltip.png`,
    clip: {
      x: Math.max(0, caixa.x - 60),
      y: Math.max(0, caixa.y - 60),
      width: caixa.width + 120,
      height: caixa.height + 120,
    },
  })
  console.log('ok 624-7-A-tooltip')
  await ctx.close()
}

// C: o foco do teclado no Baixar (chega Tab a Tab, como a pessoa chega).
{
  const { ctx, page } = await abrir('C', desktop)
  const alvo = page.locator('#msg-3 a[aria-label^="Baixar"]')
  await alvo.focus()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Shift+Tab')
  await page.waitForTimeout(300)
  const caixa = await page.locator('#msg-3').boundingBox()
  await page.screenshot({
    path: `${out}/624-8-C-foco-teclado.png`,
    clip: {
      x: Math.max(0, caixa.x - 40),
      y: Math.max(0, caixa.y - 40),
      width: caixa.width + 80,
      height: caixa.height + 80,
    },
  })
  console.log('ok 624-8-C-foco-teclado')
  await ctx.close()
}

// O .docx, que só tem Baixar, e o nome longo, truncado, com o tamanho à vista.
await recorte('624-9-C-docx', 'C', '#msg-4')
await recorte('624-10-C-nome-longo', 'C', '#msg-5')
await recorte('624-11-C-celular-nome-longo', 'C', '#msg-5', 24, celular)

await browser.close()
