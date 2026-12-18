import type { LaunchData } from '../legacy/adapter.js'

/**
 * Cliente da API interna do XET: reservar o próximo lançamento e devolver o
 * resultado. O robô não guarda fila nem dado; quem manda é o XET.
 *
 * Contrato (issue #417), sempre com `Authorization: Bearer <token>`:
 *
 * - `POST {XET_INTERNAL_URL}/internal/legacy/next` responde `200` com
 *   `{claimId, protocol, finishedAt, contactName, clientCode, sector, user,
 *   system, classification, request, solution}` ou `204` quando não há nada a fazer.
 * - `POST {XET_INTERNAL_URL}/internal/legacy/results` recebe
 *   `{claimId, outcome: "launched", legacyNumber}` ou
 *   `{claimId, outcome: "failed", errorKind, errorReason}`. O `errorKind` usa
 *   o vocabulário do banco (`unavailable`, `login_refused`,
 *   `screen_unrecognized`, `field_refused`, `unknown_result`), o mesmo de
 *   `legacy_launch_error`.
 *
 * Na devolução do resultado, qualquer 4xx — inclusive o 408 (Request Timeout)
 * — é recusa definitiva: repetir a mesma devolução não mudaria a resposta. Só
 * 5xx e falha de rede são passageiros e o robô insiste.
 *
 * O token e o endereço vêm só do ambiente; nenhum dos dois aparece em log,
 * mensagem de erro ou corpo de resposta.
 */

export type ClaimId = string | number

export type Claim = {
  claimId: ClaimId
  data: LaunchData
}

/** Os valores de `legacy_launch_error` que o robô devolve. */
export type LaunchErrorKind =
  'unavailable' | 'login_refused' | 'screen_unrecognized' | 'field_refused' | 'unknown_result'

export type LaunchReport =
  | { claimId: ClaimId; outcome: 'launched'; legacyNumber: string }
  | {
      claimId: ClaimId
      outcome: 'failed'
      errorKind: LaunchErrorKind
      errorReason: string
    }

export class XetError extends Error {
  /** Status HTTP quando o XET respondeu; `undefined` em falha de rede. */
  readonly status: number | undefined

  constructor(message: string, options: { status?: number; cause?: unknown } = {}) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause })
    this.name = 'XetError'
    this.status = options.status
  }
}

/**
 * O XET respondeu, mas o corpo não bate com o contrato do #417 (reserva sem
 * campo, `claimId` ausente ou resposta que não é JSON). É diferente de "XET
 * indisponível": o endereço e o token funcionaram; quem devolveu errado foi o
 * outro lado.
 */
export class XetContractError extends XetError {
  constructor(message: string) {
    super(message)
    this.name = 'XetContractError'
  }
}

/**
 * O XET recusou o resultado com um 4xx (reserva repetida, vencida ou de outro
 * pedido, token errado, pedido inválido): insistir com a mesma devolução não
 * muda a resposta.
 */
export class XetResultRejected extends XetError {
  constructor(status: number) {
    super(`o XET recusou o resultado (${status})`, { status })
    this.name = 'XetResultRejected'
  }
}

export type XetClientOptions = {
  baseUrl: string
  token: string
  /** Injetável no teste; por padrão, o `fetch` global. */
  fetch?: typeof fetch
  /** Limite de cada pedido; estourado, vira falha de rede e o laço tenta de novo. */
  timeoutMs?: number
}

const NEXT_PATH = '/internal/legacy/next'
const RESULTS_PATH = '/internal/legacy/results'
const DEFAULT_TIMEOUT_MS = 15_000

export class XetClient {
  private readonly baseUrl: string
  private readonly token: string
  private readonly fetch: typeof fetch
  private readonly timeoutMs: number

  constructor(options: XetClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '')
    this.token = options.token
    this.fetch = options.fetch ?? globalThis.fetch
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  }

  /** Reserva o próximo lançamento; `null` quando não há nada a fazer (`204`). */
  async next(signal?: AbortSignal): Promise<Claim | null> {
    const response = await this.request(NEXT_PATH, undefined, signal)
    if (response.status === 204) {
      return null
    }
    if (response.status !== 200) {
      throw new XetError(`o XET respondeu ${response.status} ao reservar`, {
        status: response.status,
      })
    }
    return parseClaim(await readJson(response))
  }

  /**
   * Devolve o resultado da reserva. Qualquer 4xx (inclusive o 408) vira
   * `XetResultRejected`, sem nova tentativa; 5xx e falha de rede continuam
   * `XetError`, para o laço insistir.
   */
  async report(report: LaunchReport, signal?: AbortSignal): Promise<void> {
    const response = await this.request(RESULTS_PATH, report, signal)
    if (response.status >= 400 && response.status < 500) {
      throw new XetResultRejected(response.status)
    }
    if (response.status !== 200 && response.status !== 204) {
      throw new XetError(`o XET respondeu ${response.status} ao receber o resultado`, {
        status: response.status,
      })
    }
  }

  private async request(
    path: string,
    body: unknown,
    signal: AbortSignal | undefined,
  ): Promise<Response> {
    const timeout = AbortSignal.timeout(this.timeoutMs)
    const requestSignal = signal === undefined ? timeout : AbortSignal.any([signal, timeout])
    try {
      return await this.fetch(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${this.token}`,
          accept: 'application/json',
          ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: requestSignal,
      })
    } catch (error) {
      throw new XetError('não foi possível falar com o XET', { cause: error })
    }
  }
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return (await response.json()) as unknown
  } catch {
    throw new XetContractError('o XET devolveu uma resposta que não é JSON')
  }
}

/** Valida o corpo do `next`; a reserva sem os campos neutros é erro de contrato. */
export function parseClaim(body: unknown): Claim {
  if (!isRecord(body)) {
    throw new XetContractError('o XET devolveu uma reserva que não é um objeto')
  }

  const { claimId } = body
  if (typeof claimId !== 'string' && !(typeof claimId === 'number' && Number.isFinite(claimId))) {
    throw new XetContractError('o XET devolveu uma reserva sem claimId')
  }

  const data = {
    protocol: textField(body, 'protocol'),
    finishedAt: textField(body, 'finishedAt'),
    contactName: textField(body, 'contactName'),
    clientCode: textField(body, 'clientCode'),
    sector: textField(body, 'sector'),
    user: textField(body, 'user'),
    system: textField(body, 'system'),
    classification: textFieldAllowingEmpty(body, 'classification'),
    request: textField(body, 'request'),
    solution: textField(body, 'solution'),
  }

  return { claimId, data }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function textField(record: Record<string, unknown>, name: string): string {
  const value = record[name]
  if (typeof value !== 'string' || value.trim() === '') {
    throw new XetContractError(`o XET devolveu uma reserva sem o campo "${name}"`)
  }
  return value
}

/** Campo de texto que o XET pode mandar vazio (ex.: chamado sem classificação). */
function textFieldAllowingEmpty(record: Record<string, unknown>, name: string): string {
  const value = record[name]
  if (typeof value !== 'string') {
    throw new XetContractError(`o XET devolveu uma reserva sem o campo "${name}"`)
  }
  return value
}
