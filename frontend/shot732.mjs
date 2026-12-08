import { chromium } from 'playwright'

// Capturas do protótipo #732 (Mesclar em encerrado no menu ⋯ do chamado em atendimento).
// Só desktop, 1440x1000.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5473/?prototype=732&captura=1'
const browser = await chromium.launch()

const desktop = { width: 1440, height: 1000 }

async function abrir({ situacao, tema = 'claro' }) {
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
  await page.goto(`${base}&situacao=${situacao}&tema=${tema}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(300)
  return { ctx, page }
}

async function foto(page, nome) {
  await page.screenshot({ path: `${out}/${nome}.png` })
  console.log('ok', nome)
}

async function captura(nome, opcoes, preparar) {
  const { ctx, page } = await abrir(opcoes)
  if (preparar) await preparar(page)
  await foto(page, nome)
  await ctx.close()
}

const abrirMenu = async (page) => {
  await page.getByRole('button', { name: 'Mais ações' }).click()
  await page.waitForTimeout(250)
}

// 01 — cabeçalho sem o botão antigo, com Encerrar e ⋯.
await captura('732-01-cabecalho-sem-botao', { situacao: 'com-retomar' })

// 02 — menu aberto com Retomar chamado visível.
await captura('732-02-menu-com-retomar', { situacao: 'com-retomar' }, abrirMenu)

// 03 — menu aberto sem Retomar chamado: Mesclar em encerrado é o primeiro item.
await captura('732-03-menu-sem-retomar', { situacao: 'sem-retomar' }, abrirMenu)

// 04 — Mesclar em encerrado como única ação: o ⋯ aparece com ela.
await captura('732-04-menu-so-mesclar', { situacao: 'so-mesclar' }, abrirMenu)

// 05 — quem não é o responsável continua sem ver a ação.
await captura('732-05-menu-sem-permissao', { situacao: 'sem-permissao' }, abrirMenu)

// 06 — a mesma janela abre pelo item do menu.
await captura('732-06-janela-pelo-menu', { situacao: 'com-retomar' }, async (page) => {
  await abrirMenu(page)
  await page.getByRole('menuitem', { name: 'Mesclar em encerrado' }).click()
  await page.waitForTimeout(300)
})

// 07 — o passo seguinte da mesma janela (Editar a resolução?).
await captura('732-07-janela-editar-resolucao', { situacao: 'com-retomar' }, async (page) => {
  await abrirMenu(page)
  await page.getByRole('menuitem', { name: 'Mesclar em encerrado' }).click()
  await page.waitForTimeout(300)
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.waitForTimeout(300)
})

// 08 — tema escuro do menu com Retomar.
await captura('732-08-menu-com-retomar-escuro', { situacao: 'com-retomar', tema: 'escuro' }, abrirMenu)

await browser.close()
