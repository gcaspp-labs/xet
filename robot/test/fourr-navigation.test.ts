import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { FourRAdapter } from '../src/legacy/fourr.js'
import { LegacyError } from '../src/legacy/adapter.js'
import { createLogger } from '../src/log.js'
import { isSessionOpen } from './helpers/adapter-session.js'
import { startFakeLegacySite } from './helpers/fake-legacy-site.js'
import { sampleData } from './helpers/sample-data.js'

const silentLogger = {
  info: () => undefined,
  error: () => undefined,
}

const adapterFor = (site: { baseUrl: string }, options: Record<string, unknown> = {}) =>
  new FourRAdapter(
    { baseUrl: site.baseUrl, user: 'robo', password: 'segredo-de-teste' },
    silentLogger,
    { headless: true, ...options },
  )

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
      assert.equal(record.classification, sampleData.classification)
      // O formulário HTTP manda textarea com CRLF; o conteúdo é o mesmo.
      assert.equal(record.request.replaceAll('\r\n', '\n'), sampleData.request)
      assert.equal(record.solution, sampleData.solution)

      assert.deepEqual(await adapter.find(sampleData.protocol), { legacyNumber: '700001' })
      assert.equal(await adapter.find('XET-2026-999999'), null)

      // Cada chamado tem a própria sessão: lançar e procurar duas vezes deu
      // três logins. Nenhum estado (filtro, tela) passa de um para o outro.
      assert.equal(site.loginCount, 3)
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

describe('FourRAdapter: Classificação no 4R', () => {
  it('escolhe a Classificação pelo texto da lista do setor e a envia no lançamento', async () => {
    const site = await startFakeLegacySite()
    const adapter = adapterFor(site, { optionTimeoutMs: 300 })
    try {
      assert.deepEqual(await adapter.launch({ ...sampleData, classification: 'Erros' }), {
        legacyNumber: '700001',
      })
      const [record] = site.launches
      assert.ok(record !== undefined)
      assert.equal(record.classification, 'Erros')
      assert.equal(record.sector, sampleData.sector)
      assert.equal(record.system, sampleData.system)
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('sem classificação deixa o campo em branco no 4R e lança', async () => {
    const site = await startFakeLegacySite()
    const adapter = adapterFor(site)
    try {
      assert.deepEqual(await adapter.launch({ ...sampleData, classification: '' }), {
        legacyNumber: '700001',
      })
      const [record] = site.launches
      assert.ok(record !== undefined)
      assert.equal(record.classification, '')
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('opção ausente vira fieldRefused com o motivo exato, sem clicar em Confirmar', async () => {
    const site = await startFakeLegacySite()
    const adapter = adapterFor(site, { optionTimeoutMs: 300 })
    try {
      await assert.rejects(
        () => adapter.launch({ ...sampleData, classification: 'Classificação Inexistente' }),
        (error: unknown) =>
          error instanceof LegacyError &&
          error.code === 'fieldRefused' &&
          error.fieldMessage ===
            'Classificação não encontrada no legado: Classificação Inexistente no setor Setor de Teste',
      )
      assert.equal(site.launches.length, 0)
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('a lista de Classificação é a do setor escolhido', async () => {
    const site = await startFakeLegacySite()
    const adapter = adapterFor(site)
    try {
      assert.deepEqual(
        await adapter.launch({
          ...sampleData,
          sector: 'Setor Outro',
          classification: 'Classificação do Outro',
        }),
        { legacyNumber: '700001' },
      )
      const [record] = site.launches
      assert.ok(record !== undefined)
      assert.equal(record.sector, 'Setor Outro')
      assert.equal(record.classification, 'Classificação do Outro')
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('classificação de outro setor não é encontrada no setor do chamado', async () => {
    const site = await startFakeLegacySite()
    const adapter = adapterFor(site, { optionTimeoutMs: 300 })
    try {
      await assert.rejects(
        () => adapter.launch({ ...sampleData, classification: 'Classificação do Outro' }),
        (error: unknown) =>
          error instanceof LegacyError &&
          error.code === 'fieldRefused' &&
          error.fieldMessage ===
            'Classificação não encontrada no legado: Classificação do Outro no setor Setor de Teste',
      )
      assert.equal(site.launches.length, 0)
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('espera a lista de Classificação do setor carregar antes de escolher', async () => {
    const site = await startFakeLegacySite({ classificationDelayMs: 900 })
    const adapter = adapterFor(site, { optionTimeoutMs: 4_000 })
    try {
      assert.deepEqual(await adapter.launch(sampleData), { legacyNumber: '700001' })
      assert.equal(site.launches[0]?.classification, sampleData.classification)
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

  it('senha recusada traz a mensagem que a tela de login mostrou', async () => {
    const site = await startFakeLegacySite({ loginErrorMessage: 'Senha expirada.' })
    const adapter = new FourRAdapter(
      { baseUrl: site.baseUrl, user: 'robo', password: 'senha-errada' },
      silentLogger,
      { headless: true, loginTimeoutMs: 5_000 },
    )
    try {
      await assert.rejects(
        () => adapter.find('XET-2026-000123'),
        (error: unknown) =>
          error instanceof LegacyError &&
          error.code === 'loginRefused' &&
          error.fieldMessage === 'Senha expirada.',
      )
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('senha recusada sem mensagem na tela chega como loginRefused sem mensagem', async () => {
    const site = await startFakeLegacySite({ loginErrorMessage: '' })
    const adapter = new FourRAdapter(
      { baseUrl: site.baseUrl, user: 'robo', password: 'senha-errada' },
      silentLogger,
      { headless: true, loginTimeoutMs: 5_000 },
    )
    try {
      await assert.rejects(
        () => adapter.find('XET-2026-000123'),
        (error: unknown) =>
          error instanceof LegacyError &&
          error.code === 'loginRefused' &&
          error.fieldMessage === undefined,
      )
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('login aceito com alerta na página seguinte permite consultar o protocolo', async () => {
    const site = await startFakeLegacySite({ postLoginAlert: true })
    const adapter = adapterFor(site)
    try {
      assert.equal(await adapter.find(sampleData.protocol), null)
      assert.equal(site.loginCount, 1)
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('login sem resposta do legado no tempo chega como unavailable', async () => {
    const site = await startFakeLegacySite({ loginDelayMs: 3_000 })
    const adapter = new FourRAdapter(
      { baseUrl: site.baseUrl, user: 'robo', password: 'segredo-de-teste' },
      silentLogger,
      { headless: true, loginTimeoutMs: 500 },
    )
    try {
      await assert.rejects(
        () => adapter.find('XET-2026-000123'),
        (error: unknown) => error instanceof LegacyError && error.code === 'unavailable',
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

/**
 * A sessão por chamado e a busca que não herda o filtro guardado pelo 4R. O
 * bug: a segunda procura no mesmo navegador achava a lista já filtrada e vazia,
 * não mudava e terminava em tela desconhecida.
 */
describe('FourRAdapter: sessão por chamado e filtro da busca', () => {
  it('procura um protocolo não lançado e lança o mesmo chamado na mesma sessão, com o filtro já preenchido', async () => {
    const site = await startFakeLegacySite()
    const adapter = adapterFor(site)
    try {
      // A procura deixa o protocolo no filtro SOLICITAÇÃO.
      assert.equal(await adapter.find(sampleData.protocol), null)
      // O lançamento do mesmo chamado usa essa sessão; o retorno para a lista
      // abre filtrado, e o robô precisa limpar o campo antes de procurar.
      assert.deepEqual(await adapter.launch(sampleData), { legacyNumber: '700001' })
      assert.equal(site.launches.length, 1)
      // Uma sessão para o chamado inteiro: um login na procura, nenhum no lançamento.
      assert.equal(site.loginCount, 1)
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('limpa o filtro da busca anterior antes de procurar de novo', async () => {
    // A lista volta com o filtro que a procura deixou; o lançamento do mesmo
    // chamado precisa limpar o campo antes de procurar de novo.
    const site = await startFakeLegacySite()
    const adapter = adapterFor(site)
    try {
      assert.equal(await adapter.find(sampleData.protocol), null)
      assert.deepEqual(await adapter.launch(sampleData), { legacyNumber: '700001' })
      assert.equal(site.loginCount, 1)
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('não herda filtro, tela nem sessão de um chamado para o próximo', async () => {
    const site = await startFakeLegacySite()
    const adapter = adapterFor(site)
    try {
      assert.deepEqual(await adapter.launch(sampleData), { legacyNumber: '700001' })
      // Esta procura deixa o filtro preenchido na sessão dela, que é descartada.
      assert.deepEqual(await adapter.find(sampleData.protocol), { legacyNumber: '700001' })
      // Um protocolo desconhecido tem de ser "não encontrado", não tela
      // desconhecida por causa do filtro deixado para trás.
      assert.equal(await adapter.find('XET-2026-999999'), null)
      assert.deepEqual(await adapter.find(sampleData.protocol), { legacyNumber: '700001' })
      // Lançar e procurar três vezes: quatro logins, um por chamado.
      assert.equal(site.loginCount, 4)
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('ignora tabela de layout fora da grade: lista vazia é "não encontrado", nunca tela desconhecida', async () => {
    // A tela falsa tem uma tabela de duas colunas fora de #GridContainerTbl,
    // como a lista real tem. Ela não pode contar como linha de dado: a grade
    // vazia com o filtro aplicado é "nunca foi lançado".
    const site = await startFakeLegacySite()
    const adapter = adapterFor(site, { findTimeoutMs: 6_000 })
    try {
      assert.equal(await adapter.find('XET-2026-999999'), null)
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('reconhece a busca respondida sem recarregar a página inteira', async () => {
    // A GeneXus pode devolver a consulta atualizando a grade no mesmo
    // documento. O robô não pode depender só de o documento trocar para saber
    // que a lista respondeu.
    const site = await startFakeLegacySite({ asyncSearch: true })
    const adapter = adapterFor(site, { findTimeoutMs: 10_000 })
    try {
      assert.deepEqual(await adapter.launch(sampleData), { legacyNumber: '700001' })
      assert.deepEqual(await adapter.find(sampleData.protocol), { legacyNumber: '700001' })
      assert.equal(await adapter.find('XET-2026-999999'), null)
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('navegação por hash ou pushState, sem grade nova, não conta como recarga da lista', async () => {
    // A GeneXus muda só o endereço e traz a grade alguns segundos depois. Se a
    // navegação no mesmo documento contasse como recarga, o robô acharia que a
    // lista respondeu e concluiria "nunca foi lançado" antes de a linha chegar.
    const seeded = [
      {
        status: 'A',
        finishedAt: '02/12/2026 14:30',
        contactName: sampleData.contactName,
        clientCode: sampleData.clientCode,
        sector: sampleData.sector,
        user: sampleData.user,
        system: sampleData.system,
        classification: '',
        request: sampleData.request,
        solution: sampleData.solution,
      },
    ]
    for (const mode of ['hash', 'pushState'] as const) {
      const site = await startFakeLegacySite({
        sameDocumentSearch: mode,
        gridDelayMs: 4_500,
        seedLaunches: seeded,
      })
      const adapter = adapterFor(site, { findTimeoutMs: 20_000 })
      try {
        assert.deepEqual(
          await adapter.find(sampleData.protocol),
          { legacyNumber: '700001' },
          `navegação por ${mode}: a linha atrasada da busca não pode virar "não encontrado"`,
        )
        assert.ok(
          site.liveSearchCount > 0,
          `navegação por ${mode}: a busca não passou pelo mesmo documento`,
        )
      } finally {
        await adapter.close()
        await site.close()
      }
    }
  })

  it('erro na procura fecha a sessão antes de devolver o erro', async () => {
    const site = await startFakeLegacySite({ ignoreSearch: true })
    const adapter = adapterFor(site, { findTimeoutMs: 1_200 })
    try {
      await assert.rejects(
        () => adapter.find('XET-2026-999999'),
        (error: unknown) => error instanceof LegacyError && error.code === 'screenUnknown',
      )
      assert.equal(isSessionOpen(adapter), false)
      // A procura seguinte abre sessão nova: a que falhou não é reaproveitada.
      await assert.rejects(
        () => adapter.find('XET-2026-999999'),
        (error: unknown) => error instanceof LegacyError && error.code === 'screenUnknown',
      )
      assert.equal(site.loginCount, 2)
      assert.equal(isSessionOpen(adapter), false)
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('close encerra a sessão que a procura deixou aberta', async () => {
    const site = await startFakeLegacySite()
    const adapter = adapterFor(site)
    try {
      assert.equal(await adapter.find('XET-2026-999999'), null)
      // A procura que não achou deixa a sessão para o lançamento do mesmo
      // chamado; se ele não vier, o `close` a encerra.
      assert.equal(isSessionOpen(adapter), true)
      await adapter.close()
      assert.equal(isSessionOpen(adapter), false)
      // Fechar de novo não quebra nada.
      await adapter.close()
      assert.deepEqual(await adapter.launch(sampleData), { legacyNumber: '700001' })
      assert.equal(site.loginCount, 2)
      assert.equal(isSessionOpen(adapter), false)
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('não usa a sessão de um protocolo no lançamento de outro', async () => {
    const site = await startFakeLegacySite()
    const adapter = adapterFor(site)
    const other = {
      ...sampleData,
      protocol: 'XET-2026-000999',
      request: 'Assunto de teste\n\nProtocolo: XET-2026-000999',
    }
    try {
      assert.equal(await adapter.find(sampleData.protocol), null)
      assert.equal(isSessionOpen(adapter), true)
      // A sessão aberta é do chamado anterior: o lançamento abre a dele.
      assert.deepEqual(await adapter.launch(other), { legacyNumber: '700001' })
      assert.equal(site.loginCount, 2)
      assert.equal(isSessionOpen(adapter), false)
    } finally {
      await adapter.close()
      await site.close()
    }
  })
})

/**
 * O log do #658: toda linha de erro leva a hora e o passo da tela em que o
 * robô estava, com o motivo original, e o erro de de-para leva os nomes que a
 * lista oferecia.
 */
describe('FourRAdapter: passo, hora e nomes da lista no log', () => {
  const recorder = () => {
    const lines: string[] = []
    return { lines, logger: createLogger({ write: (line) => lines.push(line) }) }
  }

  const errorLines = (lines: readonly string[]): Record<string, unknown>[] =>
    lines
      .map((line) => JSON.parse(line) as Record<string, unknown>)
      .filter((line) => line.level === 'error')

  it('loga o passo do login quando o legado recusa a senha', async () => {
    const site = await startFakeLegacySite()
    const { lines, logger } = recorder()
    const adapter = new FourRAdapter(
      { baseUrl: site.baseUrl, user: 'robo', password: 'senha-errada' },
      logger,
      { headless: true, loginTimeoutMs: 500 },
    )
    try {
      await assert.rejects(
        () => adapter.find(sampleData.protocol),
        (error: unknown) => error instanceof LegacyError && error.code === 'loginRefused',
      )
      const errors = errorLines(lines)
      assert.ok(errors.length > 0)
      // Toda linha de erro tem hora e passo; o da entrada é o login.
      assert.ok(errors.every((line) => typeof line.time === 'string' && line.time !== ''))
      assert.ok(errors.every((line) => typeof line.step === 'string' && line.step !== ''))
      assert.ok(errors.some((line) => line.step === 'login' && line.code === 'loginRefused'))
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('loga o passo do preenchimento e os nomes que a lista oferecia (usuário fora do de-para)', async () => {
    const site = await startFakeLegacySite()
    const { lines, logger } = recorder()
    const adapter = new FourRAdapter(
      { baseUrl: site.baseUrl, user: 'robo', password: 'segredo-de-teste' },
      logger,
      { headless: true, optionTimeoutMs: 300 },
    )
    try {
      await assert.rejects(
        () => adapter.launch({ ...sampleData, user: 'Atendente Inexistente' }),
        (error: unknown) =>
          error instanceof LegacyError &&
          error.code === 'fieldRefused' &&
          error.fieldMessage === 'Usuário não encontrado na lista do legado',
      )
      const error = errorLines(lines).find((line) => line.event === 'legacy error')
      assert.ok(error !== undefined)
      assert.equal(error.step, 'usuario')
      assert.equal(error.field, 'Usuário')
      assert.equal(error.value, 'Atendente Inexistente')
      assert.deepEqual(error.options, ['SELECIONE', 'Atendente de Teste', 'Atendente Dois'])
      assert.equal(site.launches.length, 0)
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('loga o passo da busca e o motivo original quando a lista não responde', async () => {
    const site = await startFakeLegacySite({ ignoreSearch: true })
    const { lines, logger } = recorder()
    const adapter = new FourRAdapter(
      { baseUrl: site.baseUrl, user: 'robo', password: 'segredo-de-teste' },
      logger,
      { headless: true, findTimeoutMs: 1_200 },
    )
    try {
      await assert.rejects(
        () => adapter.find(sampleData.protocol),
        (error: unknown) => error instanceof LegacyError && error.code === 'screenUnknown',
      )
      const error = errorLines(lines).find((line) => line.event === 'legacy error')
      assert.ok(error !== undefined)
      assert.equal(error.step, 'busca')
      const cause = error.cause as { message?: string } | undefined
      assert.match(String(cause?.message), /busca do protocolo/)
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('mantém o motivo no log quando o LegacyError pronto não tem cause', async () => {
    // "Cliente não encontrado" é um `fieldRefused` criado sem `cause`: a
    // mensagem do próprio erro é o único lugar com o motivo.
    const site = await startFakeLegacySite()
    const { lines, logger } = recorder()
    const adapter = new FourRAdapter(
      { baseUrl: site.baseUrl, user: 'robo', password: 'segredo-de-teste' },
      logger,
      { headless: true },
    )
    try {
      await assert.rejects(
        () => adapter.launch({ ...sampleData, clientCode: '999' }),
        (error: unknown) =>
          error instanceof LegacyError &&
          error.code === 'fieldRefused' &&
          error.fieldMessage === 'Cliente não encontrado na lista do legado',
      )
      const error = errorLines(lines).find((line) => line.event === 'legacy error')
      assert.ok(error !== undefined)
      assert.equal(error.step, 'cliente')
      assert.equal(error.cause, undefined)
      assert.match(String(error.message), /Cliente não encontrado na lista do legado/)
    } finally {
      await adapter.close()
      await site.close()
    }
  })
})

describe('FourRAdapter: formatos da linha do protocolo', () => {
  const seededLaunch = (request: string) => ({
    status: 'A',
    finishedAt: '02/12/2026 14:30',
    contactName: sampleData.contactName,
    clientCode: sampleData.clientCode,
    sector: sampleData.sector,
    user: sampleData.user,
    system: sampleData.system,
    classification: '',
    request,
    solution: sampleData.solution,
  })

  it('acha um chamado lançado no formato novo', async () => {
    const site = await startFakeLegacySite({
      seedLaunches: [
        seededLaunch(`Assunto de teste\n\nProtocolo: ${sampleData.protocol}`),
      ],
    })
    const adapter = adapterFor(site)
    try {
      assert.deepEqual(await adapter.find(sampleData.protocol), { legacyNumber: '700001' })
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('acha um chamado lançado no formato antigo, com "XET" na linha', async () => {
    const site = await startFakeLegacySite({
      seedLaunches: [
        seededLaunch(`Assunto de teste\n\nProtocolo XET: ${sampleData.protocol}`),
      ],
    })
    const adapter = adapterFor(site)
    try {
      assert.deepEqual(await adapter.find(sampleData.protocol), { legacyNumber: '700001' })
    } finally {
      await adapter.close()
      await site.close()
    }
  })

  it('não confunde um protocolo que só começa igual', async () => {
    const longer = `${sampleData.protocol}4`
    const other = 'XET-2026-999999'
    const site = await startFakeLegacySite({
      seedLaunches: [
        seededLaunch(`Assunto de teste\n\nProtocolo: ${longer}`),
        seededLaunch(`Outro assunto\n\nProtocolo: ${other}`),
      ],
    })
    const adapter = adapterFor(site)
    try {
      assert.equal(await adapter.find(sampleData.protocol), null)
    } finally {
      await adapter.close()
      await site.close()
    }
  })
})
