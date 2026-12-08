import { chromium } from 'playwright'

// Capturas do protótipo #728 (Status no legado e envio individual na lista de Atendimentos).
// Computador 1620x1200 (a tabela de dez colunas cabe inteira) e celular 390x844.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5728/?prototype=728&captura=1'
const browser = await chromium.launch()

const desktop = { width: 1620, height: 1200 }
const celular = { width: 390, height: 1000 }

async function abrir({ query, viewport = desktop, tema = 'claro' }) {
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
  await page.goto(`${base}&${query}&tema=${tema}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(250)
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
  await foto(page, nome)
  await ctx.close()
}

const linhaDoErro = (page, protocolo) => page.locator('tbody tr', { hasText: protocolo })

// --- computador -------------------------------------------------------------

await captura('728-01-lista-desktop', { query: 'perfil=admin' })

await captura('728-02-cartao-motivo', { query: 'perfil=admin' }, async (page) => {
  await linhaDoErro(page, '2026-000475').locator('button[aria-describedby]').hover()
  await page.waitForTimeout(200)
})

await captura('728-03-cartao-motivo-teclado', { query: 'perfil=admin' }, async (page) => {
  await linhaDoErro(page, '2026-000470').locator('button[aria-describedby]').focus()
  await page.waitForTimeout(200)
})

await captura('728-04-fila-pausada', { query: 'perfil=admin&pausado=1' }, async (page) => {
  await linhaDoErro(page, '2026-000475').getByRole('button', { name: 'Tentar de novo' }).click()
  await page.waitForTimeout(200)
})

await captura('728-05-colocado-na-fila', { query: 'perfil=admin' }, async (page) => {
  await linhaDoErro(page, '2026-000482').getByRole('button', { name: 'Colocar na fila' }).click()
  await page.waitForTimeout(200)
})

await captura(
  '728-06-colocado-na-fila-pausado',
  { query: 'perfil=admin&pausado=1' },
  async (page) => {
    await linhaDoErro(page, '2026-000482').getByRole('button', { name: 'Colocar na fila' }).click()
    await page.waitForTimeout(200)
  },
)

await captura('728-07-supervisor', { query: 'perfil=supervisor' })

await captura('728-08-atendente', { query: 'perfil=atendente' })

await captura('728-09-escuro', { query: 'perfil=admin', tema: 'escuro' })

await captura(
  '728-10-cartao-motivo-escuro',
  { query: 'perfil=admin', tema: 'escuro' },
  async (page) => {
    await linhaDoErro(page, '2026-000475').locator('button[aria-describedby]').hover()
    await page.waitForTimeout(200)
  },
)

// --- celular ----------------------------------------------------------------

await captura('728-11-cartoes-celular', { query: 'perfil=admin', viewport: celular })

await captura(
  '728-12-cartao-motivo-celular',
  { query: 'perfil=admin', viewport: celular },
  async (page) => {
    const lista = page.locator('ul[aria-label="Atendimentos"]')
    await lista.evaluate((el) => {
      el.scrollTop = 180
    })
    await page.waitForTimeout(200)
    const cartao = page.locator('li', { hasText: '2026-000475' })
    await cartao.locator('button[aria-describedby]').click()
    await page.waitForTimeout(200)
  },
)

await captura(
  '728-13-cartoes-fila-pausada',
  { query: 'perfil=admin&pausado=1', viewport: celular },
  async (page) => {
    const lista = page.locator('ul[aria-label="Atendimentos"]')
    await lista.evaluate((el) => {
      el.scrollTop = 180
    })
    await page.waitForTimeout(200)
    const cartao = page.locator('li', { hasText: '2026-000475' })
    await cartao.getByRole('button', { name: 'Tentar de novo' }).click()
    await page.waitForTimeout(200)
  },
)

await captura('728-14-cartoes-atendente', { query: 'perfil=atendente', viewport: celular })

await browser.close()
