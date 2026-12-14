import { chromium } from 'playwright'

// Capturas do protótipo #853 (seletor de contato em tabela com filtro no cabeçalho e foto).
// Computador 1440x1000, janela de 880px; dados fictícios.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5473/?prototype=853&captura=1'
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
  await page.waitForTimeout(200)
  await foto(page, nome)
  await ctx.close()
}

await captura('853-01-novo-chamado', { query: 'janela=novo&perfil=atendente' })

await captura('853-02-novo-menu-orgao', { query: 'janela=novo&perfil=atendente' }, async (page) => {
  await page.locator('[data-proto="menu-orgao"]').click()
  await page.waitForTimeout(250)
})

await captura(
  '853-03-novo-menu-setores',
  { query: 'janela=novo&perfil=atendente' },
  async (page) => {
    await page.locator('[data-proto="menu-setores"]').click()
    await page.waitForTimeout(250)
  },
)

await captura(
  '853-04-filtros-aplicados',
  { query: 'janela=novo&perfil=atendente' },
  async (page) => {
    await page.locator('[data-proto="menu-orgao"]').click()
    await page.getByRole('checkbox', { name: 'Itupeva', exact: true }).click()
    await page.locator('[data-proto="aplicar-orgao"]').click()
    await page.waitForTimeout(250)
  },
)

await captura('853-05-novo-escolhido', { query: 'janela=novo&perfil=atendente' }, async (page) => {
  await page.locator('[data-proto="contato-1"]').click()
  await page.waitForTimeout(250)
})

await captura('853-06-enviar-contato', { query: 'janela=enviar&perfil=atendente' })

await captura(
  '853-07-enviar-preview',
  { query: 'janela=enviar&perfil=atendente' },
  async (page) => {
    await page.locator('[data-proto="contato-1"]').click()
    await page.waitForTimeout(250)
  },
)

await captura('853-08-telefone', { query: 'janela=telefone&perfil=atendente' })

await captura('853-09-admin', { query: 'janela=novo&perfil=admin' })

await captura(
  '853-10-escuro',
  { query: 'janela=novo&perfil=atendente', tema: 'escuro' },
  async (page) => {
    await page.locator('[data-proto="menu-setores"]').click()
    await page.getByRole('checkbox', { name: 'Chamados', exact: true }).click()
    await page.locator('[data-proto="aplicar-setores"]').click()
    await page.waitForTimeout(250)
  },
)

await browser.close()
