import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createLogger } from '../src/log.js'

describe('createLogger', () => {
  it('escreve uma linha JSON por evento, com nível e evento', () => {
    const lines: string[] = []
    const logger = createLogger({ write: (line) => lines.push(line) })

    logger.info('launch started', { protocol: 'XET-2026-000123' })

    assert.equal(lines.length, 1)
    assert.deepEqual(JSON.parse(lines[0]!), {
      level: 'info',
      event: 'launch started',
      protocol: 'XET-2026-000123',
    })
  })

  it('troca a senha por *** em qualquer lugar da linha, inclusive no erro', () => {
    const lines: string[] = []
    const logger = createLogger({ secrets: ['senha-muito-secreta'], write: (line) => lines.push(line) })

    logger.info('login', { tried: 'senha-muito-secreta' })
    logger.error('falhou', { error: new Error('recusou senha-muito-secreta') })

    const output = lines.join('\n')
    assert.ok(!output.includes('senha-muito-secreta'))
    assert.equal(lines.length, 2)
    const error = JSON.parse(lines[1]!) as { error: { name: string; message: string } }
    assert.equal(error.error.name, 'Error')
    assert.equal(error.error.message, 'recusou ***')
  })

  it('ignora segredo vazio e não quebra com campo sem valor', () => {
    const lines: string[] = []
    const logger = createLogger({ secrets: ['', ''], write: (line) => lines.push(line) })

    logger.info('nada', {})

    assert.equal(lines[0], '{"level":"info","event":"nada"}')
  })
})
