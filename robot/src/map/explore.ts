import { mkdir, writeFile } from 'node:fs/promises'
import { createInterface } from 'node:readline/promises'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import type { Page } from 'playwright'
import { legacyPassword } from '../config.js'
import { capture, stamp, summarize } from './dump.js'

/**
 * Ferramenta de mapa da tela real do legado. Ela não lança nada: só abre a
 * tela, deixa a pessoa entrar e navegar até o Cadastro de Atendimentos e
 * despeja a estrutura da página (rótulos, tipos de campo, opções das listas)
 * num arquivo local, que fica fora do git.
 *
 * Uso:
 *   LEGACY_BASE_URL=... LEGACY_USER=... LEGACY_PASSWORD=... \
 *     npm run map -- --url "<endereço de entrada>" [--headless] [--lists]
 *
 * Sem `--headless`, o navegador abre com janela: entre, percorra
 * Movimento → Atendimentos → Técnicos, clique no "+" e volte ao terminal para
 * pressionar Enter. Com `--headless`, tenta entrar sozinha com as variáveis
 * acima; a senha pode vir de `LEGACY_PASSWORD` ou do arquivo apontado por
 * `LEGACY_PASSWORD_FILE`, que tem prioridade. Para percorrer o caminho até o
 * cadastro sem janela, use `npm run walk`.
 */

type MapOptions = {
  baseUrl: string
  user: string | undefined
  password: string | undefined
  targetUrl: string
  headless: boolean
  withOptions: boolean
  outPath: string | undefined
}

async function main(): Promise<number> {
  const options = parseOptions(process.argv.slice(2))
  if (options === undefined) {
    return 2
  }

  const browser = await chromium.launch({ headless: options.headless })
  const context = await browser.newContext({ locale: 'pt-BR', viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()

  try {
    if (options.user !== undefined && options.password !== undefined) {
      await tryLogin(page, options.baseUrl, options.user, options.password)
    } else {
      await page.goto(options.baseUrl, { waitUntil: 'domcontentloaded' })
    }

    if (!options.headless) {
      await page.goto(options.targetUrl, { waitUntil: 'domcontentloaded' }).catch(() => undefined)
      process.stdout.write(
        '\nO navegador está aberto. Entre no legado, feche o aviso de aniversariante ' +
          'se ele aparecer, percorra Movimento → Atendimentos → Técnicos, clique no "+" ' +
          'e deixe o Cadastro de Atendimentos pronto, sem preencher nem confirmar. ' +
          'Depois volte aqui e pressione Enter.\n',
      )
      await waitForEnter()
    } else if (options.targetUrl !== options.baseUrl) {
      await page.goto(options.targetUrl, { waitUntil: 'domcontentloaded' })
    }

    const dump = await capture(page, options.withOptions)
    const outPath = options.outPath ?? join('.map', `screen-${stamp()}.json`)
    await mkdir(dirname(outPath), { recursive: true }).catch(() => undefined)
    await writeFile(outPath, `${JSON.stringify(dump, null, 2)}\n`, 'utf8')

    process.stdout.write(`${summarize(dump)}\n`)
    process.stdout.write(`\nEstrutura completa (fora do git): ${outPath}\n`)
    return 0
  } finally {
    await browser.close()
  }
}

function parseOptions(args: string[]): MapOptions | undefined {
  const urlIndex = args.indexOf('--url')
  const explicitUrl = urlIndex === -1 ? undefined : args[urlIndex + 1]
  if (urlIndex !== -1 && (explicitUrl === undefined || explicitUrl.trim() === '')) {
    process.stderr.write('--url exige o endereço de entrada do legado.\n')
    return undefined
  }
  const baseUrl = (process.env.LEGACY_BASE_URL ?? '').trim() || (explicitUrl ?? '').trim()
  if (baseUrl === '') {
    process.stderr.write('Falta --url ou LEGACY_BASE_URL com o endereço de entrada do legado.\n')
    return undefined
  }
  const targetUrl = explicitUrl?.trim() || baseUrl
  const outIndex = args.indexOf('--out')
  const outPath = outIndex === -1 ? undefined : args[outIndex + 1]

  return {
    baseUrl,
    user: optionalEnv('LEGACY_USER'),
    password: legacyPassword(process.env),
    targetUrl,
    headless: args.includes('--headless'),
    withOptions: args.includes('--lists'),
    outPath,
  }
}

function optionalEnv(name: string): string | undefined {
  const value = process.env[name]
  return value === undefined || value.trim() === '' ? undefined : value
}

/** Entra com o usuário do robô quando a página de login aparece. */
async function tryLogin(page: Page, baseUrl: string, user: string, password: string): Promise<void> {
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' })
  const passwordField = page.locator('input[type="password"]').first()
  if ((await passwordField.count()) === 0) {
    return
  }
  const userField = page.locator('input[type="text"], input:not([type])').first()
  if ((await userField.count()) === 0) {
    return
  }
  await userField.fill(user)
  await passwordField.fill(password)
  const submit = page.getByRole('button', { name: /entrar|acessar|login|confirmar/i }).first()
  if ((await submit.count()) > 0) {
    await submit.click()
  } else {
    await passwordField.press('Enter')
  }
  await page.waitForTimeout(3_000)
}

async function waitForEnter(): Promise<void> {
  const readline = createInterface({ input: process.stdin, output: process.stdout })
  try {
    await readline.question('')
  } finally {
    readline.close()
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main()
}
