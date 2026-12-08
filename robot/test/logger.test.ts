import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createLogger } from '../src/log.js'

/** ISO 8601 em UTC, como o `Date.toISOString()` devolve. */
const ISO_8601 = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/

function parseLine(line: string): Record<string, unknown> {
  return JSON.parse(line) as Record<string, unknown>
}

describe('createLogger', () => {
  it('escreve uma linha JSON por evento, com hora, nível e evento', () => {
    const lines: string[] = []
    const logger = createLogger({ write: (line) => lines.push(line) })
    const before = Date.now()

    logger.info('launch started', { protocol: 'XET-2026-000123' })

    const after = Date.now()
    assert.equal(lines.length, 1)
    const { time, ...rest } = parseLine(lines[0]!)
    assert.match(String(time), ISO_8601)
    const timestamp = Date.parse(String(time))
    assert.ok(timestamp >= before && timestamp <= after, 'hora fora da janela do evento')
    assert.deepEqual(rest, {
      level: 'info',
      event: 'launch started',
      protocol: 'XET-2026-000123',
    })
  })

  it('põe time em toda linha, info e error, sem quem chama passar', () => {
    const lines: string[] = []
    const logger = createLogger({ write: (line) => lines.push(line) })

    logger.info('um', { step: 'login' })
    logger.error('dois', { step: 'usuario' })

    assert.equal(lines.length, 2)
    for (const [index, line] of lines.entries()) {
      const parsed = parseLine(line)
      assert.match(String(parsed.time), ISO_8601, `linha ${String(index + 1)} sem time ISO`)
      assert.equal(typeof parsed.step, 'string')
    }
  })

  it('troca a senha por *** em qualquer lugar da linha, inclusive no erro e no cause', () => {
    const lines: string[] = []
    const logger = createLogger({ secrets: ['senha-muito-secreta'], write: (line) => lines.push(line) })

    logger.info('login', { tried: 'senha-muito-secreta' })
    logger.error('falhou', { error: new Error('recusou senha-muito-secreta') })
    logger.error('falhou de novo', {
      cause: new Error('login recusado', { cause: new Error('senha-muito-secreta no cause') }),
    })

    const output = lines.join('\n')
    assert.ok(!output.includes('senha-muito-secreta'))
    assert.equal(lines.length, 3)
    const error = parseLine(lines[1]!) as { error: { name: string; message: string } }
    assert.equal(error.error.name, 'Error')
    assert.equal(error.error.message, 'recusou ***')
  })

  it('ignora segredo vazio e não quebra com campo sem valor', () => {
    const lines: string[] = []
    const logger = createLogger({ secrets: ['', ''], write: (line) => lines.push(line) })

    logger.info('nada', {})

    const { time, ...rest } = parseLine(lines[0]!)
    assert.match(String(time), ISO_8601)
    assert.deepEqual(rest, { level: 'info', event: 'nada' })
  })
})
