import { readFileSync } from 'node:fs'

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
 * Lê a senha de um arquivo (Docker secret montado em `/run/secrets/...`).
 * Remove só o fim de linha final, como um secret criado com `printf '%s\n'`;
 * espaços no começo, no meio e no fim fazem parte da senha. O erro cita o
 * caminho, nunca o conteúdo.
 */
function readPasswordFile(path: string): string {
  let raw: string
  try {
    raw = readFileSync(path, 'utf8')
  } catch {
    throw new ConfigError(`LEGACY_PASSWORD_FILE não pôde ser lido: ${path}`)
  }
  const password = raw.replace(/\r?\n$/, '')
  if (password.trim() === '') {
    throw new ConfigError(`LEGACY_PASSWORD_FILE está vazio: ${path}`)
  }
  return password
}

/**
 * Senha do legado para a lista de redação do log, lida da mesma fonte que
 * `loadLegacyConfig`: o arquivo de `LEGACY_PASSWORD_FILE`, quando definido,
 * tem prioridade sobre `LEGACY_PASSWORD`. Não valida o resto da configuração;
 * devolve `undefined` quando não há senha legível, porque aí quem falha é o
 * carregamento da configuração, não o log.
 */
export function legacyPassword(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const passwordFile = (env.LEGACY_PASSWORD_FILE ?? '').trim()
  if (passwordFile !== '') {
    try {
      return readPasswordFile(passwordFile)
    } catch {
      return undefined
    }
  }
  const value = env.LEGACY_PASSWORD
  return value === undefined || value.trim() === '' ? undefined : value
}

/**
 * Credenciais e endereço do legado vêm do ambiente; a senha também pode vir
 * de um arquivo apontado por `LEGACY_PASSWORD_FILE` (Docker secret), que tem
 * prioridade sobre `LEGACY_PASSWORD`. A mensagem de erro cita o nome das
 * variáveis e o caminho do arquivo, nunca o valor de nenhuma delas.
 */
export function loadLegacyConfig(env: NodeJS.ProcessEnv = process.env): LegacyConfig {
  const passwordFile = (env.LEGACY_PASSWORD_FILE ?? '').trim()
  const missing = ['LEGACY_BASE_URL', 'LEGACY_USER'].filter(
    (name) => (env[name] ?? '').trim() === '',
  )
  if (passwordFile === '' && (env.LEGACY_PASSWORD ?? '').trim() === '') {
    missing.push('LEGACY_PASSWORD (ou LEGACY_PASSWORD_FILE)')
  }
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
    password: passwordFile === '' ? env.LEGACY_PASSWORD! : readPasswordFile(passwordFile),
  }
}

export type RobotConfig = {
  /** Raiz da API interna do XET (o robô chama `/internal/legacy/...`). */
  xetBaseUrl: string
  /** Token de serviço, o mesmo do XET; autentica o robô nos dois sentidos. */
  robotToken: string
  /** Porta do `POST /wake`, só na rede interna do Compose. */
  port: number
  legacy: LegacyConfig
}

/**
 * Porta própria do `POST /wake`, fora da 8090 do backend no `make dev`: robô e
 * backend rodando juntos na mesma máquina não podem disputar a porta.
 */
export const DEFAULT_ROBOT_PORT = 8091

/**
 * Configuração do laço: a API interna do XET, o token de serviço e, do legado,
 * só o que o adaptador já recebe. Os valores nunca entram na mensagem de erro;
 * ela cita apenas o nome das variáveis.
 */
export function loadRobotConfig(env: NodeJS.ProcessEnv = process.env): RobotConfig {
  const missing = (['XET_INTERNAL_URL', 'LEGACY_ROBOT_TOKEN'] as const).filter(
    (name) => (env[name] ?? '').trim() === '',
  )
  if (missing.length > 0) {
    throw new ConfigError(`faltam variáveis de ambiente: ${missing.join(', ')}`)
  }

  const xetBaseUrl = env.XET_INTERNAL_URL!.trim()
  let parsed: URL
  try {
    parsed = new URL(xetBaseUrl)
  } catch {
    throw new ConfigError('XET_INTERNAL_URL não é um endereço válido')
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new ConfigError('XET_INTERNAL_URL deve começar com http:// ou https://')
  }

  const port = parsePort(env.LEGACY_ROBOT_PORT)

  return {
    xetBaseUrl: xetBaseUrl.replace(/\/+$/, ''),
    robotToken: env.LEGACY_ROBOT_TOKEN!,
    port,
    legacy: loadLegacyConfig(env),
  }
}

function parsePort(value: string | undefined): number {
  const raw = (value ?? '').trim()
  if (raw === '') {
    return DEFAULT_ROBOT_PORT
  }
  const port = Number(raw)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new ConfigError('LEGACY_ROBOT_PORT deve ser um número de porta entre 1 e 65535')
  }
  return port
}
