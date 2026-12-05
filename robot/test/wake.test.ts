import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { Server } from 'node:http'
import { createWakeGate, createWakeServer, hasValidToken } from '../src/wake.js'

async function startServer(
  token: string,
): Promise<{ server: Server; url: string; wake: () => number }> {
  let calls = 0
  const server = createWakeServer({
    token,
    onWake: () => {
      calls += 1
    },
  })
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address()
  if (typeof address !== 'object' || address === null) {
    throw new Error('o servidor de wake não abriu a porta')
  }
  return { server, url: `http://127.0.0.1:${address.port}`, wake: () => calls }
}

async function close(server: Server): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error === undefined ? resolve() : reject(error)))
  })
}

describe('POST /wake', () => {
  it('responde 202 com o token certo e acorda o laço', async () => {
    const { server, url, wake } = await startServer('tok-123')
    try {
      const response = await fetch(`${url}/wake`, {
        method: 'POST',
        headers: { authorization: 'Bearer tok-123' },
      })

      assert.equal(response.status, 202)
      assert.equal(wake(), 1)
    } finally {
      await close(server)
    }
  })

  it('responde 401 sem o token ou com token errado, sem acordar', async () => {
    const { server, url, wake } = await startServer('tok-123')
    try {
      const missing = await fetch(`${url}/wake`, { method: 'POST' })
      const wrong = await fetch(`${url}/wake`, {
        method: 'POST',
        headers: { authorization: 'Bearer outro' },
      })

      assert.equal(missing.status, 401)
      assert.equal(wrong.status, 401)
      assert.equal(wake(), 0)
    } finally {
      await close(server)
    }
  })

  it('recusa outro método e outro caminho', async () => {
    const { server, url, wake } = await startServer('tok-123')
    try {
      const get = await fetch(`${url}/wake`, { headers: { authorization: 'Bearer tok-123' } })
      const other = await fetch(`${url}/outra`, { method: 'POST' })

      assert.equal(get.status, 405)
      assert.equal(other.status, 404)
      assert.equal(wake(), 0)
    } finally {
      await close(server)
    }
  })

  it('compara o esquema Bearer sem diferenciar maiúsculas e recusa token vazio', () => {
    assert.equal(hasValidToken('Bearer abc', 'abc'), true)
    assert.equal(hasValidToken('bearer abc', 'abc'), true)
    assert.equal(hasValidToken('Bearer abc', 'abd'), false)
    assert.equal(hasValidToken(undefined, 'abc'), false)
    assert.equal(hasValidToken('Bearer ', 'abc'), false)
    assert.equal(hasValidToken('Bearer ', ''), false)
  })
})

describe('createWakeGate', () => {
  it('um wake guardado faz a espera terminar na hora', async () => {
    const gate = createWakeGate()
    gate.trigger()

    assert.equal(await gate.wait(60_000), 'wake')
  })

  it('sem wake, a espera termina no prazo', async () => {
    const gate = createWakeGate()

    assert.equal(await gate.wait(10), 'timeout')
  })

  it('o abort encerra a espera', async () => {
    const gate = createWakeGate()
    const controller = new AbortController()
    const waiting = gate.wait(60_000, controller.signal)
    controller.abort()

    assert.equal(await waiting, 'aborted')
  })
})
