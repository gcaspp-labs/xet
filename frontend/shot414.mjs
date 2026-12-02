import { chromium } from 'playwright'

// Capturas do protótipo #414 (campos do de-para do robô do legado nos cadastros).
// Desktop 1360x900, como as telas do helpdesk no design.md; celular 390x844.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5414'

const browser = await chromium.launch()

async function abrir(url, viewport = { width: 1360, height: 900 }) {
  const ctx = await browser.newContext({
    viewport,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    colorScheme: 'light',
  })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('PAGEERROR:', e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log('CONSOLE:', m.text())
  })
  await page.goto(`${base}${url}`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(600)
  return { ctx, page }
}

async function capturar(nome, url, viewport) {
  const { ctx, page } = await abrir(url, viewport)
  await page.screenshot({ path: `${out}/${nome}.png` })
  console.log('ok', nome)
  await ctx.close()
}

const u = (tela, extra = '') => `/orgaos?prototype=414&tela=${tela}&captura=1${extra}`
const celular = { width: 390, height: 844 }

// Lista de módulos do administrador: as duas propostas (A uma linha, B uma por campo),
// cobrindo os quatro casos (os dois, só Sistema, só Setor, nenhum).
await capturar('414-modulos-admin-A', u('modulos', '&variante=A'))
await capturar('414-modulos-admin-B', u('modulos', '&variante=B'))
await capturar('414-modulos-admin-A-escuro', u('modulos', '&variante=A&tema=escuro'))
await capturar('414-modulos-admin-A-celular', u('modulos', '&variante=A'), celular)
await capturar('414-modulos-admin-B-celular', u('modulos', '&variante=B'), celular)

// Janela do módulo, com os dois campos (Sistema e Setor no legado).
await capturar('414-modulo-janela-admin-setor', u('modulos', '&form=modulo'))

// Supervisor: sem os campos e sem a linha, mesmo com os valores gravados.
await capturar('414-modulos-supervisor-sem-linha', u('modulos', '&papel=supervisor'))

await browser.close()
