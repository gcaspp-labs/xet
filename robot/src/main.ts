import { pathToFileURL } from 'node:url'
import { ConfigError, loadRobotConfig, type RobotConfig } from './config.js'
import { FourRAdapter } from './legacy/fourr.js'
import type { LegacyAdapter } from './legacy/adapter.js'
import { createLogger, type Logger } from './log.js'
import { runRobotLoop } from './loop.js'
import { createWakeGate, createWakeServer } from './wake.js'
import { XetClient } from './xet/client.js'

/**
 * Entrada do processo de longa duração: sobe o `POST /wake`, monta o adaptador
 * real e o cliente do XET e entra no laço. A senha do legado (do arquivo do
 * Docker secret ou, localmente, do ambiente) e o token nunca entram no log: o
 * logger troca os dois por `***` se algum dia aparecerem.
 */
export type StartDeps = {
  createAdapter?: (config: RobotConfig, logger: Logger) => LegacyAdapter
  /** Porta `0` no teste: o sistema escolhe uma livre. */
  port?: number
  signal?: AbortSignal
}

export type Started = {
  port: number
  stop(): Promise<void>
}

export async function start(
  env: NodeJS.ProcessEnv = process.env,
  deps: StartDeps = {},
): Promise<Started> {
  const config = loadRobotConfig(env)
  const logger = createLogger({ secrets: [config.legacy.password, config.robotToken] })
  const adapter =
    deps.createAdapter?.(config, logger) ??
    new FourRAdapter(config.legacy, logger, { headless: env.LEGACY_HEADLESS !== 'false' })

  const controller = new AbortController()
  deps.signal?.addEventListener('abort', () => controller.abort(), { once: true })

  const wake = createWakeGate()
  const server = createWakeServer({
    token: config.robotToken,
    onWake: () => wake.trigger(),
    logger,
  })

  await new Promise<void>((resolve, reject) => {
    const onError = (error: Error): void => {
      server.removeListener('error', onError)
      reject(error)
    }
    server.once('error', onError)
    server.listen(deps.port ?? config.port, () => {
      server.removeListener('error', onError)
      resolve()
    })
  })

  const address = server.address()
  const port = typeof address === 'object' && address !== null ? address.port : config.port
  logger.info('robot listening', { port })

  const client = new XetClient({ baseUrl: config.xetBaseUrl, token: config.robotToken })
  const loop = runRobotLoop({ client, adapter, logger, wake, signal: controller.signal })

  let stopping: Promise<void> | undefined
  return {
    port,
    stop() {
      stopping ??= (async () => {
        controller.abort()
        await loop
        await new Promise<void>((resolve, reject) => {
          server.close((error) => (error === undefined ? resolve() : reject(error)))
        })
        await adapter.close?.()
      })()
      return stopping
    },
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const started = await start()
    await new Promise<void>((resolve, reject) => {
      const shutdown = (): void => {
        started.stop().then(resolve, reject)
      }
      process.once('SIGINT', shutdown)
      process.once('SIGTERM', shutdown)
    })
  } catch (error) {
    if (error instanceof ConfigError) {
      process.stderr.write(
        `${JSON.stringify({ error: 'invalidConfig', message: error.message })}\n`,
      )
      process.exitCode = 2
    } else {
      process.stderr.write(
        `${JSON.stringify({ error: 'unexpected', message: error instanceof Error ? error.message : String(error) })}\n`,
      )
      process.exitCode = 3
    }
  }
}
