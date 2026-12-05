export type LogFields = Record<string, unknown>

export type Logger = {
  info(event: string, fields?: LogFields): void
  error(event: string, fields?: LogFields): void
}

export type LoggerOptions = {
  /** Valores que nunca podem aparecer na saída (a senha do legado). */
  secrets?: readonly string[]
  write?: (line: string) => void
}

/**
 * Log em JSON, uma linha por evento, no stderr. Toda linha leva `time` em ISO
 * 8601 (UTC, com o `Z`). A senha do legado é trocada por `***` em qualquer
 * lugar da linha, inclusive dentro de mensagens de erro.
 */
export function createLogger(options: LoggerOptions = {}): Logger {
  const secrets = (options.secrets ?? []).filter((secret) => secret !== '')
  const write = options.write ?? ((line: string) => process.stderr.write(`${line}\n`))

  const redact = (text: string): string =>
    secrets.reduce((current, secret) => current.split(secret).join('***'), text)

  const emit = (level: 'info' | 'error', event: string, fields: LogFields | undefined): void => {
    const line = JSON.stringify({
      time: new Date().toISOString(),
      level,
      event,
      ...toSafeFields(fields ?? {}),
    })
    write(redact(line))
  }

  return {
    info: (event, fields) => emit('info', event, fields),
    error: (event, fields) => emit('error', event, fields),
  }
}

/** Converte `Error` em algo que o `JSON.stringify` não deixe vazio. */
function toSafeFields(fields: LogFields): LogFields {
  const safe: LogFields = {}
  for (const [key, value] of Object.entries(fields)) {
    safe[key] = value instanceof Error ? { name: value.name, message: value.message } : value
  }
  return safe
}
