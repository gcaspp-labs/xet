import type { FindResult, LaunchData, LaunchResult, LegacyAdapter } from './adapter.js'
import type { LegacyError } from './adapter.js'

export type FakeCall =
  | { kind: 'launch'; data: LaunchData }
  | { kind: 'find'; protocol: string }

/**
 * Adaptador falso do legado: registra o que recebeu, devolve números
 * previsíveis e simula cada erro neutro. É o adaptador dos testes.
 */
export class FakeLegacyAdapter implements LegacyAdapter {
  readonly calls: FakeCall[] = []
  readonly launches: LaunchData[] = []
  /** Quantas vezes o laço fechou os recursos do chamado. */
  closeCount = 0

  private readonly launched = new Map<string, string>()
  private readonly queuedErrors: LegacyError[] = []
  private alwaysFailsWith: LegacyError | undefined
  private nextNumber: number

  constructor(options: { firstNumber?: number } = {}) {
    this.nextNumber = options.firstNumber ?? 1000
  }

  async launch(data: LaunchData): Promise<LaunchResult> {
    this.calls.push({ kind: 'launch', data })
    this.throwIfScripted()
    this.launches.push(data)
    const legacyNumber = String(this.nextNumber)
    this.nextNumber += 1
    this.launched.set(data.protocol, legacyNumber)
    return { legacyNumber }
  }

  async find(protocol: string): Promise<FindResult> {
    this.calls.push({ kind: 'find', protocol })
    this.throwIfScripted()
    const legacyNumber = this.launched.get(protocol)
    return legacyNumber === undefined ? null : { legacyNumber }
  }

  async close(): Promise<void> {
    this.closeCount += 1
  }

  /** A próxima chamada (lançamento ou procura) falha com este erro. */
  failNext(error: LegacyError): void {
    this.queuedErrors.push(error)
  }

  /** Toda chamada falha com este erro. */
  failAlways(error: LegacyError): void {
    this.alwaysFailsWith = error
  }

  /** Registra um lançamento que já existe no legado, sem passar por `launch`. */
  seedLaunched(protocol: string, legacyNumber: string): void {
    this.launched.set(protocol, legacyNumber)
  }

  /** O único lançamento recebido; falha se houve zero ou mais de um. */
  get onlyLaunch(): LaunchData {
    const [data] = this.launches
    if (this.launches.length !== 1 || data === undefined) {
      throw new Error(`esperava um lançamento, houve ${this.launches.length}`)
    }
    return data
  }

  private throwIfScripted(): void {
    const error = this.queuedErrors.shift() ?? this.alwaysFailsWith
    if (error !== undefined) {
      throw error
    }
  }
}
