import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { chromium } from 'playwright'
import { LegacyError, type LegacyAdapter } from '../src/legacy/adapter.js'
import { FakeLegacyAdapter } from '../src/legacy/fake.js'
import { FourRAdapter } from '../src/legacy/fourr.js'
import { createLogger, type Logger } from '../src/log.js'
import { runRobotLoop } from '../src/loop.js'
import { createWakeGate } from '../src/wake.js'
import { XetClient } from '../src/xet/client.js'
import { startFakeLegacySite } from './helpers/fake-legacy-site.js'
import { FakeXetServer, type FakeClaim } from './helpers/fake-xet.js'
import { sampleData } from './helpers/sample-data.js'
import { sleep, waitFor } from './helpers/wait.js'

function claim(claimId: string, protocol: string): FakeClaim {
  return { claimId, data: { ...sampleData, protocol } }
}

type Robot = {
  xet: FakeXetServer
  adapter: LegacyAdapter
  logs: string[]
  gate: ReturnType<typeof createWakeGate>
  controller: AbortController
  loop: Promise<void>
  stop(): Promise<void>
}

async function startRobot(
  options: {
    claims?: FakeClaim[]
    adapter?: LegacyAdapter
    adapterFor?: (logger: Logger) => LegacyAdapter
    reportFailures?: number
    reportNetworkFailures?: number
    reportRetryMs?: number
    pollIntervalMs?: number
    xetRetryMs?: number
    malformedNext?: number
    reportStatus?: number
    holdFirstReport?: boolean
    secrets?: string[]
  } = {},
): Promise<Robot> {
  const xet = new FakeXetServer({
    claims: options.claims ?? [],
    ...(options.reportFailures === undefined ? {} : { reportFailures: options.reportFailures }),
    ...(options.reportNetworkFailures === undefined
      ? {}
      : { reportNetworkFailures: options.reportNetworkFailures }),
    ...(options.malformedNext === undefined ? {} : { malformedNext: options.malformedNext }),
    ...(options.reportStatus === undefined ? {} : { reportStatus: options.reportStatus }),
    ...(options.holdFirstReport === undefined ? {} : { holdFirstReport: options.holdFirstReport }),
  })
  await xet.start()

  const logs: string[] = []
  const logger = createLogger({
    secrets: options.secrets ?? [],
    write: (line) => logs.push(line),
  })
  const adapter = options.adapter ?? options.adapterFor?.(logger) ?? new FakeLegacyAdapter()
  const gate = createWakeGate()
  const controller = new AbortController()
  const loop = runRobotLoop({
    client: new XetClient({ baseUrl: xet.url, token: 'test-token' }),
    adapter,
    logger,
    wake: gate,
    signal: controller.signal,
    pollIntervalMs: options.pollIntervalMs ?? 20,
    reportRetryMs: options.reportRetryMs ?? 5,
    xetRetryMs: options.xetRetryMs ?? 5,
  })

  return {
    xet,
    adapter,
    logs,
    gate,
    controller,
    loop,
    async stop() {
      controller.abort()
      await loop
      await xet.close()
    },
  }
}

describe('laço do robô com XET falso', () => {
  it('reserva, procura, lança e devolve até "nada a fazer"', async () => {
    const robot = await startRobot({
      claims: [claim('c1', 'XET-2026-000101'), claim('c2', 'XET-2026-000102')],
    })
    const fake = robot.adapter as FakeLegacyAdapter
    try {
      await waitFor(() => robot.xet.results.length === 2, 'os dois resultados')
      await waitFor(() => robot.xet.nextCalls >= 3, 'pergunta de novo até receber 204')

      assert.deepEqual(
        fake.calls.map((call) => call.kind),
        ['find', 'launch', 'find', 'launch'],
      )
      assert.deepEqual(robot.xet.results, [
        { claimId: 'c1', outcome: 'launched', legacyNumber: '1000' },
        { claimId: 'c2', outcome: 'launched', legacyNumber: '1001' },
      ])
      assert.equal(fake.launches.length, 2)
      assert.equal(fake.launches[0]?.protocol, 'XET-2026-000101')
      assert.ok(robot.xet.authHeaders.every((header) => header === 'Bearer test-token'))
    } finally {
      await robot.stop()
    }
  })

  it('protocolo já lançado devolve launched e não preenche o formulário', async () => {
    const fake = new FakeLegacyAdapter()
    fake.seedLaunched('XET-2026-000200', '4321')
    const robot = await startRobot({ claims: [claim('c9', 'XET-2026-000200')], adapter: fake })
    try {
      await waitFor(() => robot.xet.results.length === 1, 'o resultado da procura')

      assert.deepEqual(
        fake.calls.map((call) => call.kind),
        ['find'],
      )
      assert.equal(fake.launches.length, 0)
      assert.deepEqual(robot.xet.results[0], {
        claimId: 'c9',
        outcome: 'launched',
        legacyNumber: '4321',
      })
      // O navegador não fica aberto enquanto o resultado é devolvido nem até o
      // próximo chamado: a sessão do chamado morre no fim dele.
      assert.equal(fake.closeCount, 1)
    } finally {
      await robot.stop()
    }
  })

  it('fecha a sessão do chamado também quando o lançamento termina', async () => {
    const fake = new FakeLegacyAdapter()
    const robot = await startRobot({ claims: [claim('c1', 'XET-2026-000400')], adapter: fake })
    try {
      await waitFor(() => robot.xet.results.length === 1, 'o resultado do lançamento')
      assert.equal(robot.xet.results[0]?.outcome, 'launched')
      assert.equal(fake.closeCount, 1)
    } finally {
      await robot.stop()
    }
  })

  const errors = [
    { code: 'unavailable', kind: 'unavailable', reason: 'Legado indisponível.' },
    {
      code: 'resultUnknown',
      kind: 'unknown_result',
      reason: 'Resultado desconhecido: o legado caiu depois de confirmar.',
    },
    { code: 'loginRefused', kind: 'login_refused', reason: 'Login recusado pelo legado.' },
    {
      code: 'screenUnknown',
      kind: 'screen_unrecognized',
      reason: 'Tela não reconhecida no legado.',
    },
    { code: 'fieldRefused', kind: 'field_refused', reason: 'Campo obrigatório' },
  ] as const

  for (const { code, kind, reason } of errors) {
    it(`erro ${code} vira failed com o código e o motivo`, async () => {
      const fake = new FakeLegacyAdapter()
      fake.failNext(
        new LegacyError(code, code === 'fieldRefused' ? { fieldMessage: 'Campo obrigatório' } : {}),
      )
      const robot = await startRobot({ claims: [claim('c1', 'XET-2026-000300')], adapter: fake })
      try {
        await waitFor(() => robot.xet.results.length === 1, `o resultado de ${code}`)
        const result = robot.xet.results[0]!
        assert.equal(result.claimId, 'c1')
        assert.equal(result.outcome, 'failed')
        assert.equal(result.errorKind, kind)
        assert.equal(result.errorReason, reason)
      } finally {
        await robot.stop()
      }
    })
  }

  it('loginRefused com a mensagem do legado leva a mensagem no motivo', async () => {
    const fake = new FakeLegacyAdapter()
    fake.failNext(new LegacyError('loginRefused', { fieldMessage: 'Senha expirada.' }))
    const robot = await startRobot({ claims: [claim('c1', 'XET-2026-000301')], adapter: fake })
    try {
      await waitFor(() => robot.xet.results.length === 1, 'o resultado do login recusado')
      const result = robot.xet.results[0]!
      assert.equal(result.errorKind, 'login_refused')
      assert.equal(result.errorReason, 'Senha expirada.')
    } finally {
      await robot.stop()
    }
  })

  const loginCases = [
    {
      title: 'senha recusada leva a mensagem da tela ao XET e ao log "legacy failed"',
      site: { loginErrorMessage: 'Senha expirada.' },
      password: 'senha-errada',
      loginTimeoutMs: 5_000,
      kind: 'login_refused',
      reason: 'Senha expirada.',
    },
    {
      title: 'senha recusada sem mensagem na tela mantém o motivo de sempre',
      site: { loginErrorMessage: '' },
      password: 'senha-errada',
      loginTimeoutMs: 5_000,
      kind: 'login_refused',
      reason: 'Login recusado pelo legado.',
    },
    {
      title: 'login sem resposta no tempo vira unavailable, não login_refused',
      site: { loginDelayMs: 3_000 },
      password: 'segredo-de-teste',
      loginTimeoutMs: 500,
      kind: 'unavailable',
      reason: 'Legado indisponível.',
    },
  ] as const

  for (const { title, site: siteOptions, password, loginTimeoutMs, kind, reason } of loginCases) {
    it(title, async () => {
      const site = await startFakeLegacySite(siteOptions)
      const robot = await startRobot({
        claims: [claim('c1', 'XET-2026-000973')],
        adapterFor: (logger) =>
          new FourRAdapter({ baseUrl: site.baseUrl, user: 'robo', password }, logger, {
            headless: true,
            loginTimeoutMs,
          }),
      })
      try {
        await waitFor(() => robot.xet.results.length === 1, 'o resultado do login', 20_000)
        const result = robot.xet.results[0]!
        assert.equal(result.outcome, 'failed')
        assert.equal(result.errorKind, kind)
        assert.equal(result.errorReason, reason)

        const failed = robot.logs
          .map((line) => JSON.parse(line) as Record<string, unknown>)
          .find((line) => line.event === 'legacy failed')
        assert.ok(failed !== undefined)
        assert.equal(failed.step, 'login')
        assert.equal(failed.errorKind, kind)
        assert.equal(failed.errorReason, reason)
      } finally {
        await robot.stop()
        await site.close()
      }
    })
  }

  it('um lançamento por vez: o segundo só começa depois do primeiro', async () => {
    const inner = new FakeLegacyAdapter()
    let active = 0
    let maxActive = 0
    const events: string[] = []
    const track = async <T>(label: string, action: () => Promise<T>): Promise<T> => {
      active += 1
      maxActive = Math.max(maxActive, active)
      events.push(`start ${label}`)
      await sleep(15)
      try {
        return await action()
      } finally {
        events.push(`end ${label}`)
        active -= 1
      }
    }
    const adapter: LegacyAdapter = {
      find: (protocol) => track(`find ${protocol}`, () => inner.find(protocol)),
      launch: (data) => track(`launch ${data.protocol}`, () => inner.launch(data)),
    }
    const robot = await startRobot({
      claims: [claim('c1', 'XET-2026-000401'), claim('c2', 'XET-2026-000402')],
      adapter,
    })
    try {
      await waitFor(() => robot.xet.results.length === 2, 'os dois resultados')

      assert.equal(maxActive, 1)
      const first = events.indexOf('end launch XET-2026-000401')
      const second = events.indexOf('start launch XET-2026-000402')
      assert.ok(first !== -1 && second !== -1)
      assert.ok(first < second)
    } finally {
      await robot.stop()
    }
  })

  it('falha ao devolver o resultado insiste sem lançar de novo', async () => {
    const robot = await startRobot({
      claims: [claim('c1', 'XET-2026-000500')],
      reportFailures: 2,
      reportRetryMs: 5,
    })
    const fake = robot.adapter as FakeLegacyAdapter
    try {
      await waitFor(() => robot.xet.results.length === 1, 'o resultado aceito depois das falhas')

      assert.equal(robot.xet.reportCalls, 3)
      assert.equal(fake.launches.length, 1)
      assert.deepEqual(robot.xet.results[0], {
        claimId: 'c1',
        outcome: 'launched',
        legacyNumber: '1000',
      })
    } finally {
      await robot.stop()
    }
  })

  it('falha de rede ao devolver o resultado insiste sem lançar de novo', async () => {
    const robot = await startRobot({
      claims: [claim('c1', 'XET-2026-000550')],
      reportNetworkFailures: 2,
      reportRetryMs: 5,
    })
    const fake = robot.adapter as FakeLegacyAdapter
    try {
      await waitFor(
        () => robot.xet.results.length === 1,
        'o resultado aceito depois das quedas de rede',
      )

      assert.equal(robot.xet.reportCalls, 3)
      assert.equal(fake.launches.length, 1)
      assert.deepEqual(robot.xet.results[0], {
        claimId: 'c1',
        outcome: 'launched',
        legacyNumber: '1000',
      })
      const output = robot.logs.join('\n')
      assert.ok(output.includes('result delivery failed'))
      assert.ok(!output.includes('result rejected'))
    } finally {
      await robot.stop()
    }
  })

  const rejections = [
    { status: 400, reason: undefined },
    { status: 401, reason: 'config' },
    { status: 403, reason: 'config' },
    { status: 409, reason: 'reservation' },
    { status: 429, reason: undefined },
  ] as const

  for (const { status, reason } of rejections) {
    it(`devolução recusada com ${status} desiste sem nova tentativa e o laço segue`, async () => {
      const robot = await startRobot({
        claims: [claim('c1', 'XET-2026-000950')],
        reportStatus: status,
        reportRetryMs: 5,
      })
      try {
        // A próxima pergunta ao XET prova que o laço não morreu nem ficou
        // preso no intervalo de nova tentativa da devolução.
        await waitFor(() => robot.xet.nextCalls >= 2, 'a pergunta depois da recusa')
        // Bem mais que o `reportRetryMs`: uma nova tentativa já teria saído.
        await sleep(50)

        assert.equal(robot.xet.reportCalls, 1)
        assert.deepEqual(robot.xet.results, [])
        const rejected = robot.logs
          .map((line) => JSON.parse(line) as Record<string, unknown>)
          .find((entry) => entry.event === 'result rejected')
        assert.ok(rejected !== undefined, 'a linha "result rejected"')
        assert.equal(rejected.claimId, 'c1')
        assert.equal(rejected.protocol, 'XET-2026-000950')
        assert.equal(rejected.status, status)
        assert.equal(rejected.reason, reason)
        assert.ok(!robot.logs.join('\n').includes('result delivery failed'))
      } finally {
        await robot.stop()
      }
    })
  }

  it('sem trabalho espera; wake pergunta na hora', async () => {
    const robot = await startRobot({ claims: [], pollIntervalMs: 60_000 })
    try {
      await waitFor(() => robot.xet.nextCalls === 1, 'a primeira pergunta')
      await sleep(50)
      assert.equal(robot.xet.nextCalls, 1, 'não pergunta antes do minuto')

      robot.gate.trigger()
      await waitFor(() => robot.xet.nextCalls === 2, 'a pergunta depois do wake')
    } finally {
      await robot.stop()
    }
  })

  it('a senha do legado não aparece em log nem no resultado', async () => {
    const password = 'senha-super-secreta-do-legado'
    const adapter: LegacyAdapter = {
      find: async () => null,
      launch: async () => {
        throw new Error(`falhou com ${password}`)
      },
    }
    const robot = await startRobot({
      claims: [claim('c1', 'XET-2026-000600')],
      adapter,
      secrets: [password],
    })
    try {
      await waitFor(() => robot.xet.results.length === 1, 'o resultado do erro inesperado')

      const output = robot.logs.join('\n')
      assert.ok(!output.includes(password))
      assert.ok(output.includes('***'))
      assert.equal(robot.xet.results[0]?.claimId, 'c1')
      assert.equal(robot.xet.results[0]?.outcome, 'failed')
      assert.equal(robot.xet.results[0]?.errorKind, 'unknown_result')
      assert.ok(String(robot.xet.results[0]?.errorReason).length > 0)
      assert.ok(!JSON.stringify(robot.xet.results).includes(password))
    } finally {
      await robot.stop()
    }
  })

  it('reserva fora do contrato loga "contrato inválido" e segue', async () => {
    const robot = await startRobot({
      malformedNext: 1,
      claims: [claim('c1', 'XET-2026-000700')],
    })
    try {
      await waitFor(() => robot.xet.results.length === 1, 'o resultado depois da reserva malformada')

      const output = robot.logs.join('\n')
      assert.ok(output.includes('xet contract invalid'))
      assert.ok(!output.includes('xet unavailable'))
      assert.deepEqual(robot.xet.results[0], {
        claimId: 'c1',
        outcome: 'launched',
        legacyNumber: '1000',
      })
    } finally {
      await robot.stop()
    }
  })

  it('encerramento durante o lançamento devolve o resultado numa tentativa sem o signal', async () => {
    let release!: () => void
    let startLaunch!: () => void
    const launchStarted = new Promise<void>((resolve) => {
      startLaunch = resolve
    })
    const adapter: LegacyAdapter = {
      find: async () => null,
      launch: async () => {
        startLaunch()
        await new Promise<void>((resolve) => {
          release = resolve
        })
        return { legacyNumber: '7777' }
      },
    }
    const robot = await startRobot({ claims: [claim('c1', 'XET-2026-000800')], adapter })
    try {
      await launchStarted
      robot.controller.abort()
      release()

      // Espera o laço terminar: assim a conferência do log não corre com a
      // escrita do robô depois que o XET falso registra a devolução.
      await robot.loop
      assert.deepEqual(robot.xet.results, [
        {
          claimId: 'c1',
          outcome: 'launched',
          legacyNumber: '7777',
        },
      ])
      assert.equal(robot.xet.reportCalls, 1)
      assert.ok(robot.logs.join('\n').includes('result delivered'))
    } finally {
      await robot.stop()
    }
  })

  it('encerramento: se a tentativa única falhar, abandona sem insistir', async () => {
    let release!: () => void
    let startLaunch!: () => void
    const launchStarted = new Promise<void>((resolve) => {
      startLaunch = resolve
    })
    const adapter: LegacyAdapter = {
      find: async () => null,
      launch: async () => {
        startLaunch()
        await new Promise<void>((resolve) => {
          release = resolve
        })
        return { legacyNumber: '7777' }
      },
    }
    const robot = await startRobot({
      claims: [claim('c1', 'XET-2026-000900')],
      adapter,
      reportStatus: 503,
    })
    try {
      await launchStarted
      robot.controller.abort()
      release()

      // O laço termina depois da tentativa única; conferir `reportCalls` aqui
      // prova que não houve repetição.
      await robot.loop

      const output = robot.logs.join('\n')
      assert.ok(output.includes('result delivery abandoned'))
      assert.ok(!output.includes('result delivery failed'))
      assert.equal(robot.xet.reportCalls, 1)
      assert.equal(robot.xet.results.length, 0)
    } finally {
      await robot.stop()
    }
  })

  it('abort durante a devolução normal cai na tentativa única de encerramento', async () => {
    const robot = await startRobot({
      claims: [claim('c1', 'XET-2026-001000')],
      holdFirstReport: true,
    })
    try {
      await waitFor(() => robot.xet.reportCalls === 1, 'a primeira devolução em voo')
      robot.controller.abort()
      // Libera só depois que o XET falso viu a conexão cair: a devolução
      // segurada não pode ser gravada depois que o cliente desistiu.
      await robot.xet.releaseAfterAbort()

      await robot.loop

      assert.equal(robot.xet.reportCalls, 2)
      assert.deepEqual(robot.xet.results, [
        { claimId: 'c1', outcome: 'launched', legacyNumber: '1000' },
      ])
      assert.ok(robot.logs.join('\n').includes('result delivered'))
    } finally {
      await robot.stop()
    }
  })

  it('toda linha de erro do laço traz o passo, inclusive "legacy failed"', async () => {
    // O fluxo completo com o adaptador real e a tela falsa: o cliente 999 não
    // existe na lista, então a falha é do passo "cliente".
    const site = await startFakeLegacySite()
    const robot = await startRobot({
      claims: [{ claimId: 'c1', data: { ...sampleData, protocol: 'XET-2026-000658', clientCode: '999' } }],
      adapterFor: (logger) =>
        new FourRAdapter(
          { baseUrl: site.baseUrl, user: 'robo', password: 'segredo-de-teste' },
          logger,
          { headless: true },
        ),
    })
    try {
      await waitFor(
        () => robot.xet.results.length === 1,
        'o resultado do cliente inexistente',
        20_000,
      )

      const errors = robot.logs
        .map((line) => JSON.parse(line) as Record<string, unknown>)
        .filter((line) => line.level === 'error')
      // Toda linha de erro do laço leva `step` preenchido.
      assert.ok(errors.length > 0)
      assert.ok(errors.every((line) => typeof line.step === 'string' && line.step !== ''))

      const adapterError = errors.find((line) => line.event === 'legacy error')
      assert.ok(adapterError !== undefined)
      assert.equal(adapterError.step, 'cliente')
      // O motivo do erro pronto (sem `cause`) também aparece na linha.
      assert.match(
        String(adapterError.message),
        /Cliente não encontrado na lista do legado/,
      )

      const failed = errors.find((line) => line.event === 'legacy failed')
      assert.ok(failed !== undefined)
      assert.equal(failed.step, 'cliente')
      assert.match(String(failed.errorReason), /Cliente não encontrado na lista do legado/)
    } finally {
      await robot.stop()
      await site.close()
    }
  })

  it('falha ao abrir o navegador vira unknown_result, não tela desconhecida', async () => {
    // O robô nem chegou ao legado: o erro original tem de seguir para o laço
    // (unknown_result, a próxima tentativa procura antes de lançar) e não ser
    // trocado por screen_unrecognized, que pausaria a fila.
    const originalLaunch = chromium.launch
    chromium.launch = (async () => {
      throw new Error('navegador não abriu')
    }) as typeof chromium.launch
    const robot = await startRobot({
      claims: [claim('c1', 'XET-2026-000659')],
      adapterFor: (logger) =>
        new FourRAdapter(
          { baseUrl: 'http://localhost:1', user: 'robo', password: 'segredo-de-teste' },
          logger,
          { headless: true },
        ),
    })
    try {
      await waitFor(() => robot.xet.results.length === 1, 'o resultado da falha ao abrir')

      assert.equal(robot.xet.results[0]?.outcome, 'failed')
      assert.equal(robot.xet.results[0]?.errorKind, 'unknown_result')

      const errors = robot.logs
        .map((line) => JSON.parse(line) as Record<string, unknown>)
        .filter((line) => line.level === 'error')
      const openFailure = errors.find((line) => line.event === 'legacy failure')
      assert.ok(openFailure !== undefined, 'a linha "legacy failure"')
      assert.equal(openFailure.step, 'login')
      assert.deepEqual(openFailure.error, {
        name: 'Error',
        message: 'navegador não abriu',
      })
      // Erro que não é do legado: o laço registra como falha inesperada e
      // devolve unknown_result, sem pausar a fila.
      const failed = errors.find((line) => line.event === 'launch failed unexpectedly')
      assert.ok(failed !== undefined)
      assert.equal(failed.step, 'login')
    } finally {
      chromium.launch = originalLaunch
      await robot.stop()
    }
  })
})
