import type { LaunchData } from './legacy/adapter.js'

export class LaunchDataError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'LaunchDataError'
  }
}

const REQUIRED_FIELDS = [
  'protocol',
  'finishedAt',
  'contactName',
  'clientCode',
  'sector',
  'user',
  'system',
  'request',
  'solution',
] as const

// ISO 8601 com fuso explícito: sem fuso, o horário do fim do chamado fica
// ambíguo e o legado receberia a hora errada.
const ISO_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/

/**
 * Lê e valida o lançamento neutro vindo do arquivo JSON. Os textos são
 * preservados como vieram (a Solicitação pode ter quebras de linha).
 */
export function parseLaunchData(input: unknown): LaunchData {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new LaunchDataError('o arquivo de dados deve conter um objeto JSON')
  }

  const record = input as Record<string, unknown>
  for (const field of REQUIRED_FIELDS) {
    const value = record[field]
    if (typeof value !== 'string') {
      throw new LaunchDataError(`campo "${field}" ausente ou não é texto`)
    }
    if (value.trim() === '') {
      throw new LaunchDataError(`campo "${field}" está vazio`)
    }
  }

  if (typeof record.classification !== 'string') {
    throw new LaunchDataError('campo "classification" ausente ou não é texto')
  }

  const data = record as unknown as LaunchData
  if (!ISO_WITH_ZONE.test(data.finishedAt)) {
    throw new LaunchDataError(
      'campo "finishedAt" deve ser ISO 8601 com fuso, por exemplo 2026-12-02T14:30:00-03:00',
    )
  }
  if (Number.isNaN(Date.parse(data.finishedAt))) {
    throw new LaunchDataError('campo "finishedAt" não é uma data válida')
  }
  return data
}
