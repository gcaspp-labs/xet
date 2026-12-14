import { chromium } from 'playwright'

// Capturas do protótipo #861 (cartão de contato no estilo do WhatsApp).
// Dados fictícios, computador 1440x1000 e celular 390x844.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5473/?prototype=861&captura=1'
const browser = await chromium.launch()

async function abrir({ cena, tema = 'claro', viewport = { width: 1440, height: 1000 } }) {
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
  await page.goto(`${base}&cena=${cena}&tema=${tema}`, { waitUntil: 'networkidle' })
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
  await page.waitForTimeout(250)
  await foto(page, nome)
  await ctx.close()
}

const card = (page, nome) => page.locator(`[data-contact="${nome}"]`).first()

await captura('861-01-nao-salvo', { cena: 'nao-salvo' })

await captura('861-02-tooltip', { cena: 'nao-salvo' }, async (page) => {
  await card(page, 'Maria Aparecida de Souza').locator('button[aria-label="Copiar número"]').hover()
  await page.waitForTimeout(300)
})

await captura('861-03-salvo-foto', { cena: 'salvo-foto' })

await captura('861-04-sem-permissao-nao-salvo', { cena: 'sem-permissao-nao-salvo' })

await captura('861-05-sem-permissao-salvo', { cena: 'sem-permissao-salvo' })

await captura('861-06-varios', { cena: 'varios' })

await captura('861-07-varios-copiar', { cena: 'varios' }, async (page) => {
  await card(page, 'Ana Paula Ribeiro').locator('button[aria-label="Copiar número"]').click()
  await page.waitForTimeout(300)
})

await captura('861-08-varios-conversar', { cena: 'varios' }, async (page) => {
  await card(page, 'Ana Paula Ribeiro')
    .getByRole('button', { name: 'Conversar', exact: true })
    .click()
  await page.waitForTimeout(300)
})

await captura('861-09-varios-salvar', { cena: 'varios' }, async (page) => {
  await card(page, 'Ana Paula Ribeiro')
    .getByRole('button', { name: 'Salvar contato', exact: true })
    .click()
  await page.waitForTimeout(300)
})

await captura('861-10-varios-salvos', { cena: 'varios-salvos' })

await captura('861-11-varios-salvos-copiar', { cena: 'varios-salvos' }, async (page) => {
  await card(page, 'Ana Paula Ribeiro').locator('button[aria-label="Copiar número"]').click()
  await page.waitForTimeout(300)
})

await captura('861-12-previa-historico', { cena: 'previa-historico' })

await captura('861-13-celular', { cena: 'nao-salvo', viewport: { width: 390, height: 844 } })

await captura(
  '861-14-celular-lista',
  { cena: 'varios', viewport: { width: 390, height: 844 } },
  async (page) => {
    await card(page, 'Ana Paula Ribeiro')
      .getByRole('button', { name: 'Conversar', exact: true })
      .click()
    await page.waitForTimeout(300)
  },
)

await captura('861-15-escuro', { cena: 'salvo-foto', tema: 'escuro' })

await browser.close()
