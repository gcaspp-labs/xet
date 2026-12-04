import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { main } from '../src/cli.js'
import { LegacyError } from '../src/legacy/adapter.js'
import { FakeLegacyAdapter } from '../src/legacy/fake.js'
import { sampleData } from './helpers/sample-data.js'

type Run = { code: number; stdout: string; stderr: string }

async function run(argv: string[], fake: FakeLegacyAdapter, env: NodeJS.ProcessEnv = {}): Promise<Run> {
  const out: string[] = []
  const err: string[] = []
  const code = await main(
    argv,
    { stdout: (text) => out.push(text), stderr: (text) => err.push(text), env },
    { createAdapter: () => fake },
  )
  return { code, stdout: out.join('\n'), stderr: err.join('\n') }
}

/** Última linha do stderr: o JSON do erro (antes dela vêm os logs). */
function lastLine(text: string): string {
  const lines = text.trimEnd().split('\n')
  return lines[lines.length - 1] ?? ''
}

function dataFile(content: unknown): string {
  const dir = mkdtempSync(join(tmpdir(), 'robot-cli-'))
  const path = join(dir, 'launch.json')
  writeFileSync(path, typeof content === 'string' ? content : JSON.stringify(content), 'utf8')
  return path
}

describe('cli launch', () => {
  it('lança e imprime o número do legado', async () => {
    const fake = new FakeLegacyAdapter()
    const result = await run(['launch', '--data', dataFile(sampleData)], fake)

    assert.equal(result.code, 0)
    assert.equal(result.stdout, '{"legacyNumber":"1000"}')
    assert.deepEqual(fake.onlyLaunch, sampleData)
  })

  it('passa as variáveis de ambiente para a fábrica do adaptador', async () => {
    const fake = new FakeLegacyAdapter()
    let seen: NodeJS.ProcessEnv | undefined
    const code = await main(
      ['launch', '--data', dataFile(sampleData)],
      { stdout: () => undefined, stderr: () => undefined, env: { LEGACY_USER: 'robo' } },
      {
        createAdapter: (env) => {
          seen = env
          return fake
        },
      },
    )

    assert.equal(code, 0)
    assert.deepEqual(seen, { LEGACY_USER: 'robo' })
  })

  it('recusa arquivo de dados inválido sem chamar o legado', async () => {
    const fake = new FakeLegacyAdapter()
    const result = await run(['launch', '--data', dataFile('{ não é json')], fake)

    assert.equal(result.code, 2)
    assert.match(result.stderr, /invalidInput/)
    assert.equal(fake.calls.length, 0)
  })

  it('exige --data', async () => {
    const fake = new FakeLegacyAdapter()
    const result = await run(['launch'], fake)

    assert.equal(result.code, 2)
    assert.match(result.stderr, /--data/)
    assert.equal(fake.calls.length, 0)
  })
})

describe('cli find', () => {
  it('acha o lançamento e devolve o mesmo número do launch', async () => {
    const fake = new FakeLegacyAdapter()
    await fake.launch(sampleData)

    const result = await run(['find', '--protocol', sampleData.protocol], fake)

    assert.equal(result.code, 0)
    assert.equal(result.stdout, '{"legacyNumber":"1000"}')
  })

  it('protocolo nunca lançado devolve null sem erro', async () => {
    const fake = new FakeLegacyAdapter()
    const result = await run(['find', '--protocol', 'XET-2026-000999'], fake)

    assert.equal(result.code, 0)
    assert.equal(result.stdout, '{"legacyNumber":null}')
  })

  it('exige --protocol', async () => {
    const fake = new FakeLegacyAdapter()
    const result = await run(['find'], fake)

    assert.equal(result.code, 2)
    assert.match(result.stderr, /--protocol/)
  })
})

describe('cli com erro do legado', () => {
  for (const code of ['unavailable', 'loginRefused', 'screenUnknown', 'resultUnknown'] as const) {
    it(`sai com 1 e o erro ${code}, sem número`, async () => {
      const fake = new FakeLegacyAdapter()
      fake.failNext(new LegacyError(code))
      const result = await run(['launch', '--data', dataFile(sampleData)], fake)

      assert.equal(result.code, 1)
      assert.equal(result.stdout, '')
      assert.deepEqual(JSON.parse(lastLine(result.stderr)), { error: code, message: code })
    })
  }

  it('campo recusado leva a mensagem que o legado mostrou', async () => {
    const fake = new FakeLegacyAdapter()
    fake.failNext(new LegacyError('fieldRefused', { fieldMessage: 'Contato é obrigatório' }))
    const result = await run(['launch', '--data', dataFile(sampleData)], fake)

    assert.equal(result.code, 1)
    assert.equal(result.stdout, '')
    assert.deepEqual(JSON.parse(lastLine(result.stderr)), {
      error: 'fieldRefused',
      message: 'Contato é obrigatório',
    })
  })

  it('comando desconhecido sai com 2 e a ajuda', async () => {
    const fake = new FakeLegacyAdapter()
    const result = await run(['apagar'], fake)

    assert.equal(result.code, 2)
    assert.match(result.stderr, /comando desconhecido/)
  })
})

describe('credenciais', () => {
  it('a senha do ambiente não aparece na saída nem no log', async () => {
    const fake = new FakeLegacyAdapter()
    const secret = 'senha-do-robo-123'
    const result = await run(['launch', '--data', dataFile(sampleData)], fake, {
      LEGACY_PASSWORD: secret,
    })

    assert.equal(result.code, 0)
    assert.ok(!result.stdout.includes(secret))
    assert.ok(!result.stderr.includes(secret))
  })

  it('a senha lida do arquivo de LEGACY_PASSWORD_FILE é redigida no log', async () => {
    const secret = 'senha-do-arquivo-123'
    const dir = mkdtempSync(join(tmpdir(), 'robot-cli-'))
    const path = join(dir, 'legacy_password')
    writeFileSync(path, `${secret}\n`, 'utf8')
    const err: string[] = []

    const code = await main(
      ['launch', '--data', dataFile(sampleData)],
      {
        stdout: () => undefined,
        stderr: (text) => err.push(text),
        env: { LEGACY_PASSWORD_FILE: path },
      },
      {
        createAdapter: () => ({
          launch: async () => {
            throw new Error(`falhou com ${secret}`)
          },
          find: async () => null,
        }),
      },
    )

    const stderr = err.join('\n')
    assert.equal(code, 3)
    assert.match(stderr, /\*\*\*/)
    assert.ok(!stderr.includes(secret))
  })

  it('a saída de erro de um lançamento não carrega credencial', async () => {
    const fake = new FakeLegacyAdapter()
    fake.failAlways(new LegacyError('loginRefused'))
    const result = await run(['launch', '--data', dataFile(sampleData)], fake, {
      LEGACY_PASSWORD: 'outra-senha-456',
    })

    assert.equal(result.code, 1)
    assert.ok(!result.stderr.includes('outra-senha-456'))
  })
})
