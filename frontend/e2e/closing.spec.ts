import { expect, request as apiRequest } from '@playwright/test'
import { format } from 'date-fns'
import {
  admin,
  adminApi,
  defaultMunicipality,
  json,
  municipalityId,
  seedContact,
  seedSector,
  signIn,
  test,
  unique,
  userPassword,
  chooseAction,
  modulesField,
  modulesTrigger,
  openQueued,
  login,
  recordToasts,
  toggleModules,
} from './fixtures'

async function prepare(baseURL: string, sectorId: number) {
  const api = await apiRequest.newContext({ baseURL })
  expect(
    (
      await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } })
    ).ok(),
  ).toBeTruthy()
  expect((await api.post(`/api/sectors/${sectorId}/connection`)).ok()).toBeTruthy()
  expect((await api.post(`/api/test/messaging/sectors/${sectorId}/pair`)).ok()).toBeTruthy()
  const { id } = unique()
  const organization = `Prefeitura ${id}`
  expect(
    (
      await api.post('/api/organizations', {
        data: { name: organization, municipalityId: await municipalityId(api) },
      })
    ).ok(),
  ).toBeTruthy()
  for (const name of ['Folha', 'Patrimônio']) {
    expect(
      (await api.post(`/api/sectors/${sectorId}/modules`, { data: { name } })).ok(),
    ).toBeTruthy()
  }
  await api.dispose()
  return { organization }
}

test('encerramento exige o formulário completo e o cadastro do contato', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  const { sector, agent, supervisor } = await seedSector(baseURL!)
  const { organization } = await prepare(baseURL!, sector.id)
  const { phone } = unique()
  const receive = (body: string) =>
    request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
      data: { externalMessageId: `E2E-${unique().id}`, phone, contactName: 'Paulo Cliente', body },
    })
  expect((await receive('Preciso do contracheque')).ok()).toBeTruthy()

  const otherContext = await browser.newContext()
  const other = await otherContext.newPage()
  await login(other, supervisor, userPassword)
  await expect(other).not.toHaveURL(/\/login$/)
  await other.goto('/atendimentos')
  await expect(other.getByText('Nenhum chamado encontrado.')).toBeVisible()

  await signIn(page, agent, userPassword)
  await openQueued(page, 'Paulo Cliente', phone)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()

  await page.getByRole('button', { name: 'Encerrar' }).click()
  const sheet = page.getByRole('dialog', { name: 'Encerrar chamado' })
  await expect(sheet).toContainText('Contato não cadastrado')
  await sheet.getByRole('button', { name: 'Encerrar' }).click()
  await expect(sheet).toContainText('Informe o assunto.')
  await expect(sheet).toContainText('Informe a resolução.')
  await expect(sheet).toContainText('Selecione ao menos um módulo.')
  await expect(sheet).toContainText('Selecione o órgão do atendimento.')

  await sheet.getByLabel('Assunto').fill('Contracheque')
  await sheet.getByLabel('Resolução').fill('Enviada a segunda via.')
  await toggleModules(page, sheet, ['Folha', 'Patrimônio'])
  await sheet.getByLabel('Órgão').fill(organization)
  await page.getByRole('option', { name: organization }).click()
  await sheet.getByRole('button', { name: 'Encerrar' }).click()
  await sheet.getByRole('button', { name: 'Não adicionar' }).click()
  await expect(sheet).toContainText('Cadastre o contato e vincule-o a um órgão antes de encerrar.')

  await sheet.getByRole('button', { name: 'Cadastrar contato' }).click()
  const contactSheet = page.getByRole('dialog', { name: 'Editar contato' })
  await contactSheet.getByLabel('Órgão').fill(organization)
  await page.getByRole('option', { name: organization }).click()
  await contactSheet.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByText('Contato salvo')).toBeVisible()
  await expect(sheet).not.toContainText('Contato não cadastrado')
  const ticketId = page.url().split('/').pop()
  const detail = await page.request.get(`/api/tickets/${ticketId}`)
  expect(((await detail.json()) as { organization: { name: string } }).organization.name).toBe(
    organization,
  )

  await sheet.getByLabel('Fim').fill('2000-01-01T10:00')
  await sheet.getByRole('button', { name: 'Encerrar' }).click()
  await expect(sheet).toContainText('O fim precisa ser depois do início.')
  const local = (minutesAgo: number) =>
    format(new Date(Date.now() - minutesAgo * 60_000), "yyyy-MM-dd'T'HH:mm")
  await sheet.getByLabel('Início').fill(local(120))
  await sheet.getByLabel('Fim').fill(local(60))
  await sheet.getByRole('button', { name: 'Encerrar' }).click()
  await sheet.getByRole('button', { name: 'Não adicionar' }).click()
  await expect(page.getByText('Chamado encerrado', { exact: true })).toBeVisible()

  await expect(page).toHaveURL(/\/chamados$/)
  await expect(page.getByRole('region', { name: 'Conversa', exact: true })).toHaveCount(0)
  await page.goto('/atendimentos')
  const agentName = agent.replace(/^agent\.(\d+)@.*$/, 'agent $1')
  const doneRow = page.getByRole('row', { name: /Paulo Cliente/ })
  await expect(doneRow).toContainText(agentName)
  await expect(doneRow).toContainText('Encerrado')

  const otherRow = other.getByRole('row', { name: /Paulo Cliente/ })
  await expect(otherRow).toContainText(agentName)
  await expect(otherRow).toContainText('Encerrado')
  await otherContext.close()

  await doneRow.getByRole('cell', { name: 'Encerrado' }).click({ force: true })
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  await expect(page.getByRole('status', { name: 'Só leitura' })).toContainText('Encerrado em')
  await expect(
    conversation.getByRole('listitem', { name: 'Registro do chamado' }).filter({
      hasText: `${agentName} encerrou o chamado`,
    }),
  ).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Mensagem' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Encerrar' })).toHaveCount(0)
  const details = page.getByRole('region', { name: 'Atendimento', exact: true })
  await expect(details).toContainText('Encerrado')
  await expect(details).toContainText('Contracheque')
  await expect(details).toContainText('Enviada a segunda via.')
  await expect(details).toContainText('Folha')
  await expect(details).toContainText('Patrimônio')
  await expect(details).toContainText(`${organization} — ${defaultMunicipality}`)

  expect((await receive('Agora é sobre férias')).ok()).toBeTruthy()
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  const queue = page.getByRole('region', { name: 'Fila, pendentes, em atendimento e histórico' })
  await expect(queue.getByRole('button', { name: 'Assumir chamado de Paulo Cliente' })).toHaveCount(
    1,
  )
  await expect(queue).toContainText('Agora é sobre férias')
})

test('cancelamento tem motivo opcional, dispensa o cadastro e fica identificado', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  const { sector, agent, supervisor } = await seedSector(baseURL!)
  await prepare(baseURL!, sector.id)
  const { phone } = unique()
  const receive = (body: string) =>
    request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
      data: { externalMessageId: `E2E-${unique().id}`, phone, contactName: 'Paula Golpe', body },
    })
  expect((await receive('Seu boleto venceu')).ok()).toBeTruthy()

  await signIn(page, agent, userPassword)
  await openQueued(page, 'Paula Golpe', phone)
  await chooseAction(page, 'Cancelar chamado')
  const sheet = page.getByRole('dialog', { name: 'Cancelar chamado' })
  await expect(sheet.getByLabel('Motivo (opcional)')).toHaveValue('')
  await expect(sheet).toContainText('Sem o motivo, a conversa mostra só quem cancelou e quando.')
  await sheet.getByRole('button', { name: 'Cancelar chamado' }).click()
  await expect(page.getByText('Chamado cancelado', { exact: true })).toBeVisible()

  await expect(page).toHaveURL(/\/chamados$/)
  await expect(page.getByRole('region', { name: 'Conversa', exact: true })).toHaveCount(0)
  await page.goto('/atendimentos')
  const doneRow = page.getByRole('row', { name: /Paula Golpe/ })
  await expect(doneRow).toContainText(agent.replace(/^agent\.(\d+)@.*$/, 'agent $1'))
  await expect(doneRow).toContainText('Cancelado')

  await doneRow.getByRole('cell', { name: 'Cancelado' }).click({ force: true })
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  await expect(page.getByRole('status', { name: 'Só leitura' })).toContainText('Cancelado em')
  const agentName = agent.replace(/^agent\.(\d+)@.*$/, 'agent $1')
  const entry = conversation.getByRole('listitem', { name: 'Registro do chamado' }).filter({
    hasText: `${agentName} cancelou o chamado`,
  })
  await expect(entry).toBeVisible()
  await expect(entry).not.toContainText('Motivo:')
  const details = page.getByRole('region', { name: 'Atendimento', exact: true })
  await expect(details).toContainText('Cancelado')
  await expect(details).toContainText('Cancelado em')
  await expect(details).not.toContainText('Histórico de alterações')
  await expect(details).not.toContainText('Assunto')
  for (const name of ['Corrigir', 'Cancelar chamado', 'Assumir']) {
    await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0)
  }
  await details.getByRole('tab', { name: 'Histórico' }).click()
  await expect(details.getByRole('list', { name: 'Chamados do contato' })).toHaveCount(0)
  await expect(details).toContainText('Nenhum chamado no histórico.')

  expect((await receive('Última chance')).ok()).toBeTruthy()
  await page.getByRole('link', { name: 'Chamados', exact: true }).click()
  const queue = page.getByRole('region', { name: 'Fila, pendentes, em atendimento e histórico' })
  await expect(queue.getByRole('button', { name: 'Assumir chamado de Paula Golpe' })).toHaveCount(1)
  await expect(queue).toContainText('Última chance')

  await openQueued(page, 'Paula Golpe', phone)
  const url = page.url()
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()

  await page.setViewportSize({ width: 375, height: 812 })
  await expect(page.getByRole('button', { name: 'Mais ações' })).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Encerrar' })).toBeInViewport()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBeTruthy()

  const api = await apiRequest.newContext({ baseURL })
  await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } })
  const colleague = `colega.${unique().id}@e2e.test`
  expect(
    (
      await api.post('/api/users', {
        data: {
          name: 'Colega',
          email: colleague,
          role: 'agent',
          sectorId: sector.id,
          password: userPassword,
        },
      })
    ).ok(),
  ).toBeTruthy()
  await api.dispose()
  const colleagueContext = await browser.newContext()
  const colleaguePage = await colleagueContext.newPage()
  await signIn(colleaguePage, colleague, userPassword)
  await colleaguePage.goto(url)
  await expect(colleaguePage.getByRole('region', { name: 'Conversa', exact: true })).toContainText(
    'Peça a transferência',
  )
  await expect(colleaguePage.getByRole('button', { name: 'Mais ações' })).toHaveCount(0)
  await colleagueContext.close()

  const supervisorContext = await browser.newContext()
  const supervisorPage = await supervisorContext.newPage()
  await signIn(supervisorPage, supervisor, userPassword)
  await supervisorPage.goto(url)
  await chooseAction(supervisorPage, 'Cancelar chamado')
  const supervisorSheet = supervisorPage.getByRole('dialog', { name: 'Cancelar chamado' })
  await supervisorSheet.getByLabel('Motivo (opcional)').fill('Número bloqueado.')
  await supervisorSheet.getByRole('button', { name: 'Cancelar chamado' }).click()
  await expect(supervisorPage.getByText('Chamado cancelado', { exact: true })).toBeVisible()
  await supervisorPage.goto(url.replace('/chamados/', '/atendimentos/'))
  await expect(supervisorPage.getByRole('region', { name: 'Conversa', exact: true })).toContainText(
    'Motivo: Número bloqueado.',
  )
  await supervisorContext.close()
})

test('os módulos do contato vêm marcados no encerramento e podem ser alterados', async ({
  page,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const { id, phone } = unique()
  const organization = `Prefeitura ${id}`
  const api = await apiRequest.newContext({ baseURL })
  await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } })
  await api.post(`/api/sectors/${sector.id}/connection`)
  await api.post(`/api/test/messaging/sectors/${sector.id}/pair`)
  const org = (await (
    await api.post('/api/organizations', {
      data: { name: organization, municipalityId: await municipalityId(api) },
    })
  ).json()) as { id: number }
  const moduleIds: number[] = []
  for (const name of ['Folha', 'Patrimônio']) {
    const created = await api.post(`/api/sectors/${sector.id}/modules`, { data: { name } })
    moduleIds.push(((await created.json()) as { id: number }).id)
  }
  const contact = await api.post('/api/contacts', {
    data: {
      name: `Vera ${id}`,
      phone,
      organizationId: org.id,
      sectorIds: [sector.id],
      moduleIds: [moduleIds[0]],
    },
  })
  expect(contact.ok()).toBeTruthy()
  await api.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
    data: { externalMessageId: `E2E-${id}`, phone, contactName: `Vera ${id}`, body: 'Bom dia' },
  })
  await api.dispose()

  await signIn(page, agent, userPassword)
  await openQueued(page, `Vera ${id}`, phone)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await page.getByRole('button', { name: 'Encerrar' }).click()
  const sheet = page.getByRole('dialog', { name: 'Encerrar chamado' })
  await expect(modulesField(sheet)).toContainText('Folha')
  await expect(modulesField(sheet)).not.toContainText('Patrimônio')

  await toggleModules(page, sheet, ['Folha', 'Patrimônio'])
  await sheet.getByLabel('Assunto').fill('Consulta')
  await sheet.getByLabel('Resolução').fill('Respondida.')
  await sheet.getByRole('button', { name: 'Encerrar' }).click()
  await sheet.getByRole('button', { name: 'Não adicionar' }).click()
  await expect(page.getByText('Chamado encerrado', { exact: true })).toBeVisible()
})

test('o encerramento espera a consulta, preserva a digitação na recarga e abre o chamado novo', async ({
  page,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const { id } = unique()
  const api = await apiRequest.newContext({ baseURL })
  await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } })
  await api.post(`/api/sectors/${sector.id}/connection`)
  await api.post(`/api/test/messaging/sectors/${sector.id}/pair`)
  const municipality = await municipalityId(api)
  const createOrganization = async (suffix: string) => {
    const response = await api.post('/api/organizations', {
      data: { name: `Prefeitura ${id}${suffix}`, municipalityId: municipality },
    })
    expect(response.ok()).toBeTruthy()
    return (await response.json()) as {
      id: number
      name: string
      municipality: { name: string }
    }
  }
  const organizationA = await createOrganization('a')
  const organizationB = await createOrganization('b')
  const createModule = async (name: string) => {
    const response = await api.post(`/api/sectors/${sector.id}/modules`, { data: { name } })
    expect(response.ok()).toBeTruthy()
    return ((await response.json()) as { id: number }).id
  }
  const folha = await createModule('Folha')
  const patrimonio = await createModule('Patrimônio')
  const createContact = async (name: string, organizationId: number, moduleId: number) => {
    const phone = unique().phone
    const response = await api.post('/api/contacts', {
      data: { name, phone, organizationId, sectorIds: [sector.id], moduleIds: [moduleId] },
    })
    expect(response.ok()).toBeTruthy()
    const received = await api.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
      data: { externalMessageId: `E2E-${unique().id}`, phone, contactName: name, body: 'Bom dia' },
    })
    expect(received.ok()).toBeTruthy()
    return { name, phone }
  }
  const contactA = await createContact(`Ana ${id}`, organizationA.id, folha)
  const contactB = await createContact(`Bia ${id}`, organizationB.id, patrimonio)
  await api.dispose()

  await page.route('**/api/tickets/*/closing-form', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 600))
    await route.continue()
  })

  await signIn(page, agent, userPassword)
  await openQueued(page, contactA.name, contactA.phone)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()
  await page.getByRole('button', { name: 'Encerrar', exact: true }).click()
  const sheet = page.getByRole('dialog', { name: 'Encerrar chamado' })
  await expect(sheet.getByLabel('Órgão')).toHaveValue(
    `${organizationA.name} — ${organizationA.municipality.name}`,
  )
  await expect(modulesField(sheet)).toContainText('Folha')
  await expect(modulesField(sheet)).not.toContainText('Patrimônio')

  await sheet.getByLabel('Assunto').fill('Segunda via')
  await sheet.getByLabel('Resolução').fill('Enviada.')
  const refetch = page.waitForResponse((response) => response.url().includes('/closing-form'))
  await page.context().setOffline(true)
  await page.context().setOffline(false)
  await (await refetch).finished()

  await expect(sheet.getByLabel('Assunto')).toHaveValue('Segunda via')
  await expect(sheet.getByLabel('Resolução')).toHaveValue('Enviada.')
  await expect(sheet.getByLabel('Órgão')).toHaveValue(
    `${organizationA.name} — ${organizationA.municipality.name}`,
  )
  await expect(modulesField(sheet)).toContainText('Folha')
  await sheet.getByRole('button', { name: 'Cancelar', exact: true }).click()
  await expect(sheet).toBeHidden()

  await openQueued(page, contactB.name, contactB.phone)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()
  await page.getByRole('button', { name: 'Encerrar', exact: true }).click()
  await expect(sheet.getByLabel('Órgão')).toHaveValue(
    `${organizationB.name} — ${organizationB.municipality.name}`,
  )
  await expect(modulesField(sheet)).toContainText('Patrimônio')
  await expect(modulesField(sheet)).not.toContainText('Folha')
  await expect(sheet.getByLabel('Assunto')).toHaveValue('')
})

test('o cadastro do contato no encerramento preenche órgão e módulos sem perder a digitação', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  const { organization } = await prepare(baseURL!, sector.id)
  const { id, phone } = unique()
  const name = `Roberta ${id}`
  expect(
    (
      await request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
        data: {
          externalMessageId: `E2E-${unique().id}`,
          phone,
          contactName: name,
          body: 'Bom dia',
        },
      })
    ).ok(),
  ).toBeTruthy()

  await signIn(page, agent, userPassword)
  await openQueued(page, name, phone)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()
  await page.getByRole('button', { name: 'Encerrar', exact: true }).click()
  const sheet = page.getByRole('dialog', { name: 'Encerrar chamado' })
  await expect(sheet).toContainText('Contato não cadastrado')

  await sheet.getByLabel('Assunto').fill('Segunda via')
  await sheet.getByLabel('Resolução').fill('Enviada.')

  await sheet.getByRole('button', { name: 'Cadastrar contato' }).click()
  const contactSheet = page.getByRole('dialog', { name: 'Editar contato' })
  await contactSheet.getByLabel('Órgão').fill(organization)
  await page.getByRole('option', { name: organization }).click()
  await contactSheet.getByLabel(`Módulo em ${sector.name}`).click()
  await page.getByRole('option', { name: 'Folha', exact: true }).click()
  await contactSheet.getByRole('button', { name: 'Salvar' }).click()
  await expect(page.getByText('Contato salvo')).toBeVisible()

  await expect(sheet.getByLabel('Órgão')).toHaveValue(new RegExp(organization))
  await expect(modulesField(sheet)).toContainText('Folha')
  await expect(sheet.getByLabel('Assunto')).toHaveValue('Segunda via')
  await expect(sheet.getByLabel('Resolução')).toHaveValue('Enviada.')
})

test('cadastra o contato durante o atendimento, só com o nome ou por inteiro', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  const { sector, agent, supervisor } = await seedSector(baseURL!)
  const { organization } = await prepare(baseURL!, sector.id)
  const { id, phone } = unique()
  const profile = `Perfil ${id}`
  const saved = `Roberta ${id}`
  const receive = (contactName: string, body: string) =>
    request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
      data: { externalMessageId: `E2E-${unique().id}`, phone, contactName, body },
    })
  expect((await receive(profile, 'Bom dia')).ok()).toBeTruthy()

  const otherContext = await browser.newContext()
  const otherPanel = await otherContext.newPage()
  await signIn(otherPanel, supervisor, userPassword)
  const otherQueue = otherPanel.getByRole('region', {
    name: 'Fila, pendentes, em atendimento e histórico',
  })
  await expect(
    otherQueue.getByRole('button', { name: `Assumir chamado de ${profile}` }),
  ).toBeVisible()
  const otherContacts = await otherContext.newPage()
  await otherContacts.goto('/atendimentos')
  await otherContacts.getByRole('link', { name: 'Contatos' }).click()
  await expect(otherContacts.getByRole('row', { name: new RegExp(profile) })).toBeVisible()

  await signIn(page, agent, userPassword)
  await openQueued(page, profile, phone)
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  await expect(conversation).toContainText('Contato não cadastrado')
  await conversation.getByRole('button', { name: 'Cadastrar contato' }).click()

  const sheet = page.getByRole('dialog', { name: 'Cadastrar contato' })
  await expect(sheet).toContainText('somente o nome é salvo')
  await expect(sheet.getByLabel('Nome')).toHaveValue(profile)
  await sheet.getByLabel('Nome').fill(' ')
  await sheet.getByRole('button', { name: 'Salvar nome' }).click()
  await expect(sheet).toContainText('Informe o nome do contato.')
  await sheet.getByLabel('Nome').fill(saved)
  await sheet.getByLabel('Telefone').fill('')
  await sheet.getByRole('button', { name: 'Salvar nome' }).click()
  await expect(page.getByText('Nome salvo')).toBeVisible()
  await expect(sheet).toBeHidden()

  await expect(page.getByRole('heading', { name: saved })).toBeVisible()
  await expect(conversation).toContainText('Contato não cadastrado')
  await expect(page.getByRole('button', { name: 'Assumir', exact: true })).toBeVisible()

  await expect(
    otherQueue.getByRole('button', { name: `Assumir chamado de ${saved}` }),
  ).toBeVisible()
  await expect(otherContacts.getByRole('row', { name: new RegExp(saved) })).toBeVisible()
  await otherContext.close()

  expect((await receive(profile, 'Alguém me atende?')).ok()).toBeTruthy()
  await expect(conversation).toContainText('Alguém me atende?')
  await expect(page.getByRole('heading', { name: saved })).toBeVisible()

  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()
  await page.getByRole('button', { name: 'Encerrar' }).click()
  const closing = page.getByRole('dialog', { name: 'Encerrar chamado' })
  await expect(closing).toContainText('Contato não cadastrado')
  await expect(closing).toContainText(saved)
  await closing.getByRole('button', { name: 'Cancelar' }).click()
  await expect(closing).toBeHidden()

  await conversation.getByRole('button', { name: 'Cadastrar contato' }).click()
  await expect(sheet.getByLabel('Nome')).toHaveValue(saved)
  await expect(sheet.getByLabel('Telefone')).toHaveValue(phone)
  await sheet.getByLabel('Órgão').fill(organization)
  await page.getByRole('option', { name: organization }).click()
  await sheet.getByLabel('Telefone').fill('')
  await sheet.getByRole('button', { name: 'Cadastrar contato' }).click()
  await expect(sheet).toContainText('Informe o telefone com DDI e DDD.')
  await sheet.getByLabel('Telefone').fill(phone)
  await sheet.getByRole('button', { name: 'Cadastrar contato' }).click()
  await expect(page.getByText('Contato salvo')).toBeVisible()

  await expect(conversation).not.toContainText('Contato não cadastrado')
  await expect(page.getByRole('button', { name: 'Cadastrar contato' })).toHaveCount(0)
  const ticket = await page.request.get(`/api/tickets/${page.url().split('/').pop()}`)
  expect(((await ticket.json()) as { organization: { name: string } }).organization.name).toBe(
    organization,
  )
})

test('o aviso sobre o botão não bloqueia o clique nem espera o cursor sair', async ({
  page,
  request,
  baseURL,
}) => {
  await page.setViewportSize({ width: 420, height: 560 })
  const { sector, agent } = await seedSector(baseURL!)
  const { organization } = await prepare(baseURL!, sector.id)
  const { id, phone } = unique()
  const name = `Aviso ${id}`
  expect(
    (
      await request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
        data: { externalMessageId: `E2E-${id}`, phone, contactName: name, body: 'Bom dia' },
      })
    ).ok(),
  ).toBeTruthy()

  await signIn(page, agent, userPassword)
  await openQueued(page, name, phone)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await page.getByRole('button', { name: 'Encerrar' }).click()
  const sheet = page.getByRole('dialog', { name: 'Encerrar chamado' })
  await sheet.getByLabel('Assunto').fill('Contracheque')
  await sheet.getByLabel('Resolução').fill('Enviada a segunda via.')
  await toggleModules(page, sheet, ['Folha'])
  await sheet.getByLabel('Órgão').fill(organization)
  await page.getByRole('option', { name: organization }).click()

  await sheet.getByRole('button', { name: 'Cadastrar contato' }).click()
  const contactSheet = page.getByRole('dialog', { name: 'Editar contato' })
  await contactSheet.getByLabel('Órgão').fill(organization)
  await page.getByRole('option', { name: organization }).click()
  await contactSheet.getByRole('button', { name: 'Salvar' }).click()
  const notice = page.locator('[data-sonner-toast]', { hasText: 'Contato salvo' })
  await expect(notice).toBeVisible()
  await expect(contactSheet).toBeHidden()
  await expect(sheet).not.toContainText('Contato não cadastrado')

  const close = sheet.getByRole('button', { name: 'Encerrar' })
  const overlap = async () => {
    const [a, b] = [await close.boundingBox(), await notice.boundingBox()]
    if (!a || !b) return null
    const [left, right] = [Math.max(a.x, b.x), Math.min(a.x + a.width, b.x + b.width)]
    const [top, bottom] = [Math.max(a.y, b.y), Math.min(a.y + a.height, b.y + b.height)]
    return right > left && bottom > top ? { x: (left + right) / 2, y: (top + bottom) / 2 } : null
  }
  await expect
    .poll(overlap, { message: 'o aviso precisa estar sobre o botão para o teste valer' })
    .not.toBeNull()
  const point = await overlap()
  expect(point).not.toBeNull()

  await page.mouse.move(point!.x, point!.y)
  await page.mouse.click(point!.x, point!.y)
  await sheet.getByRole('button', { name: 'Não adicionar' }).click()
  await expect(page.getByText('Chamado encerrado', { exact: true })).toBeVisible()

  await expect(notice).toBeHidden()
})

test('o link do aviso não troca de chamado com a janela aberta', async ({
  page,
  request,
  baseURL,
}) => {
  await page.setViewportSize({ width: 420, height: 560 })
  const toasts = await recordToasts(page)
  const { sector, agent } = await seedSector(baseURL!)
  await prepare(baseURL!, sector.id)
  const receive = async (name: string) => {
    const { id, phone } = unique()
    expect(
      (
        await request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
          data: { externalMessageId: `E2E-${id}`, phone, contactName: name, body: 'Bom dia' },
        })
      ).ok(),
    ).toBeTruthy()
    return phone
  }
  const first = `Primeiro ${unique().id}`
  const second = `Segundo ${unique().id}`
  const firstPhone = await receive(first)
  await signIn(page, agent, userPassword)
  await openQueued(page, first, firstPhone)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Encerrar' })).toBeVisible()
  const firstUrl = page.url()
  await expect
    .poll(async () => (await toasts()).some((text) => text.includes('Chamado assumido')), {
      message: 'o aviso de assumir o primeiro precisa ter aparecido',
      timeout: 15_000,
    })
    .toBe(true)
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0)
  await receive(second)

  const bell = page.getByRole('banner').getByRole('button', { name: /^Notificações/ })
  await expect(bell).toHaveAccessibleName('Notificações, 1 pendente')
  await bell.click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: `Assumir chamado de ${second}` })
    .click()
  const notice = page.locator('[data-sonner-toast]', {
    hasText: 'Chamado assumido',
    has: page.locator('a', { hasText: 'Abrir chamado' }),
  })
  const link = notice.getByRole('link', { name: 'Abrir chamado', exact: true })
  await expect(link).toBeVisible()
  await bell.click()

  await page.getByRole('button', { name: 'Encerrar' }).click()
  const sheet = page.getByRole('dialog', { name: 'Encerrar chamado' })
  await sheet.getByLabel('Assunto').fill('Contracheque')

  const close = sheet.getByRole('button', { name: 'Encerrar' })
  const linkElement = notice.locator('a', { hasText: 'Abrir chamado' })
  const overlap = async () => {
    const [a, b] = [await close.boundingBox(), await linkElement.boundingBox()]
    if (!a || !b) return null
    const [left, right] = [Math.max(a.x, b.x), Math.min(a.x + a.width, b.x + b.width)]
    const [top, bottom] = [Math.max(a.y, b.y), Math.min(a.y + a.height, b.y + b.height)]
    return right > left && bottom > top ? { x: (left + right) / 2, y: (top + bottom) / 2 } : null
  }
  await expect
    .poll(overlap, { message: 'o link precisa estar sobre o botão para o teste valer' })
    .not.toBeNull()
  const point = (await overlap())!

  await page.mouse.move(point.x, point.y)
  await expect(notice).toBeVisible()
  await page.mouse.click(point.x, point.y)

  await expect(sheet).toContainText('Informe a resolução.')
  expect(page.url()).toBe(firstUrl)
  await expect(sheet).toContainText(first)
  await expect(sheet.getByLabel('Assunto')).toHaveValue('Contracheque')

  await expect(notice).toBeHidden()
})

test('chamado encerrado não mostra o aviso de cadastro', async ({ page, request, baseURL }) => {
  const { sector, agent } = await seedSector(baseURL!)
  await prepare(baseURL!, sector.id)
  const { id, phone } = unique()
  const name = `Sem cadastro ${id}`
  expect(
    (
      await request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
        data: { externalMessageId: `E2E-${id}`, phone, contactName: name, body: 'Bom dia' },
      })
    ).ok(),
  ).toBeTruthy()

  await signIn(page, agent, userPassword)
  await openQueued(page, name, phone)
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  await expect(conversation).toContainText('Contato não cadastrado')
  await chooseAction(page, 'Cancelar chamado')
  const sheet = page.getByRole('dialog', { name: 'Cancelar chamado' })
  await sheet.getByLabel('Motivo').fill('Engano.')
  await sheet.getByRole('button', { name: 'Cancelar chamado' }).click()
  await expect(page.getByText('Chamado cancelado', { exact: true })).toBeVisible()

  await expect(page).toHaveURL(/\/chamados$/)
  await page.goto('/atendimentos')
  const row = page.getByRole('row', { name })
  await row.getByRole('cell', { name: 'Cancelado' }).click({ force: true })
  await expect(page.getByRole('status', { name: 'Só leitura' })).toContainText('Cancelado em')
  await expect(conversation).not.toContainText('Contato não cadastrado')
  await expect(page.getByRole('button', { name: 'Cadastrar contato' })).toHaveCount(0)
})

test('a janela de cancelamento mostra o erro do servidor quando o chamado já foi cancelado', async ({
  page,
  browser,
  request,
  baseURL,
}) => {
  const { sector, agent, supervisor } = await seedSector(baseURL!)
  await prepare(baseURL!, sector.id)
  const { phone } = unique()
  const name = `Golpe Tardio ${unique().id}`
  expect(
    (
      await request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
        data: {
          externalMessageId: `E2E-${unique().id}`,
          phone,
          contactName: name,
          body: 'Pague agora',
        },
      })
    ).ok(),
  ).toBeTruthy()

  await signIn(page, agent, userPassword)
  await openQueued(page, name, phone)
  await chooseAction(page, 'Cancelar chamado')
  const sheet = page.getByRole('dialog', { name: 'Cancelar chamado' })
  const url = page.url()

  const otherContext = await browser.newContext()
  const other = await otherContext.newPage()
  await signIn(other, supervisor, userPassword)
  await openQueued(other, name, phone)
  await chooseAction(other, 'Cancelar chamado')
  await other
    .getByRole('dialog', { name: 'Cancelar chamado' })
    .getByRole('button', { name: 'Cancelar chamado' })
    .click()
  await expect(other.getByText('Chamado cancelado', { exact: true })).toBeVisible()
  await otherContext.close()

  await sheet.getByRole('button', { name: 'Cancelar chamado' }).click()
  await expect(sheet).toContainText('Este chamado já foi encerrado.')
  await expect(page).toHaveURL(url)
  await sheet.getByRole('button', { name: 'Voltar' }).click()
})

test('a janela de encerramento usa 720px, Resolução alta, combo de Módulos e sem as frases de dica', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await prepare(baseURL!, sector.id)
  const api = await apiRequest.newContext({ baseURL })
  expect(
    (
      await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } })
    ).ok(),
  ).toBeTruthy()
  for (let index = 3; index <= 12; index += 1) {
    expect(
      (
        await api.post(`/api/sectors/${sector.id}/modules`, { data: { name: `Módulo ${index}` } })
      ).ok(),
    ).toBeTruthy()
  }
  await api.dispose()
  const { id, phone } = unique()
  const name = `Layout ${id}`
  expect(
    (
      await request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
        data: { externalMessageId: `E2E-${id}`, phone, contactName: name, body: 'Bom dia' },
      })
    ).ok(),
  ).toBeTruthy()

  await signIn(page, agent, userPassword)
  await openQueued(page, name, phone)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await page.getByRole('button', { name: 'Encerrar' }).click()
  const sheet = page.getByRole('dialog', { name: 'Encerrar chamado' })
  await expect(sheet).toBeVisible()

  const box = await sheet.boundingBox()
  expect(Math.round(box!.width)).toBe(720)
  await expect(sheet).not.toContainText('Trocar o órgão vale só para este chamado.')
  await expect(sheet).not.toContainText(
    'Alterações de horário ficam registradas no histórico de auditoria.',
  )
  const resolution = await sheet.getByLabel('Resolução').boundingBox()
  expect(resolution!.height).toBeGreaterThanOrEqual(160)
  await expect(sheet.locator('dl')).toContainText(name)
  await expect(sheet.locator('dl')).toContainText(phone.slice(-4))
  await expect(modulesTrigger(sheet)).toHaveJSProperty('tagName', 'BUTTON')
  await expect(modulesTrigger(sheet).locator('button')).toHaveCount(0)

  await modulesTrigger(sheet).click()
  await expect(page.getByText('0 de 12 selecionados')).toBeVisible()
  await page.getByRole('checkbox', { name: 'Folha', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Patrimônio', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Módulo 12', exact: true }).scrollIntoViewIfNeeded()
  await page.getByRole('checkbox', { name: 'Módulo 12', exact: true }).click()
  await expect(page.getByText('3 de 12 selecionados')).toBeVisible()
  await modulesTrigger(sheet).click()
  await expect(modulesField(sheet)).toContainText('Folha')
  await expect(modulesField(sheet)).toContainText('Patrimônio')
  await expect(modulesField(sheet)).toContainText('Módulo 12')

  await sheet.getByRole('button', { name: 'Remover Folha' }).click()
  await expect(modulesField(sheet)).not.toContainText('Folha')
  await modulesTrigger(sheet).click()
  await expect(page.getByText('2 de 12 selecionados')).toBeVisible()
  await page.getByRole('button', { name: 'Limpar', exact: true }).click()
  await expect(page.getByText('0 de 12 selecionados')).toBeVisible()
  await modulesTrigger(sheet).click()
  await expect(modulesField(sheet)).toContainText('Escolha os módulos')

  await page.setViewportSize({ width: 420, height: 800 })
  const contactSummary = await sheet.locator('dl > div').nth(0).boundingBox()
  const sectorSummary = await sheet.locator('dl > div').nth(1).boundingBox()
  expect(sectorSummary!.y).toBeGreaterThan(contactSummary!.y)
})

async function prepareClosingSector(baseURL: string) {
  const { sector, agent } = await seedSector(baseURL)
  const api = await adminApi(baseURL)
  expect((await api.post(`/api/sectors/${sector.id}/connection`)).ok()).toBeTruthy()
  expect((await api.post(`/api/test/messaging/sectors/${sector.id}/pair`)).ok()).toBeTruthy()
  expect(
    (await api.post(`/api/sectors/${sector.id}/modules`, { data: { name: 'Folha' } })).ok(),
  ).toBeTruthy()
  const { id, phone } = unique()
  const contactName = `Clara ${id}`
  await seedContact(baseURL, sector.id, contactName, phone)
  return { sector, agent, api, contactName, phone, id }
}

test('encerramento mostra as classificações ativas do setor, recusa a desativada e aceita a escolhida', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent, api, contactName, phone, id } = await prepareClosingSector(baseURL!)
  const active = await json<{ id: number }>(
    await api.post('/api/classifications', {
      data: { sectorId: sector.id, name: `Abertura ${id}`, legacyClassification: `Abertura ${id}` },
    }),
  )
  await json<{ id: number }>(
    await api.post('/api/classifications', {
      data: { sectorId: sector.id, name: `Dúvidas ${id}`, legacyClassification: `Dúvidas ${id}` },
    }),
  )
  const inactive = await json<{ id: number }>(
    await api.post('/api/classifications', {
      data: { sectorId: sector.id, name: `Antiga ${id}`, legacyClassification: `Antiga ${id}` },
    }),
  )
  expect(
    (
      await api.put(`/api/classifications/${inactive.id}/active`, {
        data: { active: false },
      })
    ).ok(),
  ).toBeTruthy()
  const other = await seedSector(baseURL!)
  expect(
    (
      await api.post('/api/classifications', {
        data: {
          sectorId: other.sector.id,
          name: `Outra ${id}`,
          legacyClassification: `Outra ${id}`,
        },
      })
    ).ok(),
  ).toBeTruthy()
  expect(
    (
      await request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
        data: { externalMessageId: `E2E-${unique().id}`, phone, contactName, body: 'Bom dia' },
      })
    ).ok(),
  ).toBeTruthy()

  await signIn(page, agent, userPassword)
  await openQueued(page, contactName, phone)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()
  await page.getByRole('button', { name: 'Encerrar', exact: true }).click()
  const sheet = page.getByRole('dialog', { name: 'Encerrar chamado' })
  const labels = await sheet.locator('[data-slot="field-label"]').allTextContents()
  expect(
    labels.filter((label) => ['Módulos', 'Classificação', 'Assunto', 'Resolução'].includes(label)),
  ).toEqual(['Módulos', 'Classificação', 'Assunto', 'Resolução'])
  const classification = sheet.getByLabel('Classificação')
  await expect(classification).toBeEnabled()
  await modulesTrigger(sheet).focus()
  await page.keyboard.press('Tab')
  await expect(classification).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(sheet.getByLabel('Assunto')).toBeFocused()
  await expect(classification).toContainText('Selecione a classificação')
  await classification.click()
  await expect(page.getByRole('option', { name: `Abertura ${id}` })).toBeVisible()
  await expect(page.getByRole('option', { name: `Dúvidas ${id}` })).toBeVisible()
  await expect(page.getByRole('option', { name: `Antiga ${id}` })).toHaveCount(0)
  await expect(page.getByRole('option', { name: `Outra ${id}` })).toHaveCount(0)
  await page.getByRole('option', { name: `Abertura ${id}` }).click()

  await sheet.getByLabel('Assunto').fill('Contracheque')
  await sheet.getByLabel('Resolução').fill('Enviada a segunda via.')
  await toggleModules(page, sheet, ['Folha'])

  expect(
    (
      await api.put(`/api/classifications/${active.id}/active`, {
        data: { active: false },
      })
    ).ok(),
  ).toBeTruthy()
  await sheet.getByRole('button', { name: 'Encerrar' }).click()
  await sheet.getByRole('button', { name: 'Não adicionar' }).click()
  await expect(sheet).toContainText('Escolha uma classificação ativa do setor do chamado.')

  await classification.click()
  await page.getByRole('option', { name: `Dúvidas ${id}` }).click()
  await sheet.getByRole('button', { name: 'Encerrar' }).click()
  await sheet.getByRole('button', { name: 'Não adicionar' }).click()
  await expect(page.getByText('Chamado encerrado', { exact: true })).toBeVisible()
  await api.dispose()
})

test('setor sem classificação ativa mostra o campo desabilitado e encerra sem classificação', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent, api, contactName, phone } = await prepareClosingSector(baseURL!)
  expect(
    (
      await request.post(`/api/test/messaging/sectors/${sector.id}/receive`, {
        data: { externalMessageId: `E2E-${unique().id}`, phone, contactName, body: 'Bom dia' },
      })
    ).ok(),
  ).toBeTruthy()

  await signIn(page, agent, userPassword)
  await openQueued(page, contactName, phone)
  await page.getByRole('button', { name: 'Assumir', exact: true }).click()
  await expect(page.getByText('Chamado assumido')).toBeVisible()
  await page.getByRole('button', { name: 'Encerrar', exact: true }).click()
  const sheet = page.getByRole('dialog', { name: 'Encerrar chamado' })
  await expect(sheet.getByLabel('Classificação')).toBeDisabled()
  await expect(sheet).toContainText('Nenhuma classificação cadastrada para o setor')

  await sheet.getByLabel('Assunto').fill('Contracheque')
  await sheet.getByLabel('Resolução').fill('Enviada a segunda via.')
  await toggleModules(page, sheet, ['Folha'])
  await sheet.getByRole('button', { name: 'Encerrar' }).click()
  await sheet.getByRole('button', { name: 'Não adicionar' }).click()
  await expect(page.getByText('Chamado encerrado', { exact: true })).toBeVisible()
  await api.dispose()
})
