import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { LegacyError } from '../src/legacy/adapter.js'
import { FakeLegacyAdapter } from '../src/legacy/fake.js'
import { sampleData } from './helpers/sample-data.js'

describe('FakeLegacyAdapter', () => {
  it('devolve números em ordem e guarda o lançamento recebido', async () => {
    const fake = new FakeLegacyAdapter()
    const first = await fake.launch(sampleData)
    const second = await fake.launch({ ...sampleData, protocol: 'XET-2026-000124' })

    assert.deepEqual(first, { legacyNumber: '1000' })
    assert.deepEqual(second, { legacyNumber: '1001' })
    assert.equal(fake.launches.length, 2)
    assert.deepEqual(fake.launches[0], sampleData)
  })

  it('acha o lançamento pelo protocolo e devolve o mesmo número', async () => {
    const fake = new FakeLegacyAdapter()
    const { legacyNumber } = await fake.launch(sampleData)

    assert.deepEqual(await fake.find(sampleData.protocol), { legacyNumber })
  })

  it('devolve null para protocolo nunca lançado, sem erro', async () => {
    const fake = new FakeLegacyAdapter()
    assert.equal(await fake.find('XET-2026-999999'), null)
    assert.deepEqual(fake.calls, [{ kind: 'find', protocol: 'XET-2026-999999' }])
  })

  it('devolve número de lançamento já existente, sem passar por launch', async () => {
    const fake = new FakeLegacyAdapter()
    fake.seedLaunched('XET-2026-000200', '4321')

    assert.deepEqual(await fake.find('XET-2026-000200'), { legacyNumber: '4321' })
    assert.equal(fake.launches.length, 0)
  })

  for (const code of ['unavailable', 'loginRefused', 'screenUnknown', 'fieldRefused', 'resultUnknown'] as const) {
    it(`simula o erro neutro ${code}`, async () => {
      const fake = new FakeLegacyAdapter()
      const error = new LegacyError(code, code === 'fieldRefused' ? { fieldMessage: 'Campo obrigatório' } : {})
      fake.failNext(error)

      await assert.rejects(fake.launch(sampleData), (thrown: unknown) => {
        assert.ok(thrown instanceof LegacyError)
        assert.equal(thrown.code, code)
        if (code === 'fieldRefused') {
          assert.equal(thrown.fieldMessage, 'Campo obrigatório')
        }
        return true
      })
      assert.equal(fake.launches.length, 0)
    })
  }

  it('falha uma vez e volta ao normal, ou falha sempre', async () => {
    const fake = new FakeLegacyAdapter()
    fake.failNext(new LegacyError('unavailable'))
    await assert.rejects(fake.launch(sampleData))
    await fake.launch(sampleData)

    const always = new FakeLegacyAdapter()
    always.failAlways(new LegacyError('loginRefused'))
    await assert.rejects(always.find('XET-2026-000123'))
    await assert.rejects(always.find('XET-2026-000123'))
  })

  it('onlyLaunch recusa quando não houve exatamente um lançamento', async () => {
    const fake = new FakeLegacyAdapter()
    assert.throws(() => fake.onlyLaunch)
    await fake.launch(sampleData)
    await fake.launch(sampleData)
    assert.throws(() => fake.onlyLaunch)
  })
})
