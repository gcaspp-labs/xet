// Consultar chamados encerrados em Atendimentos: ver features/consult-closed-tickets.md.
import { expect, journey } from '../scripts/journey-lib.mjs'

await journey('consult-closed-tickets', async (t) => {
  const data = await t.step(
    'Preparar dois setores, órgãos, contatos e chamados encerrados',
    async () => {
      const origin = await t.seedSector({ agents: 2, modules: ['Folha', 'Patrimônio'] })
      const destination = await t.seedSector({ agents: 1 })
      const orgA = await t.seedOrganization()
      const orgB = await t.seedOrganization('Salto')
      const orgId = (org) =>
        Number(t.sql(`select id from organizations where name = '${org.name}'`)[0].id)
      const moduleId = (name) =>
        Number(
          t.sql(`select id from modules where sector_id = ${origin.id} and name = '${name}'`)[0].id,
        )
      const people = [
        { customer: t.customer('Rita Souza'), org: orgA },
        { customer: t.customer('Paulo Dias'), org: orgB },
        { customer: t.customer('Lúcia Alves'), org: orgA },
        { customer: t.customer('Marcos Lima'), org: orgB },
      ]
      for (const person of people) {
        await t.seedContact({
          name: person.customer.name,
          phone: person.customer.phone,
          organizationId: orgId(person.org),
          sectorIds: [origin.id],
        })
        await t.phone(origin.id).receive(person.customer, 'Bom dia')
      }
      const first = await t.apiAs(origin.agents[0])
      const second = await t.apiAs(origin.agents[1])
      const take = async (context, person) => {
        const tickets = await (await context.get(`/api/sectors/${origin.id}/tickets`)).json()
        const ticket = tickets.find((item) => item.contact.name === person.customer.name)
        await t.apiOk(context.post(`/api/tickets/${ticket.id}/assign`), 'assumir')
        return ticket
      }
      const form = (person, subject, modules) => ({
        subject,
        resolution: 'Resolvido.',
        moduleIds: modules.map(moduleId),
        organizationId: orgId(person.org),
      })
      const tickets = []
      tickets[0] = await take(first, people[0])
      await t.apiOk(
        first.post(`/api/tickets/${tickets[0].id}/close`, {
          data: form(people[0], 'Contracheque', ['Folha']),
        }),
        'encerrar Rita',
      )
      tickets[1] = await take(second, people[1])
      await t.apiOk(
        second.post(`/api/tickets/${tickets[1].id}/close`, {
          data: form(people[1], 'Férias do servidor', ['Folha', 'Patrimônio']),
        }),
        'encerrar Paulo',
      )
      tickets[2] = await take(first, people[2])
      await t.apiOk(
        first.post(`/api/tickets/${tickets[2].id}/cancel`, { data: { reason: 'Engano.' } }),
        'cancelar Lúcia',
      )
      tickets[3] = await take(first, people[3])
      await t.apiOk(
        first.post(`/api/tickets/${tickets[3].id}/sector-transfer`, {
          data: { sectorId: destination.id },
        }),
        'transferir Marcos',
      )
      // Um chamado ainda aberto, que não é histórico.
      await t.phone(origin.id).receive(t.customer('Aberto Pereira'), 'Olá')
      return { origin, destination, tickets }
    },
  )
  const { origin, destination, tickets } = data
  const closedTable = (page) => page.getByRole('table', { name: 'Atendimentos' })
  const rows = (page) => closedTable(page).locator('tbody').getByRole('row')
  const column = (page, name) => closedTable(page).getByRole('button', { name, exact: true })
  const apply = (page) => page.getByRole('button', { name: 'Aplicar', exact: true }).click()

  const agentPage = await t.signIn(origin.agents[0], { viewport: { width: 1440, height: 900 } })

  await t.step(
    'Atendente abre Atendimentos: só encerrados, mais recentes primeiro, situação de cada um',
    async () => {
      await agentPage.getByRole('link', { name: 'Atendimentos', exact: true }).click()
      await expect(agentPage).toHaveURL(/\/atendimentos$/)
      await expect(agentPage.getByRole('heading', { name: 'Atendimentos' })).toBeVisible()
      await expect(rows(agentPage)).toHaveCount(4)
      await expect(rows(agentPage).nth(0)).toContainText('Marcos Lima')
      await expect(rows(agentPage).nth(0)).toContainText('Transferido')
      await expect(rows(agentPage).nth(0)).toContainText(`para ${destination.name}`)
      await expect(rows(agentPage).nth(1)).toContainText('Cancelado')
      await expect(rows(agentPage).nth(2)).toContainText('Encerrado')
      await expect(rows(agentPage).nth(3)).toContainText('Rita Souza')
      await expect(closedTable(agentPage).getByText('Aberto Pereira')).toHaveCount(0)
      await expect(agentPage.getByRole('combobox', { name: 'Situação' })).toHaveCount(0)
      await expect(agentPage.getByRole('combobox', { name: 'Canal' })).toHaveCount(0)
      await expect(
        agentPage.getByRole('button', { name: /Novo chamado|Nova conversa/ }),
      ).toHaveCount(0)
      await t.shot(agentPage, 'lista-atendente')
    },
  )

  await t.step(
    'Busca e filtros no cabeçalho: texto sem acento, responsável, módulo, assunto e período',
    async () => {
      const search = agentPage.getByRole('searchbox', { name: 'Buscar chamados' })
      await search.fill('LUCIA')
      await expect(rows(agentPage)).toHaveCount(1)
      await search.fill('')

      await column(agentPage, 'Responsável').click()
      await agentPage.getByRole('checkbox', { name: origin.agents[1].name }).click()
      await apply(agentPage)
      await expect(rows(agentPage)).toHaveCount(1)
      await expect(rows(agentPage).first()).toContainText('Paulo Dias')
      await expect(agentPage.getByText(`Responsável: ${origin.agents[1].name}`)).toBeVisible()
      await agentPage.getByRole('button', { name: 'Remover filtro Responsável' }).click()
      await expect(rows(agentPage)).toHaveCount(4)

      await column(agentPage, 'Módulos').click()
      await agentPage.getByRole('searchbox', { name: 'Buscar valor de Módulos' }).fill('patrimonio')
      await expect(agentPage.getByRole('checkbox', { name: 'Patrimônio' })).toBeVisible()
      await agentPage.getByRole('checkbox', { name: 'Patrimônio' }).click()
      await apply(agentPage)
      await expect(rows(agentPage)).toHaveCount(1)
      await expect(agentPage.getByText('Módulos: Patrimônio')).toBeVisible()
      await t.shot(agentPage, 'filtro-modulo-e-etiqueta')

      await column(agentPage, 'Módulos').click()
      await agentPage.getByRole('searchbox', { name: 'Buscar valor de Módulos' }).fill('')
      await agentPage.getByRole('checkbox', { name: 'Patrimônio' }).click()
      await agentPage.getByRole('searchbox', { name: 'Buscar valor de Módulos' }).fill('Folha')
      await agentPage.getByRole('checkbox', { name: 'Folha' }).click()
      await apply(agentPage)
      await expect(rows(agentPage)).toHaveCount(2)
      await column(agentPage, 'Módulos').click()
      await agentPage.getByRole('button', { name: 'Limpar', exact: true }).click()
      await expect(rows(agentPage)).toHaveCount(4)

      await column(agentPage, 'Assunto').click()
      await agentPage.getByRole('searchbox', { name: 'Buscar valor de Assunto' }).fill('FERIAS')
      await expect(agentPage.getByRole('checkbox', { name: 'Férias do servidor' })).toBeVisible()
      await t.shot(agentPage, 'assunto-com-sugestao')
      await agentPage.getByRole('checkbox', { name: 'Férias do servidor' }).click()
      await apply(agentPage)
      await expect(rows(agentPage)).toHaveCount(1)
      await agentPage.getByRole('button', { name: 'Remover filtro Assunto' }).click()
      await expect(rows(agentPage)).toHaveCount(4)

      await column(agentPage, 'Data').click()
      await agentPage.getByRole('radio', { name: 'Hoje', exact: true }).click()
      await apply(agentPage)
      await expect(rows(agentPage)).toHaveCount(4)
      await column(agentPage, 'Data').click()
      await agentPage.getByRole('radio', { name: 'Datas', exact: true }).click()
      await agentPage.getByLabel('De', { exact: true }).fill('2020-01-01')
      await agentPage.getByLabel('Até', { exact: true }).fill('2020-01-31')
      await apply(agentPage)
      await expect(agentPage.getByText('Nenhum chamado encontrado.')).toBeVisible()
      await t.shot(agentPage, 'periodo-sem-resultado')
      await agentPage.getByRole('button', { name: 'Remover filtro Data' }).click()
      await expect(rows(agentPage)).toHaveCount(4)
    },
  )

  await t.step(
    'Ordem e endereço: escolher Contato crescente ordena e guarda; recarregar mantém',
    async () => {
      await column(agentPage, 'Contato').click()
      await agentPage.getByRole('radio', { name: 'Crescente', exact: true }).click()
      await agentPage.keyboard.press('Escape')
      await expect(agentPage).toHaveURL(/ordem=contato/)
      await expect(rows(agentPage).first()).toContainText('Lúcia Alves')
      await agentPage.getByRole('searchbox', { name: 'Buscar chamados' }).fill('prefeitura')
      await agentPage.reload()
      await expect(agentPage).toHaveURL(/busca=prefeitura/)
      await expect(agentPage.getByRole('searchbox', { name: 'Buscar chamados' })).toHaveValue(
        'prefeitura',
      )
      await expect(rows(agentPage).first()).toContainText('Lúcia Alves')
      await t.shot(agentPage, 'ordem-e-busca-no-endereco')
      await agentPage.getByRole('searchbox', { name: 'Buscar chamados' }).fill('')
    },
  )

  await t.step('Clicar na linha abre a ficha só leitura em /atendimentos/:id', async () => {
    await rows(agentPage)
      .filter({ hasText: 'Paulo Dias' })
      .getByRole('cell', { name: 'Encerrado' })
      .click({ force: true })
    await expect(agentPage).toHaveURL(new RegExp(`/atendimentos/${tickets[1].id}$`))
    await expect(agentPage.getByRole('status', { name: 'Só leitura' })).toBeVisible()
    await expect(agentPage.getByRole('heading', { name: 'Paulo Dias' })).toBeVisible()
    await expect(agentPage.getByRole('textbox', { name: 'Mensagem' })).toHaveCount(0)
    await t.shot(agentPage, 'ficha')
    await agentPage.goBack()
    await expect(rows(agentPage)).toHaveCount(4)
  })

  await t.step('No celular, o botão Filtros mostra a contagem e filtra pelo painel', async () => {
    await agentPage.setViewportSize({ width: 390, height: 844 })
    await expect(agentPage.getByRole('table')).toHaveCount(0)
    await agentPage.getByRole('button', { name: /^Filtros/ }).click()
    const panel = agentPage.getByRole('dialog', { name: 'Filtros' })
    await expect(panel).toBeVisible()
    await panel.getByRole('button', { name: 'Módulos', exact: true }).click()
    await panel.getByRole('checkbox', { name: 'Folha' }).click()
    await panel.getByRole('button', { name: 'Aplicar' }).click()
    await expect(panel).toHaveCount(0)
    await expect(agentPage.getByText('Módulos: Folha')).toBeVisible()
    await expect(agentPage.getByRole('button', { name: 'Filtros, 1 ativo' })).toBeVisible()
    await expect(agentPage.getByRole('list', { name: 'Atendimentos' }).locator('li')).toHaveCount(2)
    await t.shot(agentPage, 'celular-painel-filtros')
    await agentPage.getByRole('button', { name: 'Remover filtro Módulos' }).click()
    await expect(agentPage.getByRole('list', { name: 'Atendimentos' }).locator('li')).toHaveCount(4)
    await agentPage.setViewportSize({ width: 1440, height: 900 })
  })

  const adminPage = await t.signIn(
    {
      key: 'admin',
      email: process.env.VERIFY_APP_ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    },
    { viewport: { width: 1440, height: 900 } },
  )
  await t.step(
    'Administrador: coluna Setor, Responsável e Módulos travados até escolher o setor',
    async () => {
      await adminPage.goto('/atendimentos')
      await expect(
        closedTable(adminPage).getByRole('columnheader', { name: 'Setor' }),
      ).toBeVisible()
      await column(adminPage, 'Responsável').click()
      await expect(adminPage.getByText('Escolha um setor')).toBeVisible()
      await adminPage.keyboard.press('Escape')
      await expect(
        adminPage.getByRole('searchbox', { name: 'Buscar valor de Responsável' }),
      ).toHaveCount(0)
      await column(adminPage, 'Módulos').click()
      await expect(adminPage.getByText('Escolha um setor')).toBeVisible()
      await t.shot(adminPage, 'admin-travado')
      await adminPage.keyboard.press('Escape')
      await expect(
        adminPage.getByRole('searchbox', { name: 'Buscar valor de Módulos' }),
      ).toHaveCount(0)

      await column(adminPage, 'Setor').click()
      await adminPage.getByRole('checkbox', { name: origin.name }).click()
      await apply(adminPage)
      await expect(adminPage).toHaveURL(new RegExp(`setor=${origin.id}`))
      await expect(rows(adminPage)).toHaveCount(4)
      await expect(adminPage.getByText(`Setor: ${origin.name}`)).toBeVisible()

      await column(adminPage, 'Responsável').click()
      await adminPage.getByRole('checkbox', { name: origin.agents[1].name }).click()
      await apply(adminPage)
      await column(adminPage, 'Módulos').click()
      await adminPage.getByRole('searchbox', { name: 'Buscar valor de Módulos' }).fill('folha')
      await adminPage.getByRole('checkbox', { name: 'Folha' }).click()
      await apply(adminPage)
      await expect(rows(adminPage)).toHaveCount(1)
      await t.shot(adminPage, 'admin-filtrado')

      await column(adminPage, 'Setor').click()
      await adminPage.getByRole('checkbox', { name: origin.name }).click()
      await adminPage.getByRole('checkbox', { name: destination.name }).click()
      await apply(adminPage)
      await expect(adminPage).not.toHaveURL(/responsavel|modulo/)
      await expect(adminPage.getByText('Nenhum chamado encontrado.')).toBeVisible()
      await expect(adminPage.getByRole('button', { name: 'Remover filtro Setor' })).toBeVisible()
    },
  )

  await t.step('Estado final no banco e na API', async () => {
    const closed = t.sql(
      `select closure_type, closed_at is not null as has_closed_at from tickets where sector_id = ${origin.id} and status = 'closed' order by closed_at desc`,
    )
    t.observe('Chamados encerrados do setor (banco)', JSON.stringify(closed))
    expect(closed).toHaveLength(4)
    const open = t.sql(
      `select count(*)::int as n from tickets where sector_id = ${origin.id} and status <> 'closed'`,
    )
    t.observe('Chamados abertos do setor, fora da lista (banco)', JSON.stringify(open))
    const response = await agentPage.request.get('/api/closed-tickets?situation=cancelled')
    t.observe('Filtro de situação na API', `HTTP ${response.status()}`)
    expect(response.status()).toBe(200)
    const situations = await response.json()
    expect(situations.total).toBe(1)
    expect(situations.items[0].protocol).toBe(tickets[2].protocol)
    const unknown = await agentPage.request.get('/api/closed-tickets?status=queued')
    t.observe('Filtro desconhecido na API', `HTTP ${unknown.status()}`)
    expect(unknown.status()).toBe(400)
    const other = await agentPage.request.get(`/api/closed-tickets?sectorId=${destination.id}`)
    t.observe('Setor de outro, para atendente', `HTTP ${other.status()}`)
    expect(other.status()).toBe(403)
  })
})
