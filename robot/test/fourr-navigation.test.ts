import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { FourRAdapter } from '../src/legacy/fourr.js'
import { LegacyError } from '../src/legacy/adapter.js'
import { startFakeLegacySite } from './helpers/fake-legacy-site.js'
import { sampleData } from './helpers/sample-data.js'

const silentLogger = {
  info: () => undefined,
  error: () => undefined,
}

/**
 * Prova a navegação do adaptador real contra a tela falsa: login, aviso do
 * aniversariante, menu Movimento → Atendimentos → Técnicos, o "+" e a lista
 * com o filtro da Solicitação. Nada disso toca no legado da 4R.
 */
describe('FourRAdapter contra a tela falsa', () => {
  it('entra, fecha o aviso, navega até o cadastro, lança e procura pelo protocolo', async () => {
    const site = await startFakeLegacySite()
    const adapter = new FourRAdapter(
      { baseUrl: site.baseUrl, user: 'robo', password: 'segredo-de-teste' },
      silentLogger,
      { headless: true },
    )

    try {
      const launched = await adapter.launch(sampleData)
      assert.deepEqual(launched, { legacyNumber: '700001' })
      assert.equal(site.loginCount, 1)
      assert.equal(site.noticesShown, 1)

      const [record] = site.launches
      assert.ok(record !== undefined)
      // "A" é o valor do CONCLUÍDO na lista Status da tela real.
      assert.equal(record.status, 'A')
      assert.equal(record.finishedAt, '02/12/2026 14:30')
      assert.equal(record.contactName, sampleData.contactName)
      assert.equal(record.clientCode, sampleData.clientCode)
      assert.equal(record.sector, sampleData.sector)
      assert.equal(record.user, sampleData.user)
      assert.equal(record.system, sampleData.system)
      // O formulário HTTP manda textarea com CRLF; o conteúdo é o mesmo.
      assert.equal(record.request.replaceAll('\r\n', '\n'), sampleData.request)
      assert.equal(record.solution, sampleData.solution)

      assert.deepEqual(await adapter.find(sampleData.protocol), { legacyNumber: '700001' })
      assert.equal(await adapter.find('XET-2026-999999'), null)

      // A sessão do contexto foi reaproveitada: só houve um login.
      assert.equal(site.loginCount, 1)
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('espera o menu que só aparece alguns segundos depois do login', async () => {
    // A página inicial real monta o menu por script; logo após o login ele
    // ainda não existe. O adaptador tem de esperar, não desistir.
    const site = await startFakeLegacySite({ menuDelayMs: 2500 })
    const adapter = new FourRAdapter(
      { baseUrl: site.baseUrl, user: 'robo', password: 'segredo-de-teste' },
      silentLogger,
      { headless: true },
    )

    try {
      assert.deepEqual(await adapter.launch(sampleData), { legacyNumber: '700001' })
      assert.equal(site.launches.length, 1)
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('não preenche Concluído quando a tela o entrega desabilitado, e segue', async () => {
    const site = await startFakeLegacySite({ finishedAtReadonly: true })
    const adapter = new FourRAdapter(
      { baseUrl: site.baseUrl, user: 'robo', password: 'segredo-de-teste' },
      silentLogger,
      { headless: true },
    )

    try {
      const launched = await adapter.launch(sampleData)
      assert.deepEqual(launched, { legacyNumber: '700001' })
      const [record] = site.launches
      assert.ok(record !== undefined)
      assert.equal(record.finishedAt, '')
      assert.equal(record.request.replaceAll('\r\n', '\n'), sampleData.request)
    } finally {
      await adapter.close()
      await site.close()
    }
  })
})

/**
 * Os achados da revisão: cliente fora da primeira página, valor sem par na
 * lista (erro de de-para, não tela desconhecida), busca que não responde e os
 * dois erros de entrada (login recusado e legado fora do ar).
 */
describe('FourRAdapter: erros e listas do legado', () => {
  const adapterFor = (site: { baseUrl: string }, options: Record<string, unknown> = {}) =>
    new FourRAdapter(
      { baseUrl: site.baseUrl, user: 'robo', password: 'segredo-de-teste' },
      silentLogger,
      { headless: true, ...options },
    )

  it('acha a chave do cliente numa página depois da primeira', async () => {
    const site = await startFakeLegacySite()
    const adapter = adapterFor(site)
    try {
      const launched = await adapter.launch({ ...sampleData, clientCode: '333' })
      assert.deepEqual(launched, { legacyNumber: '700001' })
      assert.equal(site.launches[0]?.clientCode, '333')
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('acha a chave do cliente numa página depois da primeira com a grade demorando a desenhar', async () => {
    // A GeneXus mostra a grade vazia enquanto busca. Sem esperar as linhas da
    // "Pesquisa de Clientes", o robô concluiria "Cliente não encontrado".
    const site = await startFakeLegacySite({ gridDelayMs: 1_500 })
    const adapter = adapterFor(site, { clientGridTimeoutMs: 8_000 })
    try {
      const launched = await adapter.launch({ ...sampleData, clientCode: '333' })
      assert.deepEqual(launched, { legacyNumber: '700001' })
      assert.equal(site.launches[0]?.clientCode, '333')
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('grade da pesquisa que não fica pronta vira tela desconhecida, nunca "Cliente não encontrado"', async () => {
    const site = await startFakeLegacySite({ gridDelayMs: 5_000 })
    const adapter = adapterFor(site, { clientGridTimeoutMs: 700 })
    try {
      await assert.rejects(
        () => adapter.launch({ ...sampleData, clientCode: '111' }),
        (error: unknown) => error instanceof LegacyError && error.code === 'screenUnknown',
      )
      assert.equal(site.launches.length, 0)
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('lista de clientes vazia, depois de estável, vira "Cliente não encontrado"', async () => {
    // A grade vazia enquanto busca não é lista vazia; a lista de verdade vazia
    // é: o cliente não está em página nenhuma e o robô não lança.
    const site = await startFakeLegacySite({ emptyClientLookup: true })
    const adapter = adapterFor(site)
    try {
      await assert.rejects(
        () => adapter.launch({ ...sampleData, clientCode: '111' }),
        (error: unknown) =>
          error instanceof LegacyError &&
          error.code === 'fieldRefused' &&
          error.fieldMessage === 'Cliente não encontrado na lista do legado',
      )
      assert.equal(site.launches.length, 0)
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('lista de clientes vazia que demora a desenhar só vira "Cliente não encontrado" depois de estável', async () => {
    // A grade vazia enquanto busca não é lista vazia: aqui a própria lista vazia
    // só aparece depois do atraso. O robô tem de esperar a grade desenhar e ficar
    // estável, sem responder "Cliente não encontrado" durante o carregamento.
    const site = await startFakeLegacySite({ emptyClientLookup: true, gridDelayMs: 4_000 })
    const adapter = adapterFor(site, { clientGridTimeoutMs: 10_000 })
    try {
      await assert.rejects(
        () => adapter.launch({ ...sampleData, clientCode: '111' }),
        (error: unknown) =>
          error instanceof LegacyError &&
          error.code === 'fieldRefused' &&
          error.fieldMessage === 'Cliente não encontrado na lista do legado',
      )
      const servedAt = site.clientLookupServedAt
      assert.ok(servedAt !== undefined)
      // Se tivesse concluído com a grade ainda carregando, a resposta chegaria
      // antes de a lista vazia aparecer (o atraso é maior que a espera de
      // estabilidade sozinha).
      assert.ok(
        Date.now() - servedAt >= 4_000,
        `respondeu ${String(Date.now() - servedAt)} ms depois de servir a pesquisa, antes do atraso`,
      )
      assert.equal(site.launches.length, 0)
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('grade com paginação e sem linhas recebe os clientes antes de estabilizar, e lança', async () => {
    // A tela pode desenhar a barra de páginas antes do resultado. Grade vazia
    // com paginação, mas com os clientes chegando antes de SEARCH_SETTLE_MS,
    // não é lista vazia: o robô tem de esperar as linhas e achar o cliente.
    const site = await startFakeLegacySite({ clientRowsDelayMs: 1_500 })
    const adapter = adapterFor(site, { clientGridTimeoutMs: 8_000 })
    try {
      const launched = await adapter.launch({ ...sampleData, clientCode: '111' })
      assert.deepEqual(launched, { legacyNumber: '700001' })
      assert.equal(site.launches[0]?.clientCode, '111')
      const servedAt = site.clientLookupServedAt
      assert.ok(servedAt !== undefined)
      // Se tivesse lido a grade vazia com paginação, teria respondido antes de
      // os clientes chegarem.
      assert.ok(
        Date.now() - servedAt >= 1_500,
        `respondeu ${String(Date.now() - servedAt)} ms depois de servir a pesquisa, antes das linhas`,
      )
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('botão "Próximo" que não deixa conferir o estado vira tela desconhecida, nunca "Cliente não encontrado"', async () => {
    // Sem conseguir provar que não há próxima página, "Cliente não encontrado"
    // seria um erro falso: a tela é desconhecida.
    const site = await startFakeLegacySite({ unreadableNextButton: true })
    const adapter = adapterFor(site)
    try {
      await assert.rejects(
        () => adapter.launch({ ...sampleData, clientCode: '333' }),
        (error: unknown) => error instanceof LegacyError && error.code === 'screenUnknown',
      )
      assert.equal(site.launches.length, 0)
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('cliente fora de todas as páginas vira fieldRefused, sem lançar', async () => {
    const site = await startFakeLegacySite()
    const adapter = adapterFor(site)
    try {
      await assert.rejects(
        () => adapter.launch({ ...sampleData, clientCode: '999' }),
        (error: unknown) =>
          error instanceof LegacyError &&
          error.code === 'fieldRefused' &&
          error.fieldMessage === 'Cliente não encontrado na lista do legado',
      )
      assert.equal(site.launches.length, 0)
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('setor usuário e sistema fora da lista viram fieldRefused com a mensagem do campo', async () => {
    const cases = [
      { data: { sector: 'Setor Inexistente' }, message: 'Setor não encontrado na lista do legado' },
      { data: { user: 'Atendente Inexistente' }, message: 'Usuário não encontrado na lista do legado' },
      { data: { system: 'Sistema Inexistente' }, message: 'Sistema não encontrado na lista do legado' },
    ]
    for (const item of cases) {
      const site = await startFakeLegacySite()
      const adapter = adapterFor(site, { optionTimeoutMs: 300 })
      try {
        await assert.rejects(
          () => adapter.launch({ ...sampleData, ...item.data }),
          (error: unknown) =>
            error instanceof LegacyError &&
            error.code === 'fieldRefused' &&
            error.fieldMessage === item.message,
        )
        assert.equal(site.launches.length, 0)
      } finally {
        await adapter.close()
        await site.close()
      }
    }
  })

  it('não diz "nunca foi lançado" enquanto a grade ainda está carregando', async () => {
    // A recarga da GeneXus mostra a grade vazia e traz a linha 1,5 s depois.
    // Com uma janela curta, o robô concluiria "nunca foi lançado" no meio disso.
    const site = await startFakeLegacySite({ gridDelayMs: 1_500 })
    const adapter = adapterFor(site, { findTimeoutMs: 8_000 })
    try {
      assert.deepEqual(await adapter.launch(sampleData), { legacyNumber: '700001' })
      assert.deepEqual(await adapter.find(sampleData.protocol), { legacyNumber: '700001' })
      assert.equal(await adapter.find('XET-2026-999999'), null)
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('busca que não termina devolve erro, nunca "nunca foi lançado"', async () => {
    // A lista ignora o filtro: as linhas não mudam e não têm o protocolo.
    const site = await startFakeLegacySite({ ignoreSearch: true })
    const adapter = adapterFor(site, { findTimeoutMs: 1_200 })
    try {
      assert.deepEqual(await adapter.launch(sampleData), { legacyNumber: '700001' })
      await assert.rejects(
        () => adapter.find('XET-2026-999999'),
        (error: unknown) => error instanceof LegacyError && error.code === 'screenUnknown',
      )
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('senha errada chega como loginRefused', async () => {
    const site = await startFakeLegacySite()
    const adapter = new FourRAdapter(
      { baseUrl: site.baseUrl, user: 'robo', password: 'senha-errada' },
      silentLogger,
      { headless: true, loginTimeoutMs: 500 },
    )
    try {
      await assert.rejects(
        () => adapter.find('XET-2026-000123'),
        (error: unknown) => error instanceof LegacyError && error.code === 'loginRefused',
      )
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('legado fora do ar chega como unavailable', async () => {
    const site = await startFakeLegacySite()
    const { baseUrl } = site
    await site.close()
    const adapter = new FourRAdapter(
      { baseUrl, user: 'robo', password: 'segredo-de-teste' },
      silentLogger,
      { headless: true },
    )
    try {
      await assert.rejects(
        () => adapter.find('XET-2026-000123'),
        (error: unknown) => error instanceof LegacyError && error.code === 'unavailable',
      )
    } finally {
      await adapter.close()
    }
  })
})
