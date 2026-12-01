import { chromium } from 'playwright'

// Capturas do protótipo #573 (bloco da transcrição no balão do áudio recebido).
// Desktop 1360x900, como as telas do helpdesk no design.md.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5573'

const browser = await chromium.launch()

async function abrir(url, viewport = { width: 1360, height: 900 }, tema = 'claro') {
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
  await page.goto(`${base}${url}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  return { ctx, page }
}

const url = (tela = 'chamado', tema = 'claro') =>
  `/${tela === 'encerrado' ? 'atendimentos' : 'chamados'}?prototype=573&tela=${tela}&tema=${tema}&captura=1`

async function tela(nome, alvo, tema = 'claro') {
  const { ctx, page } = await abrir(url(alvo, tema), undefined, tema)
  if (alvo === 'encerrado') {
    await page.locator('#estado-texto').scrollIntoViewIfNeeded()
    await page.waitForTimeout(300)
  }
  await page.screenshot({ path: `${out}/${nome}.png` })
  console.log('ok', nome)
  await ctx.close()
}

async function peca(nome, seletor) {
  const { ctx, page } = await abrir(url('chamado'))
  const el = page.locator(seletor)
  await el.scrollIntoViewIfNeeded()
  await page.waitForTimeout(300)
  await el.screenshot({ path: `${out}/${nome}.png` })
  console.log('ok', nome)
  await ctx.close()
}

// Visão geral do chamado, com os estados na ordem.
await tela('573-1-chamado', 'chamado')

// Cada estado do bloco, no detalhe.
await peca('573-2-sem-transcricao-transcrever', '#estado-transcrever')
await peca('573-3-transcrevendo', '#estado-transcrevendo')
await peca('573-4-texto', '#estado-texto')
await peca('573-5-falha', '#estado-falha')
await peca('573-6-longo-demais', '#estado-longo')
await peca('573-7-enviado-sem-bloco', '#estado-enviado')
await peca('573-8-apagada', '#estado-apagada')
await peca('573-9-midia-indisponivel', '#estado-indisponivel')

// O clique: Transcrever vira Transcrevendo… na hora e o texto aparece sozinho.
{
  const { ctx, page } = await abrir(url('chamado'))
  const bolha = page.locator('#estado-transcrever')
  await bolha.scrollIntoViewIfNeeded()
  await bolha.getByRole('button', { name: 'Transcrever' }).click()
  await page.waitForTimeout(250)
  await bolha.screenshot({ path: `${out}/573-10-clique-transcrevendo.png` })
  console.log('ok 573-10-clique-transcrevendo')
  await page.waitForTimeout(2000)
  await bolha.screenshot({ path: `${out}/573-11-clique-texto.png` })
  console.log('ok 573-11-clique-texto')
  await ctx.close()
}

// O mesmo bloco no detalhe do atendimento encerrado, onde o botão também aparece.
await tela('573-12-encerrado', 'encerrado')

// Tema escuro, para conferir os tokens.
await tela('573-13-escuro', 'chamado', 'escuro')

await browser.close()
