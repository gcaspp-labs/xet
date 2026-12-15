import { chromium } from 'playwright'

// Capturas do protótipo #889 (fechar, agrupar, navegar e baixar fotos — spec #887).
// Dados fictícios. Capturas de desktop em 1440×1000; a prévia de celular usa uma moldura de 390 px.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5473/?prototype=889'
const browser = await chromium.launch()

async function abrir({ query = '', viewport = { width: 1440, height: 1000 } } = {}) {
  const ctx = await browser.newContext({
    viewport,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log('CONSOLE:', m.text())
  })
  await page.goto(`${base}${query}`, { waitUntil: 'networkidle' })
  await page.mouse.move(8, 8)
  await page.waitForTimeout(450)
  return { ctx, page }
}

async function captura(nome, { query = '', fullPage = false, viewport, preparar } = {}) {
  const { ctx, page } = await abrir({ query, viewport })
  if (preparar) await preparar(page)
  await page.waitForTimeout(250)
  await page.screenshot({ path: `${out}/${nome}.png`, fullPage })
  console.log('ok', nome)
  await ctx.close()
}

// 1–4: agrupamento no chat e exceções.
await captura('889-01-conversa', { query: '&cena=conversa&captura=1', fullPage: true })
await captura('889-02-grupos', { query: '&cena=grupos&captura=1', fullPage: true })
await captura('889-03-excecoes', { query: '&cena=excecoes&captura=1', fullPage: true })
await captura('889-04-envio', { query: '&cena=envio&captura=1', fullPage: true })

// 5: visualizador aberto na 2ª foto de 7.
await captura('889-05-visualizador', { query: '&cena=visualizador&captura=1' })

// 6: foco de teclado na pílula Baixar.
await captura('889-06-visualizador-foco-baixar', {
  query: '&cena=visualizador&captura=1',
  preparar: async (page) => {
    const pill = page.locator('[role="dialog"] a[aria-label^="Baixar "]')
    await pill.focus()
    await page.waitForTimeout(150)
  },
})

// 7: última foto (a que falhou no chat; aqui abre pela cópia local), seta direita desligada.
await captura('889-07-visualizador-ultima', {
  query: '&cena=conversa&foto=7&captura=1',
})

// 8: foto de perfil ampliada.
await captura('889-08-perfil', { query: '&cena=perfil&captura=1' })

// 9: ficha de Atendimentos (só leitura) com o mesmo agrupamento.
await captura('889-09-ficha', { query: '&cena=ficha&captura=1', fullPage: true })

// 10: ficha de Atendimentos com o visualizador aberto e Baixar.
await captura('889-10-ficha-visualizador', { query: '&cena=ficha&foto=5&captura=1' })

// 11: tema escuro no visualizador.
await captura('889-11-escuro', { query: '&cena=visualizador&tema=escuro&captura=1' })

// 12–14: prévia no celular (moldura de 390 px, capturada no desktop).
await captura('889-12-celular-conversa', {
  query: '&cena=conversa&modo=celular&moldura=celular&captura=1',
})
await captura('889-13-celular-visualizador', {
  query: '&cena=visualizador&modo=celular&moldura=celular&captura=1',
})
await captura('889-14-celular-perfil', {
  query: '&cena=perfil&modo=celular&moldura=celular&captura=1',
})

// 15: botão ⋯ de ações aparecendo ao passar o mouse em uma foto do grupo.
await captura('889-15-grupo-acoes', {
  query: '&cena=grupos&captura=1',
  fullPage: true,
  preparar: async (page) => {
    await page.locator('[data-tile="g3a"]').hover()
    await page.waitForTimeout(200)
  },
})

// 16: alto contraste no visualizador.
await captura('889-16-alto-contraste', {
  query: '&cena=visualizador&contraste=alto&captura=1',
})

// --- conferências de comportamento (sem captura) ---------------------------

{
  const { ctx, page } = await abrir({ query: '&cena=conversa' })
  // Abre o grupo de 3 fotos pela primeira foto e navega.
  await page.locator('[data-tile="fachada"] button[aria-label^="Ampliar"]').click()
  await page.waitForTimeout(250)
  let counter = await page.locator('[role="dialog"] [aria-live="polite"]').innerText()
  let pill = await page
    .locator('[role="dialog"] a[aria-label^="Baixar "]')
    .getAttribute('aria-label')
  console.log('abre em fachada:', counter, pill)
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(200)
  counter = await page.locator('[role="dialog"] [aria-live="polite"]').innerText()
  pill = await page.locator('[role="dialog"] a[aria-label^="Baixar "]').getAttribute('aria-label')
  console.log('seta direita:', counter, pill)
  // Fecha com Esc.
  await page.keyboard.press('Escape')
  await page.waitForTimeout(200)
  console.log('Esc fechou:', (await page.locator('[role="dialog"]').count()) === 0)
  // Abre pelo perfil, confere que não tem Baixar, e fecha pelo fundo escuro.
  await page.locator('button[aria-label^="Ver foto"]').click()
  await page.waitForTimeout(250)
  console.log(
    'perfil aberto sem Baixar:',
    (await page.locator('[role="dialog"]').count()) === 1,
    (await page.locator('[role="dialog"] a[download]').count()) === 0,
  )
  await page.locator('[data-testid="profile-backdrop"]').click({ position: { x: 12, y: 12 } })
  await page.waitForTimeout(250)
  console.log('fundo escuro fechou perfil:', (await page.locator('[role="dialog"]').count()) === 0)
  // Voltar do aparelho (popstate) fecha a foto ampliada.
  await page.locator('[data-tile="medidor"] button[aria-label^="Ampliar"]').click()
  await page.waitForTimeout(250)
  await page.goBack()
  await page.waitForTimeout(250)
  console.log('voltar do aparelho fechou:', (await page.locator('[role="dialog"]').count()) === 0)
  await ctx.close()
}

await browser.close()
