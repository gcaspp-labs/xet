// Base das jornadas: navegador, dados de teste, celular simulado, banco só de leitura e evidências.
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

function env(name) {
  const value = process.env[name]
  if (!value) {
    throw new Error(`${name} não definido: rode a jornada por scripts/drive.sh.`)
  }
  return value
}

const root = env('VERIFY_APP_ROOT')
const baseURL = env('VERIFY_APP_BASE_URL')
const evidenceRoot = env('VERIFY_APP_EVIDENCE_DIR')
const container = env('VERIFY_APP_CONTAINER')
const adminEmail = env('VERIFY_APP_ADMIN_EMAIL')
const adminPassword = env('ADMIN_PASSWORD')
const userPassword = env('USER_PASSWORD')
const commit = env('VERIFY_APP_COMMIT')
const runId = env('VERIFY_APP_RUN_ID')
const recordVideo = process.env.VERIFY_APP_VIDEO === '1'

// O Playwright é dependência do frontend, e este arquivo fica fora dele.
const {
  chromium,
  expect: playwrightExpect,
  request,
} = createRequire(path.join(root, 'frontend', 'package.json'))('@playwright/test')

// Folga para as paradas de 5 a 6 s que esta máquina tem com a memória no limite.
const TIMEOUT = 20_000
export const expect = playwrightExpect.configure({ timeout: TIMEOUT })

// As três áreas da tela Chamados que as jornadas procuram pelo papel: a lista de Meus chamados,
// a coluna da direita (Fila, Pendentes e Assuntos são abas dela) e a conversa do chamado aberto.
export const mineOf = (page) => page.getByRole('region', { name: /^Meus chamados/ })
export const panelOf = (page) =>
  page.getByRole('region', { name: 'Fila, pendentes, assuntos e histórico' })
export const conversationOf = (page) => page.getByRole('region', { name: 'Conversa', exact: true })

// A linha do contato na aba aberta da coluna da direita. A aba que não está aberta não entra na
// árvore de acessibilidade: a linha é sempre a da aba atual (Fila, Pendentes ou Assuntos).
export const queueRowOf = (page, contact) =>
  panelOf(page).getByRole('listitem').filter({ hasText: contact.name })

// Em Atendimentos: abre a tela, busca o protocolo e devolve a única linha do resultado.
export async function atendimentosRowOf(page, protocol) {
  await page.getByRole('link', { name: 'Atendimentos', exact: true }).click()
  await expect(page).toHaveURL(/\/atendimentos$/)
  await expect(page.getByRole('heading', { name: 'Atendimentos' })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Buscar chamados' }).fill(protocol)
  const rows = page.getByRole('table').locator('tbody').getByRole('row')
  await expect(rows).toHaveCount(1)
  return rows.first()
}

// A auditoria pode ganhar registros novos ao lado dos esperados. O que se prova é que os esperados
// ("<chamado> <ação>") aparecem nesta ordem relativa, sem quebrar por uma ação a mais no meio.
export function expectAuditOrder(audit, expected) {
  const entries = audit.map((entry) => `${entry.ticket_id} ${entry.action}`)
  let after = 0
  for (const entry of expected) {
    const index = entries.indexOf(entry, after)
    expect(
      index,
      `registro "${entry}" ausente ou fora de ordem; auditoria: ${entries.join(' | ')}`,
    ).toBeGreaterThanOrEqual(0)
    after = index + 1
  }
}

let counter = Date.now() % 1_000_000

// O caminho da resposta (sem a origem) bate com o filtro declarado em expectStatus: um trecho
// de texto ou uma RegExp.
function pathMatches(filter, url) {
  let pathname
  try {
    pathname = new URL(url).pathname
  } catch {
    pathname = url
  }
  return typeof filter === 'string' ? pathname.includes(filter) : filter.test(pathname)
}

// Escreve no banco da execução, para preparação que ainda não tem rota (a pausa do lançamento
// automático, um setor inativo). Separado do `t.sql`, que é só de leitura. Os valores vão como
// variáveis do psql, escritas `:'nome'` no texto, como em `sql`: o psql cita o valor como literal,
// então um nome com apóstrofo não quebra a consulta.
export function writeDb(query, params = {}) {
  const variables = Object.entries(params).flatMap(([name, value]) => ['-v', `${name}=${value}`])
  execFileSync(
    'docker',
    [
      'exec',
      '-i',
      container,
      'psql',
      '-U',
      'xet',
      '-d',
      'xet',
      '-At',
      '-v',
      'ON_ERROR_STOP=1',
      ...variables,
    ],
    { encoding: 'utf8', input: `${query}\n` },
  )
}

// Sufixo único: uma jornada pode ser repetida no mesmo banco.
export function uniqueId() {
  counter += 1
  return (
    String(counter).padStart(6, '0') +
    Math.floor(Math.random() * 1000)
      .toString()
      .padStart(3, '0')
  )
}

class Journey {
  constructor(name) {
    this.name = name
    this.dir = path.join(evidenceRoot, name)
    rmSync(this.dir, { recursive: true, force: true })
    mkdirSync(this.dir, { recursive: true })
    this.startedAt = new Date()
    this.steps = []
    this.observations = []
    this.problems = []
    // Respostas 5xx que a jornada espera, uma por declaração de expectStatus.
    this.expectedStatuses = []
    this.sessions = []
    this.apiSessions = []
    this.shotCount = 0
    this.error = null
    this.currentStep = null
  }

  async open() {
    // A marca permite ao Cleanup achar o navegador: o Chromium apaga o ambiente que herda.
    this.browser = await chromium.launch({ args: [`--verify-app-run=${runId}`] })
    this.admin = await request.newContext({ baseURL })
    await this.apiOk(
      this.admin.post('/api/auth/login', { data: { email: adminEmail, password: adminPassword } }),
      'login do administrador',
    )
  }

  // Passo da jornada: a primeira falha encerra a jornada, porque os seguintes dependem dele.
  async step(title, body) {
    const step = { title, shots: [], ms: 0, ok: false }
    this.steps.push(step)
    this.currentStep = step
    const start = Date.now()
    try {
      const value = await body()
      step.ok = true
      return value
    } finally {
      step.ms = Date.now() - start
      console.log(`  ${step.ok ? 'ok' : 'FALHOU'}  ${title} (${step.ms} ms)`)
    }
  }

  // Captura o que a pessoa vê agora, com o nome ligado ao passo em andamento.
  async shot(page, label) {
    this.shotCount += 1
    const file = `${String(this.shotCount).padStart(2, '0')}-${label}.png`
    await page.screenshot({ path: path.join(this.dir, file), animations: 'disabled' })
    this.currentStep?.shots.push(file)
    return file
  }

  // Registra um estado final observado, que entra no resumo como prova.
  observe(label, value) {
    this.observations.push({ label, value })
    return value
  }

  // Declara que a próxima resposta com este status é esperada, como a recusa do WhatsApp (502):
  // ela não conta como falha da jornada. Só vale 5xx: um status de sucesso ou de erro do cliente
  // declarado aqui esconderia um problema de verdade, então a chamada falha na hora.
  // Com `path` (trecho do caminho ou RegExp), só a resposta daquela rota é liberada; as outras
  // continuam falhando. Vale por uma resposta; no fim, uma espera que não chegou também vira
  // problema, para a jornada não passar sem provar o que dizia.
  expectStatus(status, { path: pathFilter } = {}) {
    if (!Number.isInteger(status) || status < 500 || status > 599) {
      throw new Error(
        `t.expectStatus(${status}): só status 5xx são esperados numa jornada; ` +
          'um 4xx ou 2xx declarado aqui esconderia um problema de verdade.',
      )
    }
    if (
      pathFilter !== undefined &&
      !(typeof pathFilter === 'string' && pathFilter.length > 0) &&
      !(pathFilter instanceof RegExp)
    ) {
      throw new Error(
        `t.expectStatus(${status}, { path: ... }): path deve ser um trecho do caminho ` +
          '(/api/...) ou uma RegExp.',
      )
    }
    // RegExp com g ou y guarda o lastIndex entre as conferências: a segunda resposta da mesma
    // rota poderia falhar sem motivo aparente. O filtro fica com uma cópia sem essas flags.
    const filter =
      pathFilter instanceof RegExp
        ? new RegExp(pathFilter.source, pathFilter.flags.replace(/[gy]/g, ''))
        : pathFilter
    this.expectedStatuses.push({ status, path: filter ?? null })
  }

  // Entra pela tela de login, numa sessão isolada dentro do mesmo navegador.
  async signIn(user, { blockRealtime = false, viewport = { width: 1280, height: 800 } } = {}) {
    const context = await this.browser.newContext({
      baseURL,
      viewport,
      locale: 'pt-BR',
      timezoneId: 'America/Sao_Paulo',
      ...(recordVideo
        ? { recordVideo: { dir: path.join(this.dir, 'video-tmp'), size: viewport } }
        : {}),
    })
    const page = await context.newPage()
    page.setDefaultTimeout(TIMEOUT)
    page.on('pageerror', (error) =>
      this.problems.push(`Erro de JavaScript na tela: ${error.message}`),
    )
    page.on('response', (response) => {
      const status = response.status()
      if (status < 500) return
      // A resposta que a jornada esperava (ex.: a recusa do WhatsApp) não é falha. Com path,
      // só a resposta daquela rota é liberada; as outras continuam contando.
      const index = this.expectedStatuses.findIndex(
        (expected) =>
          expected.status === status &&
          (expected.path === null || pathMatches(expected.path, response.url())),
      )
      if (index >= 0) {
        this.expectedStatuses.splice(index, 1)
        return
      }
      this.problems.push(`${status} em ${response.request().method()} ${response.url()}`)
    })
    if (blockRealtime) {
      // Sem o WebSocket, a tela fica desatualizada: é como se chega a uma disputa perdida.
      await page.routeWebSocket(/\/api\/ws$/, () => {})
    }
    await page.goto('/login')
    await page.getByLabel('E-mail').fill(user.email)
    await page.getByLabel('Senha').fill(user.password ?? userPassword)
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expect(page).not.toHaveURL(/\/login$/)
    // Só depois do login: o rastro não guarda a senha.
    await context.tracing.start({ snapshots: true, screenshots: false })
    this.sessions.push({ user, context, page })
    return page
  }

  async openChamados(page) {
    await page.getByRole('link', { name: 'Chamados', exact: true }).click()
    await expect(page).toHaveURL(/\/chamados$/)
    return page
  }

  async closeSession(page) {
    const index = this.sessions.findIndex((session) => session.page === page)
    if (index >= 0) {
      const [session] = this.sessions.splice(index, 1)
      await this.endSession(session)
    }
  }

  async endSession({ user, context, page }) {
    await context.tracing.stop().catch(() => {})
    const video = recordVideo ? page.video() : null
    await context.close().catch(() => {})
    if (video) {
      const target = path.join(this.dir, `video-${user.key ?? 'sessao'}-${++this.shotCount}.webm`)
      renameSync(await video.path(), target)
    }
  }

  // Sessão de API de uma pessoa do setor, para preparar dados pelo que ela pode fazer (assumir,
  // encerrar). É pré-condição, não o que se prova; fecha sozinha ao fim da jornada.
  async apiAs(user) {
    const context = await request.newContext({ baseURL })
    this.apiSessions.push(context)
    await this.apiOk(
      context.post('/api/auth/login', {
        data: { email: user.email, password: user.password ?? userPassword },
      }),
      `login de ${user.email}`,
    )
    return context
  }

  async apiOk(responsePromise, what) {
    const response = await responsePromise
    if (!response.ok()) {
      throw new Error(
        `Pré-condição não atendida (${what}): HTTP ${response.status()} ${await response.text()}`,
      )
    }
    return response
  }

  // O serviço falso de transcrição da instância: segura a resposta (hold), solta (release), força
  // a próxima a falhar (fail) e volta ao normal (reset). É o mesmo falso que o TRANSCRIBER_URL da
  // verificação aponta, para provar o Transcrevendo… e a falha sem depender do tempo.
  async transcriber(action) {
    await this.apiOk(
      this.admin.post(`/api/test/transcriber/${action}`),
      `serviço de transcrição falso: ${action}`,
    )
  }

  // Cria setor e pessoas pela API, como o administrador faria: é pré-condição, não o que se prova.
  async seedSector({ agents = 1, connected = true, modules = [] } = {}) {
    const id = uniqueId()
    const response = await this.apiOk(
      this.admin.post('/api/sectors', { data: { name: `Setor ${id}` } }),
      'criar setor',
    )
    const sector = await response.json()
    const createUser = async (key, role, name) => {
      const email = `${key}.${id}@verify.test`
      await this.apiOk(
        this.admin.post('/api/users', {
          data: { name, email, role, sectorId: sector.id, password: userPassword },
        }),
        `criar usuário ${key}`,
      )
      const created = await this.sql(`select id from users where email = '${email}'`)
      return { key, id: Number(created[0].id), name, email }
    }
    const supervisor = await createUser('supervisor', 'supervisor', `Supervisor ${id}`)
    const people = []
    for (let i = 1; i <= agents; i++) {
      people.push(await createUser(`atendente${i}`, 'agent', `Atendente${i} ${id}`))
    }
    if (connected) {
      await this.apiOk(this.admin.post(`/api/sectors/${sector.id}/connection`), 'conectar setor')
      await this.phone(sector.id).pair()
    }
    for (const name of modules) {
      await this.apiOk(
        this.admin.post(`/api/sectors/${sector.id}/modules`, { data: { name } }),
        `criar módulo ${name}`,
      )
    }
    return { id: sector.id, name: sector.name, supervisor, agents: people }
  }

  // Cadastra um órgão num município carregado pelas migrações.
  async seedOrganization(municipality = 'Itu') {
    const name = `Prefeitura ${uniqueId()}`
    const list = await (
      await this.apiOk(this.admin.get('/api/municipalities'), 'listar municípios')
    ).json()
    await this.apiOk(
      this.admin.post('/api/organizations', {
        data: { name, municipalityId: list.find((item) => item.name === municipality).id },
      }),
      'criar órgão',
    )
    return { name, municipality }
  }

  // Cadastra um contato num órgão e nos setores dados, como o administrador faria: é
  // pré-condição, não o que se prova. Devolve o contato criado pela API.
  async seedContact({ name, phone, organizationId, sectorIds }) {
    const response = await this.apiOk(
      this.admin.post('/api/contacts', {
        data: { name, phone, organizationId, sectorIds },
      }),
      `criar contato ${name}`,
    )
    return response.json()
  }

  customer(name) {
    return { name, phone: `5511${uniqueId().slice(0, 9)}` }
  }

  // O celular do setor e do contato, simulados pelas rotas de teste do adaptador falso.
  phone(sectorId) {
    const call = (action, data) =>
      this.apiOk(
        this.admin.post(`/api/test/messaging/sectors/${sectorId}/${action}`, { data }),
        `celular simulado: ${action}`,
      )
    return {
      pair: (accountId) => call('pair', accountId ? { accountId } : {}),
      nextQR: () => call('qr'),
      drop: () => call('drop'),
      logOut: () => call('logout'),
      unreachable: () => call('unreachable'),
      status: (status, externalMessageIds) => call('status', { status, externalMessageIds }),
      // Devolve o identificador, para repetir a mesma entrega ao testar a idempotência.
      receive: async (customer, body, externalMessageId = `VERIFY-${uniqueId()}`) => {
        await call('receive', {
          externalMessageId,
          phone: customer.phone,
          contactName: customer.name,
          body,
        })
        return externalMessageId
      },
      // Áudio recebido do contato: o conteúdo é um OGG/Opus mínimo e a duração é a que o WhatsApp
      // informa na mensagem (é ela que a regra dos 10 minutos da transcrição lê). Devolve o
      // identificador, como o receive.
      receiveAudio: async (
        customer,
        { durationSeconds = 7, data = 'T2dnUw==' } = {},
        externalMessageId = `VERIFY-${uniqueId()}`,
      ) => {
        await call('receive', {
          externalMessageId,
          phone: customer.phone,
          contactName: customer.name,
          type: 'audio',
          media: { data, mimeType: 'audio/ogg; codecs=opus', durationSeconds },
        })
        return externalMessageId
      },
      // Edição e exclusão para todos de uma mensagem já entregue, pelo contato ou,
      // com fromSector, pelo celular do setor. Repetir o mesmo externalEventId
      // simula a reentrega; at (ISO) simula um evento atrasado.
      edit: (customer, target, body, { externalEventId, fromSector = false, at } = {}) =>
        call('edit', {
          targetExternalMessageId: target,
          phone: customer.phone,
          body,
          externalEventId,
          fromSector,
          at,
        }),
      // A próxima edição ou exclusão para todos do setor falha: recusada pelo WhatsApp
      // ('refused') ou sem resultado conhecido ('uncertain', como um tempo esgotado).
      failNextChange: (result = 'refused') => call('fail-next-change', { result }),
      revoke: (customer, target, { externalEventId, fromSector = false, at } = {}) =>
        call('revoke', {
          targetExternalMessageId: target,
          phone: customer.phone,
          externalEventId,
          fromSector,
          at,
        }),
    }
  }

  // Consulta o banco em transação só de leitura, para provar o estado final. Os valores da consulta
  // vão como variáveis do psql, escritas `:'nome'` no texto: o psql cita o valor como literal, então
  // um nome com apóstrofo não quebra a consulta. A consulta vai pela entrada padrão porque o psql
  // não troca as variáveis de um comando passado por `-c`. ON_ERROR_STOP=1 faz o psql sair com erro
  // e mostrar a mensagem do banco, em vez de devolver saída vazia e esconder a causa.
  sql(query, params = {}) {
    const variables = Object.entries(params).flatMap(([name, value]) => ['-v', `${name}=${value}`])
    const output = execFileSync(
      'docker',
      [
        'exec',
        '-i',
        '-e',
        'PGOPTIONS=-c default_transaction_read_only=on',
        container,
        'psql',
        '-U',
        'xet',
        '-d',
        'xet',
        '-At',
        '-v',
        'ON_ERROR_STOP=1',
        ...variables,
      ],
      {
        encoding: 'utf8',
        input: `select coalesce(json_agg(t), '[]') from (${query}) t;\n`,
      },
    )
    return JSON.parse(output)
  }

  // Na falha, guarda o que cada sessão via, o rastro e o estado da máquina.
  async captureFailure() {
    for (const [index, { user, page, context }] of this.sessions.entries()) {
      const label = user.key ?? `sessao-${index}`
      await page
        .screenshot({ path: path.join(this.dir, `falha-${label}.png`), animations: 'disabled' })
        .catch(() => {})
      const text = await page
        .locator('body')
        .innerText({ timeout: 2000 })
        .catch(() => '')
      writeFileSync(path.join(this.dir, `falha-${label}.txt`), `${page.url()}\n\n${text}\n`)
      await context.tracing
        .stop({ path: path.join(this.dir, `falha-${label}-trace.zip`) })
        .catch(() => {})
      await context.tracing.start({ snapshots: true, screenshots: false }).catch(() => {})
    }
    const memory = spawnSync('sh', ['-c', 'free -m; echo; vmstat 1 3'], { encoding: 'utf8' })
    this.memoryAtFailure = memory.stdout ?? ''
    writeFileSync(path.join(this.dir, 'falha-memoria.txt'), this.memoryAtFailure)
  }

  writeSummary() {
    for (const { status, path: pathFilter } of this.expectedStatuses) {
      const where = pathFilter === null ? '' : ` em ${String(pathFilter)}`
      this.problems.push(`Status ${status} esperado${where} com t.expectStatus e não recebido`)
    }
    const passed = !this.error && this.problems.length === 0
    const seconds = Math.round((Date.now() - this.startedAt.getTime()) / 1000)
    const lines = [
      `# Jornada ${this.name}: ${passed ? 'PASSOU' : 'FALHOU'}`,
      '',
      `Commit \`${commit}\`, início ${this.startedAt.toISOString()}, duração ${seconds} s.`,
      '',
      '### Passos',
      '',
    ]
    this.steps.forEach((step, index) => {
      const shots = step.shots.map((shot) => `\`${shot}\``).join(', ')
      const status = step.ok ? 'ok' : 'FALHOU'
      lines.push(
        `${index + 1}. ${status}: ${step.title} (${step.ms} ms)${shots ? `: ${shots}` : ''}`,
      )
    })
    if (this.error) {
      lines.push('', '### Falha', '', '```text', this.error, '```')
      if (this.memoryAtFailure) {
        lines.push(
          '',
          'Máquina no momento da falha. Num tempo esgotado, confira isto antes de atribuir ao código:',
          '',
          '```text',
          this.memoryAtFailure.trimEnd(),
          '```',
        )
      }
    }
    if (this.problems.length > 0) {
      lines.push('', '### Problemas observados durante a jornada', '')
      this.problems.forEach((problem) => lines.push(`- ${problem}`))
    }
    if (this.observations.length > 0) {
      lines.push('', '### Estado final observado')
      for (const { label, value } of this.observations) {
        lines.push('', `${label}:`, '', '```json', JSON.stringify(value, null, 2), '```')
      }
    }
    writeFileSync(path.join(this.dir, 'summary.md'), `${lines.join('\n')}\n`)
    return passed
  }

  async close() {
    for (const session of this.sessions.splice(0)) {
      await this.endSession(session)
    }
    for (const context of this.apiSessions.splice(0)) {
      await context.dispose().catch(() => {})
    }
    await this.admin?.dispose().catch(() => {})
    await this.browser?.close().catch(() => {})
    rmSync(path.join(this.dir, 'video-tmp'), { recursive: true, force: true })
  }
}

// Roda uma jornada, sempre fechando o navegador e escrevendo o resumo, mesmo na falha.
export async function journey(name, body) {
  const t = new Journey(name)
  try {
    await t.open()
    await body(t)
  } catch (error) {
    t.error = error instanceof Error ? (error.stack ?? error.message) : String(error)
    console.log(t.error)
    await t
      .captureFailure()
      .catch((failure) => console.log(`Evidência da falha incompleta: ${failure}`))
  }
  await t.close()
  const passed = t.writeSummary()
  for (const problem of t.problems) {
    console.log(`  problema: ${problem}`)
  }
  console.log(`  ${passed ? 'PASSOU' : 'FALHOU'}: ${path.join(t.dir, 'summary.md')}`)
  process.exitCode = passed ? 0 : 1
}
