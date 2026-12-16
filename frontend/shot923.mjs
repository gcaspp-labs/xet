import { chromium } from 'playwright'

// Capturas do protótipo #923 (versão A': título no conteúdo, barra e setor do Ao vivo,
// mais Chamados, Chamado e Contatos com o Topbar compartilhado).
// Só computador, 1620x1000. Dados fictícios.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5473/?prototype=923'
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

await captura('923-A-atendimento-cheio', { query: 'tela=atendimentos&aba=atendimento' })
await captura('923-A-fila-vazia', { query: 'tela=atendimentos&aba=fila' })
await captura('923-A-pendentes', { query: 'tela=atendimentos&aba=pendentes' })
await captura('923-A-setor-tributos', {
  query: 'tela=atendimentos&aba=atendimento&setor=Tributos&filtros=1',
})

await captura('923-A-pendentes-pagina-2', { query: 'tela=atendimentos&aba=pendentes' }, async (page) => {
  await page.getByRole('button', { name: 'Próxima página' }).click()
  await page.waitForTimeout(200)
})

await captura('923-A-registrar-atendimento', { query: 'tela=atendimentos&aba=atendimento' }, async (page) => {
  await page.getByRole('button', { name: 'Registrar atendimento' }).click()
  await page.waitForTimeout(300)
})

await captura('923-A-chamados', { query: 'tela=chamados' })
await captura('923-A-chamado', { query: 'tela=chamado' })
await captura('923-A-contatos', { query: 'tela=contatos' })

await captura('923-A-escuro', { query: 'tela=atendimentos&aba=atendimento', tema: 'escuro' })
await captura('923-A-atendente', { query: 'tela=atendimentos&aba=atendimento&perfil=atendente' })

await browser.close()
