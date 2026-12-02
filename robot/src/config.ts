export type LegacyConfig = {
  baseUrl: string
  user: string
  password: string
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ConfigError'
  }
}

/**
 * Credenciais e endereço do legado vêm só do ambiente. A mensagem de erro
 * cita o nome das variáveis que faltam, nunca o valor de nenhuma delas.
 */
export function loadLegacyConfig(env: NodeJS.ProcessEnv = process.env): LegacyConfig {
  const missing = (['LEGACY_BASE_URL', 'LEGACY_USER', 'LEGACY_PASSWORD'] as const).filter(
    (name) => (env[name] ?? '').trim() === '',
  )
  if (missing.length > 0) {
    throw new ConfigError(`faltam variáveis de ambiente: ${missing.join(', ')}`)
  }

  const baseUrl = env.LEGACY_BASE_URL!.trim()
  let parsed: URL
  try {
    parsed = new URL(baseUrl)
  } catch {
    throw new ConfigError('LEGACY_BASE_URL não é um endereço válido')
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ConfigError('LEGACY_BASE_URL deve começar com http:// ou https://')
  }

  return {
    baseUrl,
    user: env.LEGACY_USER!.trim(),
    password: env.LEGACY_PASSWORD!,
  }
}
