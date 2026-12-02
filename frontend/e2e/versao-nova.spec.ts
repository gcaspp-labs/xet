import { readFileSync, readdirSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { VERSION_CHECK_INTERVAL_MS } from '../src/lib/app-version'

// O app confere /version.json para saber se saiu uma versão nova (#623). O service worker não
// guarda nada, mas bloqueá-lo garante que o page.route() veja a requisição.
test.use({ serviceWorkers: 'block' })

declare global {
  interface Window {
    __versionCheckInterval?: { delay: number; run: () => void }
  }
}

const distDir = new URL('../dist/', import.meta.url)

function builtVersion(): { id: string } {
  return JSON.parse(readFileSync(new URL('version.json', distDir), 'utf8')) as { id: string }
}

// Conta as cargas do documento na mesma aba: a recarga automática incrementa o contador.
async function countLoads(page: Page) {
  await page.addInitScript(() => {
    const key = 'e2e:loads'
    sessionStorage.setItem(key, String(Number(sessionStorage.getItem(key) ?? '0') + 1))
  })
}

const loads = (page: Page) =>
  page.evaluate(() => Number(sessionStorage.getItem('e2e:loads') ?? '0'))

// Guarda só o temporizador da conferência de versão (5 minutos) em vez de esperar por ele.
async function captureVersionCheckInterval(page: Page) {
  await page.addInitScript((interval) => {
    const original = window.setInterval.bind(window)
    window.setInterval = ((handler: TimerHandler, timeout?: number, ...args: unknown[]) => {
      if (timeout === interval) {
        const run = typeof handler === 'function' ? handler : () => {}
        ;(
          window as unknown as {
            __versionCheckInterval?: { delay: number; run: () => void }
          }
        ).__versionCheckInterval = { delay: timeout, run: () => run() }
        return 0
      }
      return original(handler, timeout, ...args)
    }) as typeof window.setInterval
  }, VERSION_CHECK_INTERVAL_MS)
}

// Volta à janela como o app percebe: fica visível e recebe o foco.
async function returnToWindow(page: Page) {
  await page.evaluate(() => {
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('focus'))
  })
}

test('o build publica /version.json com o id do bundle, sem cache longo', async ({ request }) => {
  const { id } = builtVersion()
  expect(id).toMatch(/^[a-z0-9]+$/)

  const response = await request.get('/version.json')
  expect(response.ok()).toBeTruthy()
  expect(((await response.json()) as { id: string }).id).toBe(id)

  const cacheControl = response.headers()['cache-control'] ?? ''
  expect(cacheControl).toContain('no-cache')
  expect(cacheControl).not.toContain('max-age')
  expect(cacheControl).not.toContain('immutable')

  const assets = readdirSync(new URL('assets/', distDir))
  const inBundle = assets.some((name) =>
    readFileSync(new URL(`assets/${name}`, distDir), 'utf8').includes(id),
  )
  expect(inBundle).toBeTruthy()
})

test('id do servidor igual ao do bundle não recarrega ao abrir nem ao voltar à janela', async ({
  page,
}) => {
  const { id } = builtVersion()
  let requests = 0
  await page.route('**/version.json', async (route) => {
    requests++
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ id }),
    })
  })

  await countLoads(page)
  await captureVersionCheckInterval(page)
  await page.goto('/login')
  await expect.poll(() => requests).toBeGreaterThan(0)
  // Deixa a conferência da abertura terminar antes de disparar outra.
  await page.waitForTimeout(300)
  await expect.poll(() => loads(page)).toBe(1)

  await returnToWindow(page)
  await expect.poll(() => requests).toBeGreaterThan(1)
  await page.waitForTimeout(300)
  expect(await loads(page)).toBe(1)

  // A conferência periódica de 5 minutos roda a mesma checagem.
  await expect
    .poll(() => page.evaluate(() => window.__versionCheckInterval?.delay))
    .toBe(VERSION_CHECK_INTERVAL_MS)
  const before = requests
  await page.evaluate(() => window.__versionCheckInterval?.run())
  await expect.poll(() => requests).toBeGreaterThan(before)
  await page.waitForTimeout(300)
  expect(await loads(page)).toBe(1)
})

test('id diferente recarrega uma vez, sem laço de recargas', async ({ page }) => {
  const { id } = builtVersion()
  let published = id
  let requests = 0
  await page.route('**/version.json', async (route) => {
    requests++
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ id: published }),
    })
  })

  await countLoads(page)
  await page.goto('/login')
  await expect.poll(() => requests).toBeGreaterThan(0)
  await page.waitForTimeout(300)
  expect(await loads(page)).toBe(1)

  published = 'versao-nova-do-deploy'
  const before = requests
  await returnToWindow(page)
  await expect.poll(() => loads(page)).toBe(2)
  expect(await page.evaluate(() => sessionStorage.getItem('xet.app-version-reloaded'))).toBe(
    'versao-nova-do-deploy',
  )

  // Depois da recarga o servidor insiste no mesmo id: a abertura e uma nova volta à janela não
  // recarregam de novo.
  await expect.poll(() => requests).toBeGreaterThan(before)
  await page.waitForTimeout(300)
  await returnToWindow(page)
  await page.waitForTimeout(300)
  expect(await loads(page)).toBe(2)
})

test('falha na conferência não recarrega nem quebra a tela', async ({ page }) => {
  const { id } = builtVersion()
  let mode: 'ok' | 'network' | 'error' | 'invalid' | 'missing' = 'ok'
  let requests = 0
  await page.route('**/version.json', async (route) => {
    requests++
    if (mode === 'network') return route.abort('failed')
    if (mode === 'error') return route.fulfill({ status: 500, body: 'erro' })
    if (mode === 'invalid') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: 'não é json' })
    }
    if (mode === 'missing') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' })
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ id }),
    })
  })

  await countLoads(page)
  await page.goto('/login')
  await expect.poll(() => requests).toBeGreaterThan(0)
  await page.waitForTimeout(300)

  for (const next of ['network', 'error', 'invalid', 'missing'] as const) {
    const before = requests
    mode = next
    await returnToWindow(page)
    await expect.poll(() => requests, { message: next }).toBeGreaterThan(before)
    await page.waitForTimeout(300)
    expect(await loads(page), next).toBe(1)
  }

  await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible()
})
