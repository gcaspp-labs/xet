import { chromium } from 'playwright'

// Capturas do protótipo #837 (filtro e ordenação no cabeçalho de Atendimentos, spec #835).
// Computador 1620x1100 (a tabela de dez colunas com o menu cabe inteira) e celular 390x844.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5473/?prototype=837&captura=1'
const browser = await chromium.launch()

const desktop = { width: 1620, height: 1100 }
const celular = { width: 390, height: 844 }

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
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  })
  await page.waitForTimeout(150)
  await foto(page, nome)
  await ctx.close()
}

async function aplicarSetor(page, ...valores) {
  await page.locator('[data-proto="menu-setor"]').click()
  for (const valor of valores) {
    await page
      .locator('[role="dialog"], [data-slot="popover-content"]')
      .getByRole('checkbox', { name: valor, exact: true })
      .click()
  }
  await page.locator('[data-proto="aplicar-setor"]').click()
  await page.waitForTimeout(150)
}

// --- computador -------------------------------------------------------------

await captura('837-01-A-lista', { query: 'variant=A' })

await captura('837-02-A-menu-setor', { query: 'variant=A' }, async (page) => {
  await page.locator('[data-proto="menu-setor"]').click()
  await page.waitForTimeout(200)
})

await captura('837-03-A-etiquetas', { query: 'variant=A' }, async (page) => {
  await aplicarSetor(page, 'Social', 'Financeiro')
  await page.locator('[data-proto="menu-situacao"]').click()
  await page.getByRole('checkbox', { name: 'Encerrado', exact: true }).click()
  await page.locator('[data-proto="aplicar-situacao"]').click()
  await page.waitForTimeout(200)
})

await captura('837-04-A-data', { query: 'variant=A' }, async (page) => {
  await page.locator('[data-proto="menu-data"]').click()
  await page.getByRole('radio', { name: '30 dias' }).click()
  await page.waitForTimeout(150)
})

await captura('837-05-A-rodape', { query: 'variant=A' }, async (page) => {
  await aplicarSetor(page, 'Tributos')
  await page.locator('[data-proto="tamanho"]').click()
  await page.waitForTimeout(150)
})

await captura('837-06-B-menu', { query: 'variant=B' }, async (page) => {
  await page.locator('[data-proto="menu-orgao"]').click()
  await page.waitForTimeout(200)
})

await captura('837-07-B-ordenar', { query: 'variant=B' }, async (page) => {
  await page.locator('[data-proto="menu-responsavel"]').click()
  await page.getByRole('tab', { name: 'Ordenar' }).click()
  await page.waitForTimeout(200)
})

await captura('837-08-B-etiquetas', { query: 'variant=B' }, async (page) => {
  await aplicarSetor(page, 'Tributos', 'Financeiro')
  await page.locator('[data-proto="menu-situacao"]').click()
  await page.getByRole('checkbox', { name: 'Encerrado', exact: true }).click()
  await page.locator('[data-proto="aplicar-situacao"]').click()
  await page.waitForTimeout(200)
})

await captura('837-09-C-cabecalho', { query: 'variant=C' })

await captura('837-10-C-menu', { query: 'variant=C' }, async (page) => {
  await page.locator('[data-proto="menu-assunto"]').click()
  await page.getByRole('checkbox', { name: 'Segunda via do IPTU 2026', exact: true }).click()
  await page.waitForTimeout(200)
})

await captura('837-11-escuro', { query: 'variant=A', tema: 'escuro' }, async (page) => {
  await aplicarSetor(page, 'Social')
  await page.locator('[data-proto="menu-situacao"]').click()
  await page.getByRole('checkbox', { name: 'Encerrado', exact: true }).click()
  await page.locator('[data-proto="aplicar-situacao"]').click()
  await page.waitForTimeout(200)
})

// --- celular ----------------------------------------------------------------

await captura(
  '837-12-celular-filtros',
  { query: 'variant=A', viewport: celular },
  async (page) => {
    await page.locator('[data-proto="filtros-celular"]').click()
    await page.locator('[data-proto="painel-setor"]').click()
    await page.getByRole('checkbox', { name: 'Social', exact: true }).click()
    await page.getByRole('checkbox', { name: 'Financeiro', exact: true }).click()
    await page.locator('[data-proto="painel-situacao"]').click()
    await page.getByRole('checkbox', { name: 'Encerrado', exact: true }).click()
    await page.locator('[data-proto="painel-aplicar"]').click()
    await page.waitForTimeout(250)
  },
)

await captura(
  '837-13-celular-painel',
  { query: 'variant=A', viewport: celular },
  async (page) => {
    await page.locator('[data-proto="filtros-celular"]').click()
    await page.locator('[data-proto="painel-orgao"]').click()
    await page.waitForTimeout(200)
  },
)

await browser.close()
