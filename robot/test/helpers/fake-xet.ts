import { createServer } from 'node:http'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import type { LaunchData } from '../../src/legacy/adapter.js'

/**
 * Limite só para o teste falhar em vez de travar se o cliente não abortar a
 * devolução segurada. A ordem abortar → servidor percebe a queda → liberar é
 * garantida pelo evento de fechamento da conexão, não por este tempo.
 */
const ABORT_RELEASE_TIMEOUT_MS = 2000

/**
 * XET falso dos testes: um servidor HTTP local com as duas rotas internas.
 * Nenhuma rede de verdade e nenhum legado; o próprio teste é o XET, como a
 * spec pede. `reportFailures` derruba as próximas devoluções para exercitar a
 * insistência do robô.
 */
export type FakeClaim = {
  claimId: string
  data: LaunchData
}

export type FakeXetOptions = {
  claims?: FakeClaim[]
  token?: string
  /** Quantas devoluções responder 503 antes de aceitar. */
  reportFailures?: number
  /**
   * Quantas devoluções derrubar a conexão sem responder, para simular falha de
   * rede (o cliente não recebe status HTTP nenhum).
   */
  reportNetworkFailures?: number
  /** Responde este status a toda devolução e não a registra (ex.: 409). */
  reportStatus?: number
  /** Quantas perguntas responder 200 com uma reserva fora do contrato (#417). */
  malformedNext?: number
  /**
   * Segura a primeira devolução até `releaseAfterAbort()`, para o teste abortar
   * o pedido em voo. As seguintes passam direto. `releaseAfterAbort()` só pode
   * ser chamado depois que o cliente abortou: ela espera a conexão cair.
   */
  holdFirstReport?: boolean
}

export class FakeXetServer {
  claims: FakeClaim[]
  results: Record<string, unknown>[] = []
  nextCalls = 0
  reportCalls = 0
  reportFailures: number
  reportNetworkFailures: number
  readonly reportStatus: number | undefined
  malformedNext: number
  readonly events: string[] = []
  readonly authHeaders: (string | undefined)[] = []

  private readonly token: string
  private readonly server: Server
  private baseUrl = ''
  private reportGate: Promise<void> | null
  private openReportGate: (() => void) | null = null
  /**
   * Resolve quando a conexão da devolução segurada fecha (o cliente abortou).
   * `releaseAfterAbort()` espera por ela para liberar só depois que o servidor
   * viu a queda; assim a devolução segurada nunca é gravada depois do abandono.
   */
  private heldReportClosed: Promise<void> | null = null
  /**
   * Erros inesperados do handler (corpo malformado, falha de leitura que não é
   * queda de conexão). O teste falha pela conexão derrubada; isto fica aqui
   * para o diagnóstico.
   */
  readonly handlerErrors: unknown[] = []

  constructor(options: FakeXetOptions = {}) {
    this.claims = [...(options.claims ?? [])]
    this.token = options.token ?? 'test-token'
    this.reportFailures = options.reportFailures ?? 0
    this.reportNetworkFailures = options.reportNetworkFailures ?? 0
    this.reportStatus = options.reportStatus
    this.malformedNext = options.malformedNext ?? 0
    this.reportGate =
      options.holdFirstReport === true
        ? new Promise<void>((resolve) => {
            this.openReportGate = resolve
          })
        : null
    this.server = createServer((request, response) => {
      void this.handle(request, response).catch((error: unknown) => {
        // Só cai aqui o que não é queda de conexão (o handler ignora a queda
        // antes do corpo terminar). Guarda o erro e derruba o socket para o
        // teste falhar em vez de esconder corpo malformado.
        this.handlerErrors.push(error)
        response.destroy(error instanceof Error ? error : undefined)
      })
    })
  }

  /**
   * Libera a primeira devolução segurada por `holdFirstReport`.
   *
   * Pré-condição: o cliente já abortou o pedido segurado. A função espera a
   * conexão fechar antes de liberar, garantindo a ordem abortar → servidor
   * percebe a queda → liberar, sem sleep de folga. Chamada fora dessa
   * pré-condição, falha rapidamente com mensagem clara (em vez de pendurar até
   * o timeout do teste).
   */
  async releaseAfterAbort(): Promise<void> {
    const open = this.openReportGate
    if (open === null) {
      throw new Error(
        'releaseAfterAbort() exige uma devolução segurada em voo (holdFirstReport); ' +
          'nenhuma estava aguardando liberação',
      )
    }
    const closed = this.heldReportClosed
    if (closed === null) {
      throw new Error(
        'releaseAfterAbort() foi chamado antes de a devolução segurada chegar ao servidor',
      )
    }
    // Com a devolução segurada, 'close' do response só vem quando a conexão
    // cai (o response normal termina em `respond`). O limite existe para não
    // pendurar o teste se o cliente não abortou.
    let timer: ReturnType<typeof setTimeout> | undefined = undefined
    try {
      await Promise.race([
        closed,
        new Promise<never>((_resolve, reject) => {
          timer = setTimeout(() => {
            reject(
              new Error(
                'releaseAfterAbort() espera a conexão da devolução segurada fechar, ' +
                  'mas o cliente não abortou o pedido',
              ),
            )
          }, ABORT_RELEASE_TIMEOUT_MS)
        }),
      ])
    } finally {
      if (timer !== undefined) {
        clearTimeout(timer)
      }
    }
    this.openReportGate = null
    open()
  }

  get url(): string {
    return this.baseUrl
  }

  async start(): Promise<void> {
    await new Promise<void>((resolve) => {
      this.server.listen(0, '127.0.0.1', resolve)
    })
    const address = this.server.address()
    if (typeof address !== 'object' || address === null) {
      throw new Error('o XET falso não abriu a porta')
    }
    this.baseUrl = `http://127.0.0.1:${address.port}`
  }

  async close(): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      this.server.close((error) => (error === undefined ? resolve() : reject(error)))
    })
  }

  private async handle(request: IncomingMessage, response: ServerResponse): Promise<void> {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname
    this.authHeaders.push(request.headers.authorization)

    if (request.headers.authorization !== `Bearer ${this.token}`) {
      respond(response, 401, { error: 'unauthorized' })
      return
    }

    if (request.method === 'POST' && path === '/internal/legacy/next') {
      this.nextCalls += 1
      this.events.push('next')
      if (this.malformedNext > 0) {
        this.malformedNext -= 1
        this.events.push('claim malformed')
        respond(response, 200, { claimId: 'malformed' })
        return
      }
      const claim = this.claims.shift()
      if (claim === undefined) {
        response.writeHead(204)
        response.end()
        return
      }
      this.events.push(`claim ${claim.claimId}`)
      respond(response, 200, { claimId: claim.claimId, ...claim.data })
      return
    }

    if (request.method === 'POST' && path === '/internal/legacy/results') {
      this.reportCalls += 1
      const gate = this.reportGate
      if (gate !== null) {
        this.reportGate = null
        // Registra o fechamento da conexão antes de esperar o corpo ou a
        // liberação: com o response segurado, 'close' só vem quando a conexão
        // cai (o 'close' do IncomingMessage não vem depois que o corpo
        // terminou de ser lido). É o sinal de que o cliente abortou.
        this.heldReportClosed = new Promise<void>((resolve) => {
          if (request.destroyed || response.destroyed) {
            resolve()
            return
          }
          response.once('close', () => resolve())
        })
      }
      let body: string
      try {
        body = await readBody(request)
      } catch (error) {
        // Só a queda da conexão justifica desistir da devolução: o cliente
        // abortou antes de mandar o corpo inteiro. Qualquer outro erro é
        // relançado para não esconder corpo malformado em testes futuros.
        if (request.destroyed || response.destroyed || isConnectionAbort(error)) {
          return
        }
        throw error
      }
      if (gate !== null) {
        await gate
        // O cliente abortou o pedido enquanto ele estava seguro: não há para
        // quem responder e o resultado não conta como devolvido.
        if (request.destroyed || response.destroyed) {
          return
        }
      }
      if (this.reportNetworkFailures > 0) {
        this.reportNetworkFailures -= 1
        this.events.push('report network failure')
        // Derruba a conexão sem responder: do lado do cliente é falha de rede,
        // não recusa HTTP, e o laço tem que insistir.
        response.destroy()
        return
      }
      if (this.reportStatus !== undefined) {
        respond(response, this.reportStatus, { error: 'rejected' })
        return
      }
      if (this.reportFailures > 0) {
        this.reportFailures -= 1
        this.events.push('report failed')
        respond(response, 503, { error: 'unavailable' })
        return
      }
      this.results.push(JSON.parse(body) as Record<string, unknown>)
      this.events.push('report ok')
      respond(response, 200, { status: 'ok' })
      return
    }

    respond(response, 404, { error: 'not found' })
  }
}

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = []
  for await (const chunk of request) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

/** Códigos com que o Node sinaliza a queda da conexão no meio do corpo. */
const CONNECTION_ABORT_CODES = new Set([
  'ECONNRESET',
  'ERR_STREAM_PREMATURE_CLOSE',
  'EPIPE',
  'ABORT_ERR',
])

/** Erro que o Node dá quando o cliente derruba a conexão no meio do corpo. */
function isConnectionAbort(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false
  }
  const { code } = error as { code?: unknown }
  return typeof code === 'string' && CONNECTION_ABORT_CODES.has(code)
}

function respond(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { 'content-type': 'application/json' })
  response.end(JSON.stringify(body))
}
