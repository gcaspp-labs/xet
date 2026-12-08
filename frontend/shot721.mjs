import { chromium } from 'playwright'

// Capturas do protótipo #721 (lista de Contatos responsiva e Novo chamado pela linha).
// Desktop 1440x1000, limite da tabela 1080x900 e celular 390x844.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5721/contatos?prototype=721&captura=1'
const browser = await chromium.launch()

const desktop = { width: 1440, height: 1000 }
const limite = { width: 1080, height: 900 }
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
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  })
  await page.screenshot({ path: `${out}/${nome}.png` })
  console.log('ok', nome)
}

async function captura(nome, opcoes) {
  const { ctx, page } = await abrir(opcoes)
  await foto(page, nome)
  await ctx.close()
}

// --- lista ----------------------------------------------------------------

await captura('721-01-lista-A-desktop', { query: 'variante=A&tela=lista' })
await captura('721-02-lista-A-limite-1080', { query: 'variante=A&tela=lista', viewport: limite })
await captura('721-03-lista-A-celular', { query: 'variante=A&tela=lista', viewport: celular })
await captura('721-04-lista-B-desktop', { query: 'variante=B&tela=lista' })
await captura('721-05-lista-B-limite-1080', { query: 'variante=B&tela=lista', viewport: limite })
await captura('721-06-lista-B-celular', { query: 'variante=B&tela=lista', viewport: celular })
await captura('721-07-lista-C-desktop', { query: 'variante=C&tela=lista' })
await captura('721-08-lista-C-celular', { query: 'variante=C&tela=lista', viewport: celular })
await captura('721-09-lista-A-escuro', { query: 'variante=A&tela=lista', tema: 'escuro' })
await captura('721-10-lista-A-cartoes-1079', {
  query: 'variante=A&tela=lista',
  viewport: { width: 1079, height: 900 },
})

// --- janela Novo chamado --------------------------------------------------

await captura('721-11-janela-atendente', { query: 'tela=novo&estado=atendente' })
await captura('721-12-janela-atendente-celular', {
  query: 'tela=novo&estado=atendente',
  viewport: celular,
})
await captura('721-13-janela-admin-sem-setor', { query: 'tela=novo&estado=admin' })
await captura('721-14-janela-admin-setor-escolhido-celular', {
  query: 'tela=novo&estado=admin-escolhido',
  viewport: celular,
})
await captura('721-15-janela-sem-telefone', {
  query: 'tela=novo&estado=sem-telefone&contato=2',
})
await captura('721-16-janela-surgiu-escrevendo', { query: 'tela=novo&estado=surgiu' })
await captura('721-17-janela-escuro', { query: 'tela=novo&estado=atendente', tema: 'escuro' })

{
  const { ctx, page } = await abrir({ query: 'tela=novo&estado=atendente' })
  await page.getByRole('button', { name: 'Trocar' }).click()
  await page.waitForTimeout(150)
  await foto(page, '721-18-janela-trocar-contato')
  await ctx.close()
}

// --- depois do envio e chamado já aberto ----------------------------------

await captura('721-19-chamado-apos-envio', { query: 'tela=chamado&estado=sucesso' })
await captura('721-20-chamado-apos-envio-celular', {
  query: 'tela=chamado&estado=sucesso',
  viewport: celular,
})
await captura('721-21-lista-ja-tem-chamado', {
  query: 'variante=A&tela=lista&estado=ja-aberto',
})
await captura('721-22-chamado-ja-aberto', { query: 'tela=chamado&estado=aberto' })

await browser.close()
