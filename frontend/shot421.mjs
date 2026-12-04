import { chromium } from 'playwright'

// Capturas do protótipo #421 (situação do lançamento no 4R na ficha do atendimento).
// Desktop 1440x1000; celular 390x844, como as telas do helpdesk no design.md.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5621/atendimentos/2026-000391?prototype=421&captura=1'
const browser = await chromium.launch()

const desktop = { width: 1440, height: 1000 }
const celular = { width: 390, height: 844 }

async function abrir({
  variante,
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
  await page.goto(
    `${base}&variante=${variante}&situacao=${situacao}&perfil=${perfil}&tema=${tema}&pausa=${pausa}`,
    { waitUntil: 'networkidle' },
  )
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

// --- versão A: linha nos detalhes -----------------------------------------

// O topo natural da ficha, sem rolar: a linha fica depois de Encerrado em, fora da vista.
await captura('421-01-A-topo', { variante: 'A', situacao: 'lancado' })
await captura('421-02-A-erro', { variante: 'A', situacao: 'erro', rolar: true })
await captura('421-03-A-a-lancar', { variante: 'A', situacao: 'a-lancar', rolar: true })
await captura('421-04-A-celular-erro', {
  variante: 'A',
  situacao: 'erro',
  viewport: celular,
  rolar: true,
  alinhar: 'start',
})

// --- versão B: faixa no topo ----------------------------------------------

await captura('421-05-B-lancado', { variante: 'B', situacao: 'lancado' })
await captura('421-06-B-a-lancar', { variante: 'B', situacao: 'a-lancar' })
await captura('421-07-B-erro', { variante: 'B', situacao: 'erro' })
await captura('421-08-B-sem-lancamento', { variante: 'B', situacao: 'sem-lancamento' })
await captura('421-09-B-atendente', {
  variante: 'B',
  situacao: 'erro',
  perfil: 'atendente',
})
await captura('421-10-B-erro-pausado', {
  variante: 'B',
  situacao: 'erro',
  pausa: 1,
  tentar: true,
})
await captura('421-11-B-erro-escuro', { variante: 'B', situacao: 'erro', tema: 'escuro' })
await captura('421-12-B-erro-usuario', { variante: 'B', situacao: 'erro-usuario' })
await captura('421-13-B-celular-lancado', {
  variante: 'B',
  situacao: 'lancado',
  viewport: celular,
})
await captura('421-14-B-celular-a-lancar', {
  variante: 'B',
  situacao: 'a-lancar',
  viewport: celular,
})
await captura('421-15-B-celular-erro', {
  variante: 'B',
  situacao: 'erro',
  viewport: celular,
})

// --- versão C: seção no fim -----------------------------------------------

await captura('421-16-C-topo', { variante: 'C', situacao: 'lancado' })
await captura('421-17-C-erro', { variante: 'C', situacao: 'erro', rolar: true })
await captura('421-18-C-a-lancar', { variante: 'C', situacao: 'a-lancar', rolar: true })
await captura('421-19-C-celular-erro', {
  variante: 'C',
  situacao: 'erro',
  viewport: celular,
  rolar: true,
  alinhar: 'start',
})

// Depois do Tentar de novo, sem pausa: volta a A lançar na hora.
await captura('421-20-B-erro-para-a-lancar', {
  variante: 'B',
  situacao: 'erro',
  tentar: true,
})

// O cancelado também não mostra a área (só o encerrado e resolvido entra no robô).
await captura('421-21-B-cancelado', { variante: 'B', situacao: 'cancelado' })

await browser.close()
