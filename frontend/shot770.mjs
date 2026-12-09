import { chromium } from 'playwright'

// Capturas do protótipo #770 (spec #765): Sistema legado nos três perfis, filtro de usuário,
// Lançado manualmente (#770/#771) e Lançar em lote + Andamento lado a lado (#773).
// Só desktop. Sistema legado em 1440x1400 (a página passa de 1000), Atendimentos em 1440x1000.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5473/?prototype=770&captura=1'
const browser = await chromium.launch()

const alturaLegado = 1400

async function abrir({
  perfil = 'admin',
  tela = 'legado',
  variant = 'A',
  tema = 'claro',
  query = '',
}) {
  const ctx = await browser.newContext({
    viewport: {
      width: 1440,
      height: tela === 'legado' ? alturaLegado : 1250,
    },
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    colorScheme: tema === 'escuro' ? 'dark' : 'light',
  })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log('CONSOLE:', m.text())
  })
  await page.goto(`${base}&perfil=${perfil}&tela=${tela}&variant=${variant}&tema=${tema}${query}`, {
    waitUntil: 'networkidle',
  })
  await page.waitForTimeout(300)
  return { ctx, page }
}

async function captura(nome, opcoes, preparar) {
  const { ctx, page } = await abrir(opcoes)
  if (preparar) await preparar(page)
  await page.screenshot({ path: `${out}/${nome}.png` })
  console.log('ok', nome)
  await ctx.close()
}

// --- Sistema legado ---------------------------------------------------------

await captura('770-01-A-atendente', { perfil: 'atendente' })
await captura('770-02-A-supervisor', { perfil: 'supervisor' })
await captura('770-03-A-admin', { perfil: 'admin' })
await captura('770-04-A-admin-filtro-ana', { perfil: 'admin', query: '&filtro=ana' })
await captura('770-05-A-admin-pausado', { perfil: 'admin', query: '&pausado=1' })
await captura('770-06-A-admin-janela-manual', { perfil: 'admin', query: '&janela=manual' })
await captura('770-07-B-admin', { perfil: 'admin', variant: 'B' })
await captura('770-08-B-supervisor-filtro-ana', {
  perfil: 'supervisor',
  variant: 'B',
  query: '&filtro=ana',
})
await captura('770-09-C-admin', { perfil: 'admin', variant: 'C' })
await captura('770-10-C-atendente', { perfil: 'atendente', variant: 'C' })
await captura('770-11-A-admin-escuro', { perfil: 'admin', tema: 'escuro' })

await captura(
  '770-18-A-admin-manual-na-lista',
  { perfil: 'admin', query: '&janela=manual' },
  async (page) => {
    await page.getByLabel('Número no 4R (opcional)').fill('004821')
    await page.getByRole('button', { name: 'Marcar como lançado' }).click()
    await page.waitForTimeout(350)
  },
)

// --- Atendimentos -----------------------------------------------------------

await captura('770-12-A-atendimentos-admin', { perfil: 'admin', tela: 'atendimentos' })
await captura('770-13-A-atendimentos-atendente', { perfil: 'atendente', tela: 'atendimentos' })
await captura('770-14-A-atendimentos-janela-manual', {
  perfil: 'admin',
  tela: 'atendimentos',
  query: '&janela=manual',
})
await captura(
  '770-15-A-atendimentos-manual-feito',
  { perfil: 'admin', tela: 'atendimentos', query: '&janela=manual' },
  async (page) => {
    await page.getByLabel('Número no 4R (opcional)').fill('004821')
    await page.getByRole('button', { name: 'Marcar como lançado' }).click()
    await page.waitForTimeout(350)
  },
)
await captura('770-16-A-atendimentos-janela-desfazer', {
  perfil: 'admin',
  tela: 'atendimentos',
  query: '&janela=desfazer',
})
await captura('770-17-A-atendimentos-recusa', {
  perfil: 'admin',
  tela: 'atendimentos',
  query: '&recusa=1',
})

await browser.close()
