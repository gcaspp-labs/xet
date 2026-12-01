import { chromium } from 'playwright'

// Capturas do protótipo #582 (aba Histórico do contato na tela Chamados).
// Desktop 1360x900, como as telas do helpdesk no design.md, e celular 390x844.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5582'

const browser = await chromium.launch()

async function abrir(query, viewport = { width: 1360, height: 900 }, tema = 'claro') {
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
  await page.goto(`${base}/chamados?prototype=582&captura=1&${query}`, {
    waitUntil: 'networkidle',
  })
  await page.waitForTimeout(400)
  return { ctx, page }
}

async function tela(nome, query, options = {}) {
  const { ctx, page } = await abrir(query, options.viewport, options.tema)
  await page.screenshot({ path: `${out}/${nome}.png` })
  console.log('ok', nome)
  await ctx.close()
}

async function painel(nome, query, options = {}) {
  const { ctx, page } = await abrir(query, options.viewport, options.tema)
  const el = page.locator('[role="region"][aria-label="Fila, pendentes, assuntos e histórico"]')
  await el.screenshot({ path: `${out}/${nome}.png` })
  console.log('ok', nome)
  await ctx.close()
}

const desktop = { viewport: { width: 1360, height: 900 } }
const celular = { viewport: { width: 390, height: 844 } }

// Versão A: o trecho em bloco.
await tela('582-01-A-lista', 'variant=A&estado=lista')
await painel('582-02-A-painel-lista', 'variant=A&estado=lista')
await tela('582-03-A-busca-boleto', 'variant=A&estado=busca&termo=boleto')
await painel('582-04-A-painel-busca-boleto', 'variant=A&estado=busca&termo=boleto')
await painel('582-05-A-painel-transcricao', 'variant=A&estado=busca&termo=senha')
await painel('582-06-A-vazio', 'variant=A&estado=vazio&termo=iptu%202019')
await painel('582-07-A-primeiro-chamado', 'variant=A&estado=primeiro')

// Versão B: o trecho na linha, lista compacta.
await tela('582-08-B-busca-boleto', 'variant=B&estado=busca&termo=boleto')
await painel('582-09-B-painel-busca-boleto', 'variant=B&estado=busca&termo=boleto')
await painel('582-10-B-painel-lista', 'variant=B&estado=lista')
await painel('582-11-B-vazio', 'variant=B&estado=vazio&termo=iptu%202019')

// Versão C: resultado em cartão.
await tela('582-12-C-busca-boleto', 'variant=C&estado=busca&termo=boleto')
await painel('582-13-C-painel-busca-boleto', 'variant=C&estado=busca&termo=boleto')
await painel('582-14-C-painel-lista', 'variant=C&estado=lista')
await painel('582-15-C-vazio', 'variant=C&estado=vazio&termo=iptu%202019')

// O celular: a aba no painel, como as outras.
await tela('582-16-celular-historico', 'variant=A&estado=lista&bloco=queue', celular)
await tela('582-17-celular-busca', 'variant=A&estado=busca&termo=boleto&bloco=queue', celular)
await painel(
  '582-18-celular-painel-busca',
  'variant=A&estado=busca&termo=boleto&bloco=queue',
  celular,
)

// Tema escuro, para conferir os tokens.
await painel('582-19-escuro-busca', 'variant=A&estado=busca&termo=boleto&tema=escuro', {
  tema: 'escuro',
})

// O "Carregar mais" no fim da lista, numa janela alta para caber inteiro.
await painel('582-20-A-carregar-mais', 'variant=A&estado=lista', {
  viewport: { width: 1360, height: 1500 },
})
await painel('582-21-B-carregar-mais', 'variant=B&estado=lista', {
  viewport: { width: 1360, height: 1500 },
})

// Trocar de chamado em "Meus chamados": muda o contato e limpa a busca.
{
  const { ctx, page } = await abrir('variant=A&estado=busca&termo=boleto')
  await page.getByRole('button', { name: /João Batista dos Santos/ }).click()
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${out}/582-22-trocar-de-chamado.png` })
  console.log('ok 582-22-trocar-de-chamado')
  await ctx.close()
}

await browser.close()
