import { chromium } from 'playwright'

// Capturas do protótipo #770 (spec #765), na versão C aprovada: Sistema legado nos três
// perfis, filtro de usuário, Lançado manualmente (#770/#771) e Lançar em lote + Andamento
// lado a lado (#773). Só desktop. Sistema legado em 1440x1400; Atendimentos em 1440x1250.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5473/?prototype=770&captura=1'
const browser = await chromium.launch()

const alturaLegado = 1400

async function abrir({ perfil = 'admin', tela = 'legado', tema = 'claro', query = '' }) {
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
  await page.goto(`${base}&perfil=${perfil}&tela=${tela}&tema=${tema}${query}`, {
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

await captura('770-01-C-atendente', { perfil: 'atendente' })
await captura('770-02-C-supervisor', { perfil: 'supervisor' })
await captura('770-03-C-admin', { perfil: 'admin' })
await captura('770-04-C-admin-filtro-ana', { perfil: 'admin', query: '&filtro=ana' })
await captura('770-05-C-admin-pausado', { perfil: 'admin', query: '&pausado=1' })
await captura('770-06-C-admin-janela-manual', { perfil: 'admin', query: '&janela=manual' })
await captura('770-07-C-admin-escuro', { perfil: 'admin', tema: 'escuro' })

await captura(
  '770-08-C-admin-manual-na-lista',
  { perfil: 'admin', query: '&janela=manual' },
  async (page) => {
    await page.getByLabel('Número no 4R (opcional)').fill('004821')
    await page.getByRole('button', { name: 'Marcar como lançado' }).click()
    await page.waitForTimeout(350)
  },
)

// --- Atendimentos -----------------------------------------------------------

await captura('770-09-C-atendimentos-admin', { perfil: 'admin', tela: 'atendimentos' })
await captura('770-10-C-atendimentos-atendente', { perfil: 'atendente', tela: 'atendimentos' })
await captura('770-11-C-atendimentos-janela-manual', {
  perfil: 'admin',
  tela: 'atendimentos',
  query: '&janela=manual',
})
await captura(
  '770-12-C-atendimentos-manual-feito',
  { perfil: 'admin', tela: 'atendimentos', query: '&janela=manual' },
  async (page) => {
    await page.getByLabel('Número no 4R (opcional)').fill('004821')
    await page.getByRole('button', { name: 'Marcar como lançado' }).click()
    await page.waitForTimeout(350)
  },
)
await captura('770-13-C-atendimentos-janela-desfazer', {
  perfil: 'admin',
  tela: 'atendimentos',
  query: '&janela=desfazer',
})
await captura('770-14-C-atendimentos-recusa', {
  perfil: 'admin',
  tela: 'atendimentos',
  query: '&recusa=1',
})

await browser.close()
