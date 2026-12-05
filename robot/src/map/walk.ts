import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { loadLegacyConfig, legacyPassword, ConfigError } from '../config.js'
import { createLogger } from '../log.js'
import type { Logger } from '../log.js'
import { LegacyError } from '../legacy/adapter.js'
import { enterLegacy, openRegistration, openTechniciansList } from '../legacy/navigation.js'
import type { NavigationConfig } from '../legacy/navigation.js'
import { capture, stamp, summarize } from './dump.js'
import type { Dump } from './dump.js'

/**
 * Caminhada até o Cadastro de Atendimentos: entra no legado com o usuário do
 * robô, percorre o mesmo caminho do adaptador (login, aviso do dia,
 * Movimento → Atendimentos → Técnicos, o "+") e grava a estrutura das telas
 * em `.map/`, fora do git.
 *
 * Só olha: não preenche campo, não clica em confirmar e não grava nada no
 * legado. Serve para ajustar os seletores do robô ao formato real da tela.
 *
 * Uso:
 *   LEGACY_BASE_URL=... LEGACY_USER=... LEGACY_PASSWORD=... \
 *     npm run walk -- [--headed] [--out <pasta>]
 *
 * Sem `--headed`, o Chromium roda sem janela.
 */

export type WalkStepName = 'inicio' | 'lista' | 'cadastro'

export type WalkStep = {
  step: WalkStepName
  dump: Dump
}

export type WalkOptions = {
  config: NavigationConfig
  headless?: boolean
  /** Onde gravar o resultado; padrão `.map/walk-<data>`. */
  outDir?: string
  log?: Pick<Logger, 'info' | 'error'>
}

export type WalkResult = {
  steps: WalkStep[]
  dir: string
}

export async function walkScreen(options: WalkOptions): Promise<WalkResult> {
  const dir = options.outDir ?? join('.map', `walk-${stamp()}`)
  await mkdir(dir, { recursive: true })

  const browser = await chromium.launch({ headless: options.headless ?? true })
  const context = await browser.newContext({
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    viewport: { width: 1440, height: 900 },
  })
  context.setDefaultTimeout(15_000)
  context.setDefaultNavigationTimeout(30_000)
  const page = await context.newPage()

  const steps: WalkStep[] = []
  const record = async (step: WalkStepName): Promise<void> => {
    const dump = await capture(page, true)
    steps.push({ step, dump })
    await page.screenshot({ path: join(dir, `${step}.png`), fullPage: true }).catch(() => undefined)
  }

  try {
    await enterLegacy(page, options.config, options.log)
    await record('inicio')
    await openTechniciansList(page)
    await record('lista')
    await openRegistration(page)
    await record('cadastro')

    await writeFile(
      join(dir, 'screen.json'),
      `${JSON.stringify({ capturedAt: new Date().toISOString(), steps }, null, 2)}\n`,
      'utf8',
    )
    return { steps, dir }
  } finally {
    await context.close().catch(() => undefined)
    await browser.close().catch(() => undefined)
  }
}

async function main(): Promise<number> {
  const args = process.argv.slice(2)
  if (args.includes('--help') || args.includes('-h')) {
    process.stdout.write(
      'Uso: npm run walk -- [--headed] [--out <pasta>]\n' +
        'Entra no legado, percorre o caminho até o Cadastro de Atendimentos e grava a estrutura\n' +
        'das telas em .map/ (fora do git). Não preenche nem confirma nada.\n',
    )
    return 0
  }

  const outIndex = args.indexOf('--out')
  const outDir = outIndex === -1 ? undefined : args[outIndex + 1]
  if (outIndex !== -1 && (outDir === undefined || outDir.trim() === '')) {
    process.stderr.write('--out exige uma pasta.\n')
    return 2
  }

  const logger = createLogger({
    secrets: [legacyPassword(process.env) ?? ''],
    write: (line) => process.stderr.write(`${line}\n`),
  })

  let config: NavigationConfig
  try {
    config = loadLegacyConfig(process.env)
  } catch (error) {
    if (error instanceof ConfigError) {
      process.stderr.write(`${error.message}\n`)
      return 2
    }
    throw error
  }

  try {
    const result = await walkScreen({
      config,
      headless: !args.includes('--headed'),
      ...(outDir === undefined ? {} : { outDir }),
      log: logger,
    })
    for (const { step, dump } of result.steps) {
      process.stdout.write(`\n=== ${step} ===\n${summarize(dump)}\n`)
    }
    process.stdout.write(`\nEstrutura completa e prints (fora do git): ${result.dir}\n`)
    return 0
  } catch (error) {
    if (error instanceof LegacyError) {
      process.stderr.write(`erro do legado: ${error.fieldMessage ?? error.code}\n`)
      return 1
    }
    logger.error('walk failed', { error })
    process.stderr.write('erro inesperado; veja o log\n')
    return 3
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main()
}
