import { isLegacyError, type LegacyAdapter, type LegacyErrorCode } from './legacy/adapter.js'
import type { Logger } from './log.js'
import {
  XetContractError,
  XetResultRejected,
  type Claim,
  type ClaimId,
  type LaunchErrorKind,
  type LaunchReport,
  type XetClient,
} from './xet/client.js'
import type { WakeGate } from './wake.js'

/**
 * O laço de trabalho do robô: pergunta ao XET o que fazer, lança um atendimento
 * por vez e devolve o resultado. Não guarda fila nem dado.
 *
 * - Sem trabalho (`204`), espera um minuto; `POST /wake` encurta a espera.
 * - Antes de lançar, **procura** o protocolo no legado: um atendimento lançado à
 *   mão ou que caiu depois de confirmar já tem número e não é lançado de novo.
 * - Um lançamento por vez, sempre; o próximo só começa depois do resultado.
 * - Se a devolução do resultado falhar por rede, insiste enquanto o processo
 *   viver. Se o processo cair, o XET vence a reserva e a próxima tentativa
 *   procura antes de lançar.
 */

export const POLL_INTERVAL_MS = 60_000
export const REPORT_RETRY_MS = 5_000

/**
 * O passo de reserva quando a falha não é de uma tela (o XET fora do ar, a
 * devolução do resultado) ou o adaptador não sabe dizer onde parou. Toda linha
 * de erro do robô leva `step` preenchido.
 */
const UNKNOWN_STEP = 'desconhecido'

type Client = Pick<XetClient, 'next' | 'report'>

export type RobotLoopOptions = {
  client: Client
  adapter: LegacyAdapter
  logger: Logger
  wake: WakeGate
  /** Encerra o laço quando disparado (o `main` liga em SIGINT/SIGTERM). */
  signal?: AbortSignal | undefined
  /** Espera sem trabalho; o padrão é um minuto. */
  pollIntervalMs?: number
  /** Espera entre tentativas de devolver o resultado. */
  reportRetryMs?: number
  /** Espera quando o XET não responde; o padrão é a mesma da pergunta. */
  xetRetryMs?: number
}

export async function runRobotLoop(options: RobotLoopOptions): Promise<void> {
  const { client, adapter, logger, wake, signal } = options
  const pollIntervalMs = options.pollIntervalMs ?? POLL_INTERVAL_MS
  const reportRetryMs = options.reportRetryMs ?? REPORT_RETRY_MS
  const xetRetryMs = options.xetRetryMs ?? pollIntervalMs

  while (!aborted(signal)) {
    let claim: Claim | null
    try {
      claim = await client.next(signal)
    } catch (error) {
      if (aborted(signal)) {
        break
      }
      if (error instanceof XetContractError) {
        // O endereço e o token funcionaram; a reserva é que veio fora do
        // contrato do #417. Espera como no XET fora do ar, mas o log é outro.
        logger.error('xet contract invalid', { step: 'xet', error })
      } else {
        logger.error('xet unavailable', { step: 'xet', error })
      }
      await wake.wait(xetRetryMs, signal)
      continue
    }

    if (claim === null) {
      await wake.wait(pollIntervalMs, signal)
      continue
    }

    await processClaim(claim, { client, adapter, logger, signal, reportRetryMs })
  }
}

type ClaimDeps = Pick<RobotLoopOptions, 'client' | 'adapter' | 'logger' | 'signal'> & {
  reportRetryMs: number
}

async function processClaim(claim: Claim, deps: ClaimDeps): Promise<void> {
  const { claimId, data } = claim
  let report: LaunchReport

  try {
    const found = await deps.adapter.find(data.protocol)
    if (found !== null) {
      deps.logger.info('launch already exists', { claimId, protocol: data.protocol })
      report = { claimId, outcome: 'launched', legacyNumber: found.legacyNumber }
    } else {
      deps.logger.info('launch starting', { claimId, protocol: data.protocol })
      const launched = await deps.adapter.launch(data)
      deps.logger.info('launch finished', { claimId, protocol: data.protocol })
      report = { claimId, outcome: 'launched', legacyNumber: launched.legacyNumber }
    }
  } catch (error) {
    report = failedReport(claimId, data.protocol, error, deps.logger, deps.adapter.currentStep?.())
  } finally {
    // O navegador do chamado não fica aberto depois que ele termina: o `find`
    // que acha o lançamento não tem um `launch` para descartar a sessão dele.
    // Falha ao fechar não derruba a devolução do resultado.
    try {
      await deps.adapter.close?.()
    } catch (error) {
      deps.logger.error('legacy session close failed', {
        claimId,
        step: deps.adapter.currentStep?.() ?? UNKNOWN_STEP,
        error,
      })
    }
  }

  await deliverReport(report, data.protocol, deps)
}

/**
 * Traduz o erro do adaptador no resultado do XET. O `errorKind` usa o
 * vocabulário do banco (`legacy_launch_error`); quem decide se o erro é
 * passageiro ou espera correção é o XET. No `fieldRefused` e no `loginRefused`
 * vai a mensagem que o legado mostrou, quando houver. Erro inesperado vira
 * `unknown_result`, o mais seguro: a próxima tentativa procura antes de lançar.
 */
const LEGACY_FAILURES: Record<LegacyErrorCode, { kind: LaunchErrorKind; reason: string }> = {
  unavailable: { kind: 'unavailable', reason: 'Legado indisponível.' },
  loginRefused: { kind: 'login_refused', reason: 'Login recusado pelo legado.' },
  screenUnknown: { kind: 'screen_unrecognized', reason: 'Tela não reconhecida no legado.' },
  fieldRefused: { kind: 'field_refused', reason: 'Campo recusado pelo legado.' },
  resultUnknown: {
    kind: 'unknown_result',
    reason: 'Resultado desconhecido: o legado caiu depois de confirmar.',
  },
}

const UNEXPECTED_FAILURE: { kind: LaunchErrorKind; reason: string } = {
  kind: 'unknown_result',
  reason: 'Erro inesperado ao lançar; a próxima tentativa procura antes de lançar.',
}

function failedReport(
  claimId: ClaimId,
  protocol: string,
  error: unknown,
  logger: Logger,
  currentStep: string | undefined,
): LaunchReport {
  const step = currentStep ?? UNKNOWN_STEP
  if (isLegacyError(error)) {
    const failure = LEGACY_FAILURES[error.code]
    const message = error.fieldMessage?.trim()
    const reason =
      (error.code === 'fieldRefused' || error.code === 'loginRefused') &&
      message !== undefined &&
      message !== ''
        ? message
        : failure.reason
    logger.error('legacy failed', {
      claimId,
      protocol,
      step,
      errorKind: failure.kind,
      // A linha precisa se explicar sozinha: o motivo também vai para o XET.
      errorReason: reason,
    })
    return { claimId, outcome: 'failed', errorKind: failure.kind, errorReason: reason }
  }

  logger.error('launch failed unexpectedly', { claimId, protocol, step, error })
  return {
    claimId,
    outcome: 'failed',
    errorKind: UNEXPECTED_FAILURE.kind,
    errorReason: UNEXPECTED_FAILURE.reason,
  }
}

async function deliverReport(
  report: LaunchReport,
  protocol: string,
  deps: ClaimDeps,
): Promise<void> {
  if (aborted(deps.signal)) {
    await deliverBeforeShutdown(report, protocol, deps)
    return
  }

  for (;;) {
    try {
      await deps.client.report(report, deps.signal)
      logDelivered(report, protocol, deps)
      return
    } catch (error) {
      if (error instanceof XetResultRejected) {
        // O XET recusou a devolução com um 4xx (400, 401, 403, 408, 409...):
        // repetir o mesmo pedido daria a mesma resposta, então não espera o
        // `reportRetryMs` nem insiste. O XET já marcou o lançamento como
        // resultado desconhecido e a próxima tentativa procura antes de lançar.
        logResultRejected(report, protocol, error, deps)
        return
      }
      if (aborted(deps.signal)) {
        await deliverBeforeShutdown(report, protocol, deps)
        return
      }
      deps.logger.error('result delivery failed', {
        claimId: report.claimId,
        protocol,
        step: 'entrega',
        error,
      })
      await sleep(deps.reportRetryMs, deps.signal)
    }
  }
}

/**
 * Uma única tentativa de devolver o resultado depois que o processo começou a
 * encerrar, sem o signal abortado e com o timeout de 15 s do cliente. O
 * lançamento já aconteceu no legado; perder o sucesso por causa do SIGTERM
 * custaria outro lançamento (o XET venceria a reserva) e mais uma ida à tela.
 * Se essa tentativa falhar, o resultado fica para a reserva vencer, como antes.
 */
async function deliverBeforeShutdown(
  report: LaunchReport,
  protocol: string,
  deps: ClaimDeps,
): Promise<void> {
  try {
    await deps.client.report(report)
  } catch (error) {
    if (error instanceof XetResultRejected) {
      logResultRejected(report, protocol, error, deps)
      return
    }
    deps.logger.error('result delivery abandoned', {
      claimId: report.claimId,
      protocol,
      step: 'entrega',
      error,
    })
    return
  }
  logDelivered(report, protocol, deps)
}

/**
 * Loga a recusa definitiva da devolução. 401/403 são problema de configuração
 * (token errado ou sem permissão) e 409 é a reserva (vencida, repetida ou de
 * outro pedido); os demais 4xx continuam sem `reason`, como antes.
 */
function logResultRejected(
  report: LaunchReport,
  protocol: string,
  error: XetResultRejected,
  deps: ClaimDeps,
): void {
  const reason = rejectionReason(error.status)
  deps.logger.error('result rejected', {
    claimId: report.claimId,
    protocol,
    step: 'entrega',
    status: error.status,
    ...(reason === undefined ? {} : { reason }),
  })
}

function rejectionReason(status: number | undefined): string | undefined {
  if (status === 401 || status === 403) {
    return 'config'
  }
  if (status === 409) {
    return 'reservation'
  }
  return undefined
}

function logDelivered(report: LaunchReport, protocol: string, deps: ClaimDeps): void {
  deps.logger.info('result delivered', {
    claimId: report.claimId,
    protocol,
    outcome: report.outcome,
    ...(report.outcome === 'failed' ? { errorKind: report.errorKind } : {}),
  })
}

function aborted(signal: AbortSignal | undefined): boolean {
  return signal?.aborted === true
}

function sleep(ms: number, signal: AbortSignal | undefined): Promise<void> {
  if (aborted(signal)) {
    return Promise.resolve()
  }
  return new Promise((resolve) => {
    const done = (): void => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', done)
      resolve()
    }
    const timer = setTimeout(done, ms)
    signal?.addEventListener('abort', done, { once: true })
  })
}
