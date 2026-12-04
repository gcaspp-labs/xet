import { readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { parseLaunchData, LaunchDataError } from './launch-data.js'
import { LegacyError, type LegacyAdapter } from './legacy/adapter.js'
import { loadLegacyConfig, legacyPassword, ConfigError } from './config.js'
import { createLogger, type Logger } from './log.js'
import { FourRAdapter } from './legacy/fourr.js'

export type CliIO = {
  stdout(text: string): void
  stderr(text: string): void
  env: NodeJS.ProcessEnv
}

export type AdapterFactory = (env: NodeJS.ProcessEnv, logger: Logger) => LegacyAdapter

export const defaultAdapterFactory: AdapterFactory = (env, logger) => {
  const config = loadLegacyConfig(env)
  return new FourRAdapter(config, logger, { headless: env.LEGACY_HEADLESS !== 'false' })
}

const USAGE = `Uso:
  npm run launch -- --data <arquivo.json>   lança um atendimento e imprime o número do legado
  npm run find -- --protocol <protocolo>    procura o lançamento pelo protocolo do XET

Credenciais e endereço vêm só de LEGACY_BASE_URL, LEGACY_USER e LEGACY_PASSWORD; a
senha também pode vir do arquivo apontado por LEGACY_PASSWORD_FILE, que tem prioridade.
Saída: JSON no stdout. Código de saída: 0 sucesso, 1 erro do legado, 2 entrada ou configuração inválida, 3 erro inesperado.
`

/**
 * Entrada da linha de comando. Devolve o código de saída e escreve só JSON no
 * stdout; logs e erros vão para o stderr. Recebe as dependências para os
 * testes usarem o adaptador falso, sem navegador e sem legado.
 */
export async function main(
  argv: string[],
  io: CliIO,
  deps: { createAdapter?: AdapterFactory } = {},
): Promise<number> {
  const createAdapter = deps.createAdapter ?? defaultAdapterFactory
  const [command, ...args] = argv

  if (command === undefined || command === '--help' || command === '-h') {
    io.stdout(USAGE)
    return command === undefined ? 2 : 0
  }

  const logger = createLogger({
    secrets: [legacyPassword(io.env) ?? ''],
    write: (line) => io.stderr(line),
  })

  let adapter: LegacyAdapter | undefined
  try {
    switch (command) {
      case 'launch': {
        const dataPath = valueOf(args, '--data')
        if (dataPath === undefined) {
          throw new UsageError('launch exige --data <arquivo.json>')
        }
        const data = parseLaunchData(await readJson(dataPath))
        adapter = createAdapter(io.env, logger)
        logger.info('launch started', { protocol: data.protocol })
        const result = await adapter.launch(data)
        io.stdout(JSON.stringify({ legacyNumber: result.legacyNumber }))
        return 0
      }
      case 'find': {
        const protocol = valueOf(args, '--protocol')
        if (protocol === undefined || protocol.trim() === '') {
          throw new UsageError('find exige --protocol <protocolo>')
        }
        adapter = createAdapter(io.env, logger)
        logger.info('find started', { protocol })
        const result = await adapter.find(protocol)
        io.stdout(JSON.stringify({ legacyNumber: result === null ? null : result.legacyNumber }))
        return 0
      }
      default:
        throw new UsageError(`comando desconhecido: ${command}`)
    }
  } catch (error) {
    if (error instanceof UsageError || error instanceof ConfigError || error instanceof LaunchDataError) {
      io.stderr(JSON.stringify({ error: 'invalidInput', message: error.message }))
      return 2
    }
    if (error instanceof LegacyError) {
      const message = error.fieldMessage ?? error.code
      io.stderr(JSON.stringify({ error: error.code, message }))
      return 1
    }
    logger.error('unexpected failure', { error })
    io.stderr(JSON.stringify({ error: 'unexpected', message: 'erro inesperado; veja o log' }))
    return 3
  } finally {
    await adapter?.close?.()
  }
}

class UsageError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'UsageError'
  }
}

function valueOf(args: string[], name: string): string | undefined {
  const index = args.indexOf(name)
  if (index === -1) {
    return undefined
  }
  return args[index + 1]
}

async function readJson(path: string): Promise<unknown> {
  let text: string
  try {
    text = await readFile(path, 'utf8')
  } catch {
    throw new LaunchDataError(`não foi possível ler o arquivo de dados: ${path}`)
  }
  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new LaunchDataError(`o arquivo de dados não é JSON válido: ${path}`)
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const code = await main(process.argv.slice(2), {
    stdout: (text) => process.stdout.write(text.endsWith('\n') ? text : `${text}\n`),
    stderr: (text) => process.stderr.write(text.endsWith('\n') ? text : `${text}\n`),
    env: process.env,
  })
  process.exitCode = code
}
