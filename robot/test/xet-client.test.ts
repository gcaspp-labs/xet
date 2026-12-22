import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  XetClient,
  XetContractError,
  XetError,
  XetResultRejected,
} from '../src/xet/client.js'
import { FakeXetServer, type FakeClaim } from './helpers/fake-xet.js'
import { sampleData } from './helpers/sample-data.js'

function claim(claimId: string): FakeClaim {
  return { claimId, data: sampleData }
}

describe('XetClient', () => {
  it('204 vira null (nada a fazer)', async () => {
    const xet = new FakeXetServer()
    await xet.start()
    try {
      const client = new XetClient({ baseUrl: xet.url, token: 'test-token' })
      assert.equal(await client.next(), null)
    } finally {
      await xet.close()
    }
  })

  it('lê a reserva achatada com claimId e os campos neutros', async () => {
    const xet = new FakeXetServer({ claims: [claim('c1')] })
    await xet.start()
    try {
      const client = new XetClient({ baseUrl: xet.url, token: 'test-token' })
      assert.deepEqual(await client.next(), { claimId: 'c1', data: sampleData })
    } finally {
      await xet.close()
    }
  })

  it('aceita a reserva com classification vazia', async () => {
    const data = { ...sampleData, classification: '' }
    const xet = new FakeXetServer({ claims: [{ claimId: 'c1', data }] })
    await xet.start()
    try {
      const client = new XetClient({ baseUrl: xet.url, token: 'test-token' })
      assert.deepEqual(await client.next(), { claimId: 'c1', data })
    } finally {
      await xet.close()
    }
  })

  it('token errado vira XetError 401', async () => {
    const xet = new FakeXetServer({ claims: [claim('c1')] })
    await xet.start()
    try {
      const client = new XetClient({ baseUrl: xet.url, token: 'errado' })
      await assert.rejects(client.next(), (error: unknown) => {
        assert.ok(error instanceof XetError)
        assert.equal(error.status, 401)
        return true
      })
    } finally {
      await xet.close()
    }
  })

  it('reserva sem campo neutro é recusada', async () => {
    const incomplete = {
      claimId: 'c1',
      data: { protocol: sampleData.protocol },
    } as unknown as FakeClaim
    const xet = new FakeXetServer({ claims: [incomplete] })
    await xet.start()
    try {
      const client = new XetClient({ baseUrl: xet.url, token: 'test-token' })
      await assert.rejects(
        client.next(),
        (error: unknown) => {
          assert.ok(error instanceof XetContractError)
          assert.match(error.message, /finishedAt/)
          return true
        },
      )
    } finally {
      await xet.close()
    }
  })

  it('409 ao devolver o resultado vira XetResultRejected', async () => {
    const xet = new FakeXetServer({ reportStatus: 409 })
    await xet.start()
    try {
      const client = new XetClient({ baseUrl: xet.url, token: 'test-token' })
      await assert.rejects(
        client.report({ claimId: 'c1', outcome: 'launched', legacyNumber: '1000' }),
        XetResultRejected,
      )
    } finally {
      await xet.close()
    }
  })

  for (const status of [400, 401, 403, 408, 429]) {
    it(`${status} ao devolver o resultado vira XetResultRejected`, async () => {
      const xet = new FakeXetServer({ reportStatus: status })
      await xet.start()
      try {
        const client = new XetClient({ baseUrl: xet.url, token: 'test-token' })
        await assert.rejects(
          client.report({ claimId: 'c1', outcome: 'launched', legacyNumber: '1000' }),
          (error: unknown) => {
            assert.ok(error instanceof XetResultRejected)
            assert.equal(error.status, status)
            return true
          },
        )
      } finally {
        await xet.close()
      }
    })
  }

  it('503 ao devolver o resultado vira XetError passageiro', async () => {
    const xet = new FakeXetServer({ reportFailures: 1 })
    await xet.start()
    try {
      const client = new XetClient({ baseUrl: xet.url, token: 'test-token' })
      await assert.rejects(
        client.report({
          claimId: 'c1',
          outcome: 'failed',
          errorKind: 'unavailable',
          errorReason: 'Legado fora do ar.',
        }),
        (error: unknown) => {
          assert.ok(error instanceof XetError)
          assert.ok(!(error instanceof XetResultRejected))
          assert.equal(error.status, 503)
          return true
        },
      )
    } finally {
      await xet.close()
    }
  })

  it('falha de rede ao devolver o resultado vira XetError passageiro, não recusa', async () => {
    const xet = new FakeXetServer({ reportNetworkFailures: 1 })
    await xet.start()
    try {
      const client = new XetClient({ baseUrl: xet.url, token: 'test-token' })
      await assert.rejects(
        client.report({ claimId: 'c1', outcome: 'launched', legacyNumber: '1000' }),
        (error: unknown) => {
          assert.ok(error instanceof XetError)
          assert.ok(!(error instanceof XetResultRejected))
          // Sem status HTTP: a conexão caiu antes de qualquer resposta.
          assert.equal(error.status, undefined)
          return true
        },
      )
    } finally {
      await xet.close()
    }
  })
})
