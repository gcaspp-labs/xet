import { timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import type { Logger } from './log.js'

/**
 * `POST /wake`: o XET avisa que há trabalho novo. O aviso só encurta a espera
 * de um minuto do laço; se ele se perder, o robô pergunta sozinho na volta.
 * Mesmo token da API interna; sem ele, `401`.
 */
export type WakeServerOptions = {
  token: string
  onWake: () => void
  logger?: Logger
}

export const WAKE_PATH = '/wake'

export function createWakeServer(options: WakeServerOptions): Server {
  return createServer((request, response) => {
    handleWake(request, response, options)
  })
}

function handleWake(
  request: IncomingMessage,
  response: ServerResponse,
  options: WakeServerOptions,
): void {
  const path = request.url === undefined ? '' : new URL(request.url, 'http://localhost').pathname
  if (path !== WAKE_PATH) {
    respond(response, 404, { error: 'not found' })
    return
  }
  if (request.method !== 'POST') {
    response.setHeader('allow', 'POST')
    respond(response, 405, { error: 'method not allowed' })
    return
  }
  if (!hasValidToken(request.headers.authorization, options.token)) {
    respond(response, 401, { error: 'unauthorized' })
    return
  }

  options.onWake()
  options.logger?.info('wake received')
  respond(response, 202, { status: 'accepted' })
}

function respond(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { 'content-type': 'application/json' })
  response.end(JSON.stringify(body))
}

/**
 * Compara em tempo constante. O esquema `Bearer` não diferencia maiúsculas;
 * tamanhos diferentes são recusados antes, porque `timingSafeEqual` exige o
 * mesmo tamanho.
 */
export function hasValidToken(header: string | undefined, token: string): boolean {
  if (token === '') {
    return false
  }
  const prefix = 'bearer '
  if (header === undefined || header.slice(0, prefix.length).toLowerCase() !== prefix) {
    return false
  }
  const given = Buffer.from(header.slice(prefix.length), 'utf8')
  const expected = Buffer.from(token, 'utf8')
  return given.length === expected.length && timingSafeEqual(given, expected)
}

export type WaitResult = 'wake' | 'timeout' | 'aborted'

/**
 * Aviso de "tem trabalho" com a espera do laço. Um aviso que chega enquanto o
 * robô está lançando fica guardado e faz a próxima espera terminar na hora.
 */
export type WakeGate = {
  trigger(): void
  wait(timeoutMs: number, signal?: AbortSignal): Promise<WaitResult>
}

export function createWakeGate(): WakeGate {
  let pending = false
  let waiting: { finish(result: WaitResult): void } | undefined

  return {
    trigger() {
      if (waiting !== undefined) {
        const current = waiting
        waiting = undefined
        current.finish('wake')
        return
      }
      pending = true
    },
    wait(timeoutMs, signal) {
      if (signal?.aborted === true) {
        return Promise.resolve('aborted')
      }
      if (pending) {
        pending = false
        return Promise.resolve('wake')
      }

      return new Promise<WaitResult>((resolve) => {
        let settled = false
        const finish = (result: WaitResult): void => {
          if (settled) {
            return
          }
          settled = true
          clearTimeout(timer)
          signal?.removeEventListener('abort', onAbort)
          if (waiting === entry) {
            waiting = undefined
          }
          resolve(result)
        }
        const entry = { finish }
        const onAbort = (): void => {
          pending = false
          finish('aborted')
        }
        const timer = setTimeout(() => finish('timeout'), timeoutMs)
        waiting = entry
        signal?.addEventListener('abort', onAbort, { once: true })
      })
    },
  }
}
