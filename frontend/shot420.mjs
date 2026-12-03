import { chromium } from 'playwright'

// Capturas do protótipo #420 (Configurações › Sistema legado: lote, andamento e erros).
// Desktop 1360 de largura, com altura suficiente para a página inteira; celular 390x844,
// com uma segunda captura rolada até o andamento e os erros. Tema escuro em &tema=escuro.
const out = process.argv[2] ?? '../prototype-captures'
const base = 'http://localhost:5420'

const browser = await chromium.launch()

async function abrir(url, viewport) {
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

async function capturar(nome, url, viewport, rolar = 0) {
  const { ctx, page } = await abrir(url, viewport)
  if (rolar) {
    await page.evaluate((topo) => {
      const main = document.querySelector('main')
      if (main) {
        main.scrollTop = topo
      }
    }, rolar)
    await page.waitForTimeout(300)
  }
  await page.screenshot({ path: `${out}/${nome}.png` })
  console.log('ok', nome)
  await ctx.close()
}

const u = (extra = '') => `/admin/legado?prototype=420&captura=1${extra}`
const celular = { width: 390, height: 844 }
// Alturas medidas em main.scrollHeight + a barra do app (56px), com folga.
const alto = { width: 1360, height: 1400 }
const muitoAlto = { width: 1360, height: 1480 }
const medio = { width: 1360, height: 1180 }
const baixo = { width: 1360, height: 1120 }
const estreito = { width: 1360, height: 920 }
const pausa = { width: 1360, height: 1260 }
const janela = { width: 1360, height: 1000 }

// Variante A: seções empilhadas (automático, lote, andamento, erros).
await capturar('420-A-inicial', u('&variante=A&estado=ocioso'), medio)
await capturar('420-A-contagem', u('&variante=A&estado=ocioso&data=2026-12-01'), medio)
await capturar('420-A-andamento', u('&variante=A&estado=andamento&data=2026-12-01'), alto)
await capturar(
  '420-A-andamento-escuro',
  u('&variante=A&estado=andamento&data=2026-12-01&tema=escuro'),
  alto,
)
await capturar(
  '420-A-andamento-celular',
  u('&variante=A&estado=andamento&data=2026-12-01'),
  celular,
)
await capturar(
  '420-A-andamento-celular-baixo',
  u('&variante=A&estado=andamento&data=2026-12-01'),
  celular,
  610,
)
await capturar(
  '420-A-erros-celular',
  u('&variante=A&estado=andamento&data=2026-12-01'),
  celular,
  900,
)

// Variante B: lote e andamento lado a lado, erros embaixo.
await capturar('420-B-contagem', u('&variante=B&estado=ocioso&data=2026-12-01'), estreito)
await capturar('420-B-andamento', u('&variante=B&estado=andamento&data=2026-12-01'), baixo)
await capturar(
  '420-B-andamento-escuro',
  u('&variante=B&estado=andamento&data=2026-12-01&tema=escuro'),
  baixo,
)
await capturar(
  '420-B-andamento-celular',
  u('&variante=B&estado=andamento&data=2026-12-01'),
  celular,
)
await capturar(
  '420-B-andamento-celular-baixo',
  u('&variante=B&estado=andamento&data=2026-12-01'),
  celular,
  450,
)
await capturar(
  '420-B-erros-celular',
  u('&variante=B&estado=andamento&data=2026-12-01'),
  celular,
  800,
)

// Estados: concluído, sem erros, carregando, nada a lançar e erro de rede.
await capturar('420-A-concluido', u('&variante=A&estado=concluido&data=2026-12-01'), alto)
await capturar('420-A-sem-erros', u('&variante=A&estado=limpo&data=2026-12-01'), alto)
await capturar('420-A-carregando', u('&variante=A&estado=carregando'), alto)
await capturar('420-A-vazio', u('&variante=A&estado=vazio&data=2026-12-03'), medio)
await capturar('420-A-erro-rede', u('&variante=A&estado=erro-rede&data=2026-12-01'), muitoAlto)

// Confirmação do lote, com a contagem.
await capturar(
  '420-A-confirmacao',
  u('&variante=A&estado=ocioso&data=2026-12-01&confirma=1'),
  janela,
)

// Pausa (#422): alerta no topo, automático desligado e Retomar lançamentos.
await capturar('420-A-pausa', u('&variante=A&estado=ocioso&data=2026-12-01&pausa=1'), pausa)
await capturar(
  '420-A-pausa-celular',
  u('&variante=A&estado=ocioso&data=2026-12-01&pausa=1'),
  celular,
)

// Item no menu Configurações, ao lado de Usuários.
await capturar(
  '420-menu-configuracoes',
  u('&variante=A&estado=ocioso&data=2026-12-01&menu=1'),
  janela,
)

await browser.close()
