import { chromium } from 'playwright'

// Capturas do protótipo #857 (redesenho da janela Encerrar chamado e das janelas com ClosingFields).
// Versão aprovada (Módulos em combo com caixas de marcar e etiquetas no campo).
// Computador 1440x1000, janela de 720px; dados fictícios, setor com 15 módulos.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5473/?prototype=857&captura=1'
const browser = await chromium.launch()

const desktop = { width: 1440, height: 1000 }

async function abrir({ query, tema = 'claro' }) {
  const ctx = await browser.newContext({
    viewport: desktop,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    colorScheme: tema === 'escuro' ? 'dark' : 'light',
  })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log('CONSOLE:', m.text())
  })
  await page.goto(`${base}&${query}&tema=${tema}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(350)
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  })
  return { ctx, page }
}

async function foto(page, nome) {
  await page.screenshot({ path: `${out}/${nome}.png` })
  console.log('ok', nome)
}

async function captura(nome, opcoes, preparar) {
  const { ctx, page } = await abrir(opcoes)
  if (preparar) await preparar(page)
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  })
  await page.waitForTimeout(250)
  await foto(page, nome)
  await ctx.close()
}

await captura('857-01-encerrar', { query: 'janela=encerrar' })

await captura(
  '857-02-modulos-aberto',
  { query: 'janela=encerrar' },
  async (page) => {
    await page.locator('[aria-label="Módulos"]').click()
    await page.waitForTimeout(300)
  },
)

await captura(
  '857-03-muitos-selecionados',
  { query: 'janela=encerrar' },
  async (page) => {
    await page.locator('[aria-label="Módulos"]').click()
    for (const nome of ['Protocolo', 'Frotas', 'Compras', 'Contratos', 'Ouvidoria']) {
      await page.getByRole('dialog').getByText(nome, { exact: true }).click()
    }
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
  },
)

await captura('857-04-corrigir', { query: 'janela=corrigir' })

await captura('857-05-avulso', { query: 'janela=avulso' })

await captura('857-06-escuro', { query: 'janela=encerrar', tema: 'escuro' })

await browser.close()
