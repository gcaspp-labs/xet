import { chromium } from 'playwright'

// Capturas do protótipo #421 (situação do lançamento no 4R na ficha do atendimento).
// Versão B aprovada (faixa no topo da aba Detalhes). Desktop 1440x1000; celular 390x844,
// como as telas do helpdesk no design.md.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5621/atendimentos/2026-000391?prototype=421&captura=1'
const browser = await chromium.launch()

const desktop = { width: 1440, height: 1000 }
const celular = { width: 390, height: 844 }

async function abrir({
  situacao,
  perfil = 'supervisor',
  tema = 'claro',
  pausa = 0,
  viewport = desktop,
  rolar = false,
  alinhar = 'center',
  tentar = false,
}) {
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
  await page.goto(`${base}&situacao=${situacao}&perfil=${perfil}&tema=${tema}&pausa=${pausa}`, {
    waitUntil: 'networkidle',
  })
  await page.waitForTimeout(300)
  if (rolar) {
    await page
      .locator('#lancamento-bloco')
      .evaluate((el, bloco) => el.scrollIntoView({ block: bloco }), alinhar)
    await page.waitForTimeout(250)
  }
  if (tentar) {
    await page.locator('#lancamento-bloco button', { hasText: 'Tentar de novo' }).click()
    await page.waitForTimeout(250)
  }
  return { ctx, page }
}

async function captura(nome, opcoes) {
  const { ctx, page } = await abrir(opcoes)
  await page.screenshot({ path: `${out}/${nome}.png` })
  console.log('ok', nome)
  await ctx.close()
}

// Faixa no topo da aba Detalhes, sem rolar.
await captura('421-B-lancado', { situacao: 'lancado' })
await captura('421-B-a-lancar', { situacao: 'a-lancar' })
await captura('421-B-erro', { situacao: 'erro' })
await captura('421-B-erro-usuario', { situacao: 'erro-usuario' })
await captura('421-B-sem-lancamento', { situacao: 'sem-lancamento' })
await captura('421-B-atendente', { situacao: 'erro', perfil: 'atendente' })
await captura('421-B-erro-pausado', { situacao: 'erro', pausa: 1, tentar: true })
await captura('421-B-erro-escuro', { situacao: 'erro', tema: 'escuro' })

// Celular 390x844.
await captura('421-B-celular-lancado', { situacao: 'lancado', viewport: celular })
await captura('421-B-celular-a-lancar', { situacao: 'a-lancar', viewport: celular })
await captura('421-B-celular-erro', { situacao: 'erro', viewport: celular })

// Depois do Tentar de novo, sem pausa: volta a A lançar na hora.
await captura('421-B-erro-para-a-lancar', { situacao: 'erro', tentar: true })

// O cancelado também não mostra a área (só o encerrado e resolvido entra no robô).
await captura('421-B-cancelado', { situacao: 'cancelado' })

await browser.close()
