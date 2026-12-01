import { chromium } from 'playwright'

// Capturas do protótipo #606 (busca de Atendimentos pelo conteúdo, com a linha do
// achado). Desktop 1440x1000 e celular 390x844.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5606'

const browser = await chromium.launch()

async function abrir(query, viewport = { width: 1440, height: 1000 }, tema = 'claro') {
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
  await page.goto(`${base}/atendimentos?prototype=606&${query}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(400)
  return { ctx, page }
}

async function tela(nome, query, options = {}, preparar) {
  const { ctx, page } = await abrir(query, options.viewport, options.tema)
  if (preparar) await preparar(page)
  await page.screenshot({ path: `${out}/${nome}.png` })
  console.log('ok', nome)
  await ctx.close()
}

async function elementos(nome, query, seletor, options = {}) {
  const { ctx, page } = await abrir(query, options.viewport, options.tema)
  const elementos = await page.locator(seletor).all()
  for (const elemento of elementos) {
    await elemento.screenshot({ path: `${out}/${nome}.png` })
    console.log('ok', nome)
  }
  await ctx.close()
}

const desktop = { viewport: { width: 1440, height: 1000 } }
const celular = { viewport: { width: 390, height: 932 } }

// A tela com o termo "souza": mensagem, transcrição, assunto, resolução e um
// atendimento que só casou pelo nome (sem a linha do achado).
await tela('606-01-desktop-souza', 'termo=souza', desktop)

// Com 2 letras o conteúdo não é olhado: sobram os achados por nome, sem linha.
await tela('606-02-desktop-duas-letras', 'termo=so', desktop)

// Sem resultado.
await tela('606-03-desktop-vazio', 'termo=iptu+2019', desktop)

// Tema escuro, para conferir os tokens do destaque.
await tela('606-04-desktop-escuro', 'termo=souza&tema=escuro', { ...desktop, tema: 'escuro' })

// O celular: a lista vira cartões, com a mesma linha do achado.
await tela('606-05-celular-souza', 'termo=souza', celular)

// A lista do celular rolada até o fim: o cartão que só casou pelo nome, sem linha.
await tela('606-06-celular-souza-fim', 'termo=souza', celular, async (page) => {
  await page.locator('ul[aria-label="Atendimentos"]').evaluate((el) => {
    el.parentElement.scrollTop = el.parentElement.scrollHeight
  })
  await page.waitForTimeout(200)
})

// No celular, sem busca: os cartões sem a linha do achado.
await tela('606-07-celular-sem-busca', 'termo=', celular)

await browser.close()
