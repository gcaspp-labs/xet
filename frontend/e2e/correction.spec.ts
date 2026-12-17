import { execFileSync } from 'node:child_process'
import { expect, type Locator, request as apiRequest } from '@playwright/test'
import {
  admin,
  adminApi,
  clearSession,
  e2eDbContainer,
  expectLockedDialog,
  json,
  modulesField,
  ok,
  seedClosedTicket,
  seedTransferredTicket,
  signIn,
  test,
  toggleModules,
  userPassword,
} from './fixtures'

test('correção do atendimento encerrado exige motivo e fica na auditoria', async ({
  page,
  baseURL,
}) => {
  const { ticketId, agent, otherAgent, supervisor } = await seedClosedTicket(baseURL!)
  const details = page.getByRole('region', { name: 'Atendimento', exact: true })

  await signIn(page, otherAgent, userPassword)
  await page.goto(`/atendimentos/${ticketId}`)
  await expect(details).toContainText('Contracheque')
  await expect(page.getByRole('button', { name: 'Corrigir' })).toHaveCount(0)
  const blocked = await page.request.post(`/api/tickets/${ticketId}/correct`, {
    data: {
      subject: 'Outro',
      resolution: 'Outra',
      moduleIds: [1],
      organizationId: 1,
      startedAt: new Date(Date.now() - 3_600_000).toISOString(),
      endedAt: new Date(Date.now() - 60_000).toISOString(),
      reason: 'Teste',
    },
  })
  expect(blocked.status()).toBe(403)
  await clearSession(page)

  await signIn(page, agent, userPassword)
  await page.goto(`/atendimentos/${ticketId}`)
  await page.getByRole('button', { name: 'Corrigir' }).click()
  const sheet = page.getByRole('dialog', { name: 'Corrigir atendimento' })
  await expect(sheet.getByLabel('Assunto')).toHaveValue('Contracheque')
  await expect(modulesField(sheet)).toContainText('Folha')
  await expect(modulesField(sheet)).toContainText('Patrimônio')
  await expect(sheet).not.toContainText('Trocar o órgão vale só para este chamado.')
  const box = await sheet.boundingBox()
  expect(Math.round(box!.width)).toBe(720)
  await sheet.getByLabel('Assunto').fill('Segunda via do contracheque')
  await toggleModules(page, sheet, ['Patrimônio'])
  await expect(sheet.getByLabel('Falou com')).toHaveCount(0)
  await sheet.getByRole('button', { name: 'Salvar correção' }).click()
  await expect(sheet).toContainText('Informe o motivo da correção.')

  await sheet.getByLabel('Motivo da correção').fill('Assunto registrado errado.')
  await sheet.getByRole('button', { name: 'Salvar correção' }).click()
  await sheet.getByRole('button', { name: 'Não adicionar' }).click()
  await expect(page.getByText('Atendimento corrigido')).toBeVisible()
  await expect(sheet).toHaveCount(0)

  await expect(details).not.toContainText('Falou com')
  const history = details.getByRole('list', { name: 'Histórico de alterações' })
  const agentName = agent.replace(/^agent\.(\d+)@.*$/, 'agent $1')
  await expect(history).toContainText(agentName)
  await expect(history).toContainText('Motivo: Assunto registrado errado.')
  await expect(history).toContainText('Contracheque → Segunda via do contracheque')
  await expect(history).toContainText('Folha, Patrimônio → Folha')
  await expect(history).not.toContainText('Falou com')
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  await expect(
    conversation.getByRole('listitem', { name: 'Registro do chamado' }).filter({
      hasText: `${agentName} corrigiu o atendimento`,
    }),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Corrigir' }).click()
  await sheet.getByLabel('Motivo da correção').fill('Conferência.')
  await sheet.getByRole('button', { name: 'Salvar correção' }).click()
  await expect(sheet).toContainText('Nenhum dado foi alterado.')
  await clearSession(page)

  await signIn(page, supervisor, userPassword)
  await page.goto(`/atendimentos/${ticketId}`)
  await expect(page.getByRole('button', { name: 'Corrigir' })).toBeVisible()
})

test('o histórico de alterações esconde o "falou com" de correções antigas', async ({
  page,
  baseURL,
}) => {
  const { ticketId, agent } = await seedClosedTicket(baseURL!)
  expect(Number.isSafeInteger(ticketId)).toBeTruthy()
  expect(agent).toMatch(/^[\w.@+-]+$/)
  const legacy = (reason: string, changes: object, createdAt: string) =>
    `INSERT INTO audit_logs (ticket_id, entity_type, entity_id, action, actor_id, reason, changes, created_at)
     VALUES (${ticketId}, 'ticket', ${ticketId}, 'ticket_corrected',
             (SELECT id FROM users WHERE email = '${agent}'),
             '${reason}', '${JSON.stringify(changes)}'::jsonb, '${createdAt}')`
  execFileSync('docker', [
    'exec',
    e2eDbContainer,
    'psql',
    '-U',
    'xet',
    '-d',
    'xet',
    '-v',
    'ON_ERROR_STOP=1',
    '-c',
    legacy(
      'Assunto e quem atendeu.',
      {
        subject: { from: 'Contracheque', to: 'Segunda via' },
        spoke_with: { from: null, to: 'Maria, esposa' },
      },
      '2026-11-01T12:00:00Z',
    ),
    '-c',
    legacy(
      'Só quem atendeu.',
      { spoke_with: { from: 'Maria, esposa', to: 'Rita, filha' } },
      '2026-11-02T12:00:00Z',
    ),
  ])

  const api = await apiRequest.newContext({ baseURL })
  ok(await api.post('/api/auth/login', { data: { email: agent, password: userPassword } }))
  const corrections = await json<{ reason: string; changes: { field: string }[] }[]>(
    await api.get(`/api/tickets/${ticketId}/corrections`),
  )
  await api.dispose()
  expect(corrections.map((c) => c.reason)).toEqual(
    expect.arrayContaining(['Assunto e quem atendeu.', 'Só quem atendeu.']),
  )
  expect(corrections.flatMap((c) => c.changes.map((change) => change.field))).toContain(
    'spoke_with',
  )

  await signIn(page, agent, userPassword)
  await page.goto(`/atendimentos/${ticketId}`)
  const history = page
    .getByRole('region', { name: 'Atendimento', exact: true })
    .getByRole('list', { name: 'Histórico de alterações' })
  await expect(history.getByRole('listitem')).toHaveCount(1)
  await expect(history).toContainText('Motivo: Assunto e quem atendeu.')
  await expect(history).toContainText('Contracheque → Segunda via')
  await expect(history).not.toContainText('Falou com')
  await expect(history).not.toContainText('Maria')
  await expect(history).not.toContainText('Só quem atendeu.')
})

test('correção exige marcar módulo ativo e preserva os módulos antigos', async ({
  page,
  baseURL,
}) => {
  const { ticketId, agent, sector, modules } = await seedClosedTicket(baseURL!)
  const api = await apiRequest.newContext({ baseURL })
  ok(await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } }))
  for (const [index, name] of ['Folha', 'Patrimônio'].entries()) {
    ok(
      await api.put(`/api/sectors/${sector.id}/modules/${modules[index].id}`, {
        data: { name, active: false },
      }),
    )
  }
  const replacement = await json<{ id: number }>(
    await api.post(`/api/sectors/${sector.id}/modules`, { data: { name: 'Novo sistema' } }),
  )
  await signIn(page, agent, userPassword)
  await page.goto(`/atendimentos/${ticketId}`)
  await page.getByRole('button', { name: 'Corrigir' }).click()
  const sheet = page.getByRole('dialog', { name: 'Corrigir atendimento' })
  await sheet.getByLabel('Assunto').fill('Novo assunto')
  await sheet.getByLabel('Motivo da correção').fill('Corrigir assunto.')
  await sheet.getByRole('button', { name: 'Salvar correção' }).click()
  await expect(sheet.getByText('Marque ao menos um módulo ativo para salvar.')).toBeVisible()
  await toggleModules(page, sheet, ['Novo sistema'])
  await sheet.getByRole('button', { name: 'Salvar correção' }).click()
  await sheet.getByRole('button', { name: 'Adicionar', exact: true }).click()
  await expect(page.getByText('Atendimento corrigido')).toBeVisible()
  const result = await json<{ id: number }[]>(
    await page.request.get(`/api/tickets/${ticketId}/modules`),
  )
  expect(result.map((module) => module.id).sort((a, b) => a - b)).toEqual(
    [...modules.map((module) => module.id), replacement.id].sort((a, b) => a - b),
  )
  await api.dispose()
})

test('a janela de correção tem bloqueio', async ({ page, baseURL }) => {
  const { ticketId, agent } = await seedClosedTicket(baseURL!)
  await signIn(page, agent, userPassword)
  await page.goto(`/atendimentos/${ticketId}`)
  await page.getByRole('button', { name: 'Corrigir' }).click()
  await expectLockedDialog(page, page.getByRole('dialog', { name: 'Corrigir atendimento' }), {
    field: 'Motivo da correção',
  })
})

test('etapa transferida sem formulário não tem correção', async ({ page, baseURL }) => {
  const { ticketId, origin } = await seedTransferredTicket(baseURL!)
  const details = page.getByRole('region', { name: 'Atendimento', exact: true })

  for (const email of [origin.agent, origin.supervisor]) {
    await signIn(page, email, userPassword)
    await page.goto(`/atendimentos/${ticketId}`)
    await expect(details).toContainText('Encerrado')
    await expect(page.getByRole('button', { name: 'Corrigir' })).toHaveCount(0)
    const refused = await page.request.post(`/api/tickets/${ticketId}/correct`, {
      data: {
        subject: 'Outro',
        resolution: 'Outra',
        moduleIds: [1],
        organizationId: 1,
        startedAt: new Date(Date.now() - 3_600_000).toISOString(),
        endedAt: new Date(Date.now() - 60_000).toISOString(),
        reason: 'Teste',
      },
    })
    expect(refused.status()).toBe(409)
    expect(await refused.json()).toMatchObject({
      error: 'Chamado transferido para outro setor não é corrigido.',
    })
    await clearSession(page)
  }
})

test('correção põe, troca e tira a classificação e registra no histórico', async ({
  page,
  baseURL,
}) => {
  const { ticketId, agent, sector } = await seedClosedTicket(baseURL!)
  const api = await adminApi(baseURL!)
  const createClassification = async (name: string) =>
    json<{ id: number }>(
      await api.post('/api/classifications', {
        data: { sectorId: sector.id, name, legacyClassification: name },
      }),
    )
  await createClassification('Abertura')
  await createClassification('Dúvidas')
  const antiga = await createClassification('Antiga')
  ok(await api.put(`/api/classifications/${antiga.id}/active`, { data: { active: false } }))
  await api.dispose()

  await signIn(page, agent, userPassword)
  await page.goto(`/atendimentos/${ticketId}`)
  const history = page
    .getByRole('region', { name: 'Atendimento', exact: true })
    .getByRole('list', { name: 'Histórico de alterações' })
  const lastHistory = history.getByRole('listitem').last()

  const openCorrection = async () => {
    await page.getByRole('button', { name: 'Corrigir' }).click()
    const sheet = page.getByRole('dialog', { name: 'Corrigir atendimento' })
    const classification = sheet.getByLabel('Classificação')
    await expect(classification).toBeEnabled()
    return { sheet, classification }
  }
  const save = async (sheet: Locator, reason: string) => {
    await sheet.getByLabel('Motivo da correção').fill(reason)
    await sheet.getByRole('button', { name: 'Salvar correção' }).click()
    await expect(sheet).toHaveCount(0)
  }

  let { sheet, classification } = await openCorrection()
  await expect(classification).toContainText('Selecione a classificação')
  await classification.click()
  await expect(page.getByRole('option', { name: 'Abertura' })).toBeVisible()
  await expect(page.getByRole('option', { name: 'Dúvidas' })).toBeVisible()
  await expect(page.getByRole('option', { name: 'Sem classificação' })).toBeVisible()
  await expect(page.getByRole('option', { name: 'Antiga' })).toHaveCount(0)
  await page.getByRole('option', { name: 'Abertura' }).click()
  await save(sheet, 'Classificação registrada.')
  await expect(lastHistory).toContainText('Classificação')
  await expect(lastHistory).toContainText('Não informado → Abertura')

  ;({ sheet, classification } = await openCorrection())
  await expect(classification).toContainText('Abertura')
  await classification.click()
  await page.getByRole('option', { name: 'Dúvidas' }).click()
  await save(sheet, 'Classificação corrigida.')
  await expect(lastHistory).toContainText('Abertura → Dúvidas')

  ;({ sheet, classification } = await openCorrection())
  await expect(classification).toContainText('Dúvidas')
  await classification.click()
  await page.getByRole('option', { name: 'Sem classificação' }).click()
  await save(sheet, 'Classificação removida.')
  await expect(lastHistory).toContainText('Dúvidas → Não informado')
})

test('correção mantém a classificação desativada e recusa trocar para outra desativada', async ({
  page,
  baseURL,
}) => {
  const { ticketId, agent, sector, modules, organization } = await seedClosedTicket(baseURL!)
  const api = await adminApi(baseURL!)
  const createClassification = async (name: string) =>
    json<{ id: number }>(
      await api.post('/api/classifications', {
        data: { sectorId: sector.id, name, legacyClassification: name },
      }),
    )
  const abertura = await createClassification('Abertura')
  await createClassification('Dúvidas')
  const antiga = await createClassification('Antiga')
  ok(await api.put(`/api/classifications/${antiga.id}/active`, { data: { active: false } }))

  const ticket = await json<{ startedAt: string; endedAt: string }>(
    await api.get(`/api/tickets/${ticketId}`),
  )
  const body = (reason: string, classificationId: number | null, resolution: string) => ({
    subject: 'Contracheque',
    resolution,
    moduleIds: modules.map((module) => module.id),
    organizationId: organization.id,
    classificationId,
    startedAt: ticket.startedAt,
    endedAt: ticket.endedAt,
    reason,
  })
  await signIn(page, agent, userPassword)
  const set = await page.request.post(`/api/tickets/${ticketId}/correct`, {
    data: body('Classificação registrada.', abertura.id, 'Enviada a segunda via.'),
  })
  expect(set.status()).toBe(200)
  ok(await api.put(`/api/classifications/${abertura.id}/active`, { data: { active: false } }))
  await api.dispose()

  await page.goto(`/atendimentos/${ticketId}`)
  await page.getByRole('button', { name: 'Corrigir' }).click()
  const sheet = page.getByRole('dialog', { name: 'Corrigir atendimento' })
  const classification = sheet.getByLabel('Classificação')
  await expect(classification).toBeEnabled()
  await expect(classification).toContainText('Abertura (desativada)')
  await classification.click()
  await expect(page.getByRole('option', { name: 'Abertura (desativada)' })).toBeVisible()
  await expect(page.getByRole('option', { name: 'Dúvidas' })).toBeVisible()
  await expect(page.getByRole('option', { name: 'Sem classificação' })).toBeVisible()
  await expect(page.getByRole('option', { name: 'Antiga' })).toHaveCount(0)
  await page.getByRole('option', { name: 'Abertura (desativada)' }).click()
  await sheet.getByLabel('Resolução').fill('Enviada por e-mail.')
  await sheet.getByLabel('Motivo da correção').fill('Resolução corrigida.')
  await sheet.getByRole('button', { name: 'Salvar correção' }).click()
  await expect(sheet).toHaveCount(0)
  const lastHistory = page
    .getByRole('region', { name: 'Atendimento', exact: true })
    .getByRole('list', { name: 'Histórico de alterações' })
    .getByRole('listitem')
    .last()
  await expect(lastHistory).toContainText('Resolução')
  await expect(lastHistory).not.toContainText('Classificação')

  const detail = await json<{ classification: { id: number; name: string; active: boolean } }>(
    await page.request.get(`/api/tickets/${ticketId}`),
  )
  expect(detail.classification).toMatchObject({
    id: abertura.id,
    name: 'Abertura',
    active: false,
  })

  const refused = await page.request.post(`/api/tickets/${ticketId}/correct`, {
    data: body('Trocar para outra desativada.', antiga.id, 'Enviada a segunda via.'),
  })
  expect(refused.status()).toBe(422)
  expect(await refused.json()).toMatchObject({
    error: 'Escolha uma classificação ativa do setor do chamado.',
  })
})
