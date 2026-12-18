/**
 * Contrato neutro com o sistema legado.
 *
 * O robô não conhece a tela da 4R fora deste contrato. A implementação real
 * (`fourr.ts`) traduz o lançamento neutro para os campos da tela; a falsa
 * (`fake.ts`) registra o que recebeu e simula os erros. O resto do app (e os
 * testes) fala só com `LegacyAdapter`.
 */

/** Lançamento neutro: o de-para já resolvido pelo XET. */
export type LaunchData = {
  /** Protocolo do chamado no XET. */
  protocol: string
  /** Fim do chamado, ISO 8601 com fuso (o adaptador formata para a tela). */
  finishedAt: string
  /** Nome do contato do chamado. */
  contactName: string
  /** Código do cliente no legado (cadastro do órgão). */
  clientCode: string
  /** Setor do legado (de-para do setor do XET). */
  sector: string
  /** Usuário do atendente no legado (de-para do usuário do XET). */
  user: string
  /** Sistema do legado, resolvido do módulo do chamado. */
  system: string
  /** Classificação do 4R (de-para da classificação do chamado); vazia deixa em branco. */
  classification: string
  /** Solicitação: assunto, uma linha em branco e a linha "Protocolo: ...". */
  request: string
  /** Solução: resolução do formulário de encerramento. */
  solution: string
}

export type LaunchResult = {
  /** Número que o legado devolveu para o lançamento. */
  legacyNumber: string
}

export type FindResult = LaunchResult | null

export interface LegacyAdapter {
  /** Lança o atendimento e devolve o número do legado. */
  launch(data: LaunchData): Promise<LaunchResult>
  /** Procura um lançamento pelo protocolo do XET; `null` se nunca foi lançado. */
  find(protocol: string): Promise<FindResult>
  /** Fecha os recursos abertos (o navegador, na implementação real). */
  close?(): Promise<void>
  /**
   * O passo da tela em que o robô está agora. O laço usa no log de erro para
   * que toda linha de falha traga `step`, mesmo quando o erro não o carrega.
   */
  currentStep?(): string
}

/** Os erros neutros do contrato. */
export const legacyErrorCodes = [
  /** O legado está fora do ar ou não respondeu. */
  'unavailable',
  /** O legado recusou o login do robô. */
  'loginRefused',
  /** A tela aberta não é a esperada (mudou, ou o caminho não chegou nela). */
  'screenUnknown',
  /** O legado recusou um campo; `fieldMessage` traz a mensagem que ele mostrou. */
  'fieldRefused',
  /** Caiu depois de clicar em Confirmar, sem ler o número. */
  'resultUnknown',
] as const

export type LegacyErrorCode = (typeof legacyErrorCodes)[number]

export type LegacyErrorOptions = {
  /** A mensagem que o legado mostrou, só no `fieldRefused`. */
  fieldMessage?: string
  cause?: unknown
  /**
   * Quem chama o legado pode anexar ao erro o que ajuda a diagnosticar sem
   * abrir a tela (ex.: as opções que a lista oferecia). Vai para o log de erro.
   */
  details?: Record<string, unknown>
}

export class LegacyError extends Error {
  readonly code: LegacyErrorCode
  readonly fieldMessage: string | undefined
  readonly details: Record<string, unknown> | undefined

  constructor(code: LegacyErrorCode, options: LegacyErrorOptions = {}) {
    const detail = options.fieldMessage === undefined ? '' : `: ${options.fieldMessage}`
    super(`${code}${detail}`, options.cause === undefined ? undefined : { cause: options.cause })
    this.name = 'LegacyError'
    this.code = code
    this.fieldMessage = options.fieldMessage
    this.details = options.details
  }
}

export function isLegacyError(value: unknown): value is LegacyError {
  return value instanceof LegacyError
}
