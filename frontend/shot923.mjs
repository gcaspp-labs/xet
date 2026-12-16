import { chromium } from 'playwright'

// Capturas do protótipo #923 (Atendimentos: cabeçalho, barra e setor do Ao vivo).
// Só computador, 1440x1000. Dados fictícios.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5473/?prototype=923&captura=1'
const browser = await chromium.launch()

async function abrir({ query, width = 1620, height = 1000, tema = 'claro' }) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    colorScheme: tema === 'escuro' ? 'dark' : 'light',
  })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log('CONSOLE:', m.text())
  })
  await page.goto(`${base}&${query}${tema === 'escuro' ? '&tema=escuro' : ''}`, {
    waitUntil: 'networkidle',
  })
  await page.waitForTimeout(300)
  return { ctx, page }
}

async function captura(nome, opcoes, preparar) {
  const { ctx, page } = await abrir(opcoes)
  if (preparar) await preparar(page)
  await page.waitForTimeout(250)
  await page.screenshot({ path: `${out}/${nome}.png` })
  console.log('ok', nome)
  await ctx.close()
}

for (const variant of ['A', 'B', 'C']) {
  await captura(`923-${variant}-atendimento-cheio`, { query: `variant=${variant}&aba=atendimento` })
  await captura(`923-${variant}-fila-vazia`, { query: `variant=${variant}&aba=fila` })
  await captura(`923-${variant}-pendentes`, { query: `variant=${variant}&aba=pendentes` })
  await captura(`923-${variant}-setor-tributos`, {
    query: `variant=${variant}&aba=atendimento&setor=Tributos&filtros=1`,
  })
}

await captura('923-A-pendentes-pagina-2', { query: 'variant=A&aba=pendentes' }, async (page) => {
  await page.getByRole('button', { name: 'Próxima página' }).click()
  await page.waitForTimeout(200)
})

await captura('923-A-registrar-atendimento', { query: 'variant=A&aba=atendimento' }, async (page) => {
  await page.getByRole('button', { name: 'Registrar atendimento' }).click()
  await page.waitForTimeout(300)
})

await captura('923-A-escuro', { query: 'variant=A&aba=atendimento', tema: 'escuro' })

await captura('923-A-atendente', { query: 'variant=A&aba=atendimento&perfil=atendente' })

await browser.close()
