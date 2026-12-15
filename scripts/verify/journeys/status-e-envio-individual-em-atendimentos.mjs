// Status no legado e envio individual na lista de Atendimentos: ver
// features/status-e-envio-individual-em-atendimentos.md.
import { expect, journey } from '../scripts/journey-lib.mjs'

// Backend da execução isolada e o token fixo do robô; a jornada faz o papel dele,
// como o teste ponta a ponta.
const backendURL = process.env.VERIFY_APP_BACKEND_URL ?? 'http://127.0.0.1:28090'
const robotToken = 'xet-e2e-robot-token'

const pausa =
  'O lançamento está pausado por falhas seguidas. Retome em Configurações › Sistema legado.'
const motivo = 'Módulo não configurado: Social sem Sistema no legado'

const headers = { Authorization: `Bearer ${robotToken}` }

await journey('status-e-envio-individual-em-atendimentos', async (t) => {
  const data = await t.step(
    'Preparar um setor com sete atendimentos encerrados e a fila do legado',
    async () => {
      const sector = await t.seedSector({ agents: 2, modules: ['Folha'] })
      const organization = await t.seedOrganization()
      const [org] = t.sql(`select id, municipality_id from organizations where name = :'name'`, {
        name: organization.name,
      })
      const module = t.sql(`select id from modules where sector_id = ${sector.id} limit 1`)[0]
      const people = [
        { key: 'notSent', name: 'Rita Não Enviado' },
        { key: 'queued', name: 'Paulo Na Fila' },
        { key: 'sending', name: 'Lúcia Enviando' },
        { key: 'launched', name: 'Marcos Lançado' },
        { key: 'failed', name: 'Regina Erro' },
        { key: 'cancelled', name: 'Aline Cancelada' },
        { key: 'extraNotSent', name: 'Bruno Não Enviado' },
        { key: 'extraNotSent2', name: 'Diego Não Enviado' },
      ].map((person) => ({ ...person, customer: t.customer(person.name) }))
      for (const person of people) {
        await t.seedContact({
          name: person.customer.name,
          phone: person.customer.phone,
          organizationId: Number(org.id),
          sectorIds: [sector.id],
        })
        await t.phone(sector.id).receive(person.customer, 'Bom dia')
      }

      const agentApi = await t.apiAs(sector.agents[0])
      const tickets = {}
      for (const person of people.filter((item) => item.key !== 'cancelled')) {
        const list = await (
          await t.apiOk(agentApi.get(`/api/sectors/${sector.id}/tickets`), 'listar chamados')
        ).json()
        const ticket = list.find((item) => item.contact.name === person.customer.name)
        await t.apiOk(agentApi.post(`/api/tickets/${ticket.id}/assign`), 'assumir o chamado')
        await t.apiOk(
          agentApi.post(`/api/tickets/${ticket.id}/close`, {
            data: {
              subject: `Assunto ${person.name}`,
              resolution: 'Resolvido.',
              moduleIds: [Number(module.id)],
              organizationId: Number(org.id),
            },
          }),
          `encerrar ${person.name}`,
        )
        const [row] = t.sql(`select id, protocol from tickets where id = ${ticket.id}`)
        tickets[person.key] = { id: Number(row.id), protocol: row.protocol }
      }
      const cancelled = people.find((item) => item.key === 'cancelled')
      const list = await (
        await t.apiOk(agentApi.get(`/api/sectors/${sector.id}/tickets`), 'listar chamados')
      ).json()
      const cancelledTicket = list.find((item) => item.contact.name === cancelled.customer.name)
      await t.apiOk(
        agentApi.post(`/api/tickets/${cancelledTicket.id}/assign`),
        'assumir o chamado cancelado',
      )
      await t.apiOk(
        agentApi.post(`/api/tickets/${cancelledTicket.id}/cancel`, {
          data: { reason: 'Engano do contato.' },
        }),
        'cancelar o atendimento',
      )
      const [cancelledRow] = t.sql(
        `select id, protocol from tickets where id = ${cancelledTicket.id}`,
      )
      tickets.cancelled = {
        id: Number(cancelledRow.id),
        protocol: cancelledRow.protocol,
      }

      await t.apiOk(
        t.admin.put(`/api/organizations/${org.id}`, {
          data: {
            name: organization.name,
            cnpj: '',
            municipalityId: Number(org.municipality_id),
            legacyCode: 'CLI-1',
          },
        }),
        'configurar o órgão no de-para',
      )
      await t.apiOk(
        t.admin.put(`/api/sectors/${sector.id}`, {
          data: { name: sector.name, legacySector: 'SOCIAL' },
        }),
        'configurar o setor no de-para',
      )
      await t.apiOk(
        t.admin.put(`/api/sectors/${sector.id}/modules/${module.id}/legacy-system`, {
          data: { legacySystem: 'SIS-1' },
        }),
        'configurar o módulo no de-para',
      )
      const agent = sector.agents[0]
      await t.apiOk(
        t.admin.put(`/api/users/${agent.id}`, {
          data: {
            name: agent.name,
            email: agent.email,
            role: 'agent',
            sectorId: sector.id,
            active: true,
            legacyUser: 'ATENDENTE',
          },
        }),
        'configurar o atendente no de-para',
      )

      const enqueue = (key) =>
        t.apiOk(
          t.admin.post(`/api/legacy-launch/${tickets[key].id}/enqueue`),
          `colocar ${key} na fila`,
        )
      await enqueue('sending')
      await enqueue('launched')
      await enqueue('failed')

      const claim = async () => {
        const response = await t.admin.post(`${backendURL}/internal/legacy/next`, { headers })
        expect(response.status()).toBe(200)
        return response.json()
      }
      const result = (body) =>
        t.admin.post(`${backendURL}/internal/legacy/results`, { headers, data: body })

      let sending = false
      let launched = false
      let failed = false
      for (let i = 0; i < 10 && !(sending && launched && failed); i++) {
        const current = await claim()
        if (current.protocol === tickets.launched.protocol) {
          expect(
            (
              await result({
                claimId: current.claimId,
                outcome: 'launched',
                legacyNumber: '458721',
              })
            ).status(),
          ).toBe(204)
          launched = true
        } else if (current.protocol === tickets.failed.protocol) {
          expect(
            (
              await result({
                claimId: current.claimId,
                outcome: 'failed',
                errorKind: 'field_refused',
                errorReason: motivo,
              })
            ).status(),
          ).toBe(204)
          failed = true
        } else {
          expect(current.protocol).toBe(tickets.sending.protocol)
          sending = true
        }
      }
      expect({ sending, launched, failed }).toEqual({
        sending: true,
        launched: true,
        failed: true,
      })
      await enqueue('queued')
      return { sector, organization, tickets, people }
    },
  )
  const { sector, tickets, people } = data
  const nameOf = (key) => people.find((person) => person.key === key).customer.name
  const rows = (page) => page.getByRole('table').locator('tbody').getByRole('row')
  const rowOf = (page, key) => rows(page).filter({ hasText: tickets[key].protocol })
  const cardOf = (page, key) =>
    page
      .getByRole('list', { name: 'Atendimentos' })
      .locator('li')
      .filter({ hasText: nameOf(key) })
  const trigger = (scope) =>
    scope.getByRole('button', { name: 'Erro no lançamento no legado, ver motivo' })
  const menuTrigger = (scope) => scope.getByRole('button', { name: 'Ações do status no legado' })
  const chooseAction = async (targetPage, scope, name) => {
    await menuTrigger(scope).click()
    await targetPage.getByRole('menuitem', { name, exact: true }).click()
    await expect(targetPage.getByRole('menu')).toHaveCount(0)
  }

  const page = await t.signIn(sector.supervisor, { viewport: { width: 1620, height: 1000 } })

  await t.step('Supervisor vê a coluna e os seis estados, sem ordenar a coluna', async () => {
    await page.goto('/atendimentos')
    await expect(page.getByRole('heading', { name: 'Atendimentos' })).toBeVisible()
    await expect(
      page.getByRole('table').getByRole('columnheader', { name: 'Status no legado' }),
    ).toBeVisible()
    await page
      .getByRole('table')
      .getByRole('button', { name: 'Status no legado', exact: true })
      .click()
    await expect(page.getByText('Ordenar')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(rowOf(page, 'notSent')).toContainText('Não enviado')
    await expect(rowOf(page, 'queued')).toContainText('Na fila')
    await expect(rowOf(page, 'sending')).toContainText('Enviando')
    await expect(rowOf(page, 'launched')).toContainText('Lançado')
    await expect(rowOf(page, 'launched').getByText('nº 458721', { exact: true })).toHaveCount(0)
    await expect(rowOf(page, 'failed')).toContainText('Erro')
    await expect(rowOf(page, 'cancelled')).toContainText('Não se aplica')
    await expect(menuTrigger(rowOf(page, 'notSent'))).toBeVisible()
    await t.shot(page, 'lista-com-os-seis-estados')

    await rowOf(page, 'launched')
      .getByRole('button', { name: 'Lançado no legado, ver detalhes' })
      .hover()
    const detail = page.locator('[data-detail-card]')
    await expect(detail).toContainText('Lançamento no legado')
    await expect(detail).toContainText('nº 458721')
    await t.shot(page, 'detalhe-lancado')
    await page.getByRole('heading', { name: 'Atendimentos' }).hover()
    await expect(detail).toHaveCount(0)
  })

  await t.step('Ao rolar, o cabeçalho fixo fica por cima da coluna Status no legado', async () => {
    await page.setViewportSize({ width: 1620, height: 480 })
    const covered = await page.evaluate(() => {
      const container = document.querySelector('[data-slot="table-container"]')
      container.scrollTop = container.scrollHeight
      const head = container.querySelector('thead').getBoundingClientRect()
      for (const row of container.querySelectorAll('tbody tr')) {
        const cell = row.querySelector('td:last-child')
        if (!cell) continue
        const rect = cell.getBoundingClientRect()
        if (rect.top < head.bottom && rect.bottom > head.top) {
          const hit = document.elementFromPoint(rect.left + 8, Math.max(rect.top, head.top) + 2)
          return Boolean(hit?.closest('thead'))
        }
      }
      return false
    })
    expect(covered).toBe(true)
    await t.shot(page, 'cabecalho-por-cima-ao-rolar')
    await page.setViewportSize({ width: 1620, height: 1000 })
  })

  await t.step('O motivo abre pelo mouse, pelo teclado e pelo clique, e fecha', async () => {
    const motivoCard = page.getByText('Motivo do erro')
    await trigger(rowOf(page, 'failed')).hover()
    await expect(motivoCard).toBeVisible()
    await expect(page.getByText(motivo).last()).toBeVisible()
    await t.shot(page, 'motivo-pelo-mouse')
    await page.getByRole('heading', { name: 'Atendimentos' }).hover()
    await expect(motivoCard).toHaveCount(0)

    await trigger(rowOf(page, 'failed')).focus()
    await expect(motivoCard).toBeVisible()
    await t.shot(page, 'motivo-pelo-teclado')
    await page.keyboard.press('Escape')
    await expect(motivoCard).toHaveCount(0)

    await trigger(rowOf(page, 'failed')).click()
    await expect(motivoCard).toBeVisible()
    await page.getByRole('heading', { name: 'Atendimentos' }).click()
    await expect(motivoCard).toHaveCount(0)

    await rowOf(page, 'queued').getByText('Na fila', { exact: true }).click()
    await expect(page).toHaveURL(/\/atendimentos$/)
    await expect(page.getByText('Motivo do erro')).toHaveCount(0)
  })

  await t.step('Tentar de novo leva o Erro para Na fila com o dado da API', async () => {
    await chooseAction(page, rowOf(page, 'failed'), 'Tentar de novo')
    await expect(rowOf(page, 'failed')).toContainText('Na fila')
    const [launch] = t.sql(
      `select status from legacy_launches where ticket_id = ${tickets.failed.id}`,
    )
    expect(launch.status).toBe('pending')
    await t.shot(page, 'depois-do-tentar-de-novo')
  })

  await t.step('Com a fila pausada, o Tentar de novo mostra o aviso do 409', async () => {
    // O robô reserva o chamado que voltou e recusa o login: a fila pausa.
    let stopped = false
    for (let i = 0; i < 10 && !stopped; i++) {
      const response = await t.admin.post(`${backendURL}/internal/legacy/next`, { headers })
      if (response.status() === 204) break
      expect(response.status()).toBe(200)
      const current = await response.json()
      if (current.protocol === tickets.failed.protocol) {
        expect(
          (
            await t.admin.post(`${backendURL}/internal/legacy/results`, {
              headers,
              data: {
                claimId: current.claimId,
                outcome: 'failed',
                errorKind: 'login_refused',
                errorReason: 'O login no legado foi recusado.',
              },
            })
          ).status(),
        ).toBe(204)
        stopped = true
      }
    }
    expect(stopped).toBe(true)
    const [settings] = t.sql(
      'select paused_at is not null as paused, paused_reason from legacy_launch_settings',
    )
    expect(settings.paused).toBe(true)

    await page.reload()
    await expect(rowOf(page, 'failed')).toContainText('Erro')
    await chooseAction(page, rowOf(page, 'failed'), 'Tentar de novo')
    await expect(page.getByText(pausa)).toBeVisible()
    await expect(rowOf(page, 'failed')).toContainText('Erro')
    await t.shot(page, 'fila-pausada-aviso')
  })

  await t.step('Colocar na fila funciona com a fila pausada', async () => {
    await chooseAction(page, rowOf(page, 'notSent'), 'Colocar na fila')
    await expect(rowOf(page, 'notSent')).toContainText('Na fila')
    const [launch] = t.sql(
      `select status, claimed_at from legacy_launches where ticket_id = ${tickets.notSent.id}`,
    )
    expect(launch.status).toBe('pending')
    expect(launch.claimed_at).toBe(null)
    await t.shot(page, 'colocado-na-fila-pausado')
  })

  await t.step('No celular os cartões mostram o estado e o toque abre o motivo', async () => {
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(page.getByRole('table')).toHaveCount(0)
    await expect(cardOf(page, 'notSent')).toContainText('Na fila')
    await expect(cardOf(page, 'extraNotSent')).toContainText('Não enviado')
    await expect(cardOf(page, 'extraNotSent2')).toContainText('Não enviado')
    await expect(cardOf(page, 'sending')).toContainText('Enviando')
    await expect(cardOf(page, 'launched')).toContainText('Lançado')
    await expect(cardOf(page, 'launched').getByText('nº 458721', { exact: true })).toHaveCount(0)
    await cardOf(page, 'launched')
      .getByRole('button', { name: 'Lançado no legado, ver detalhes' })
      .click()
    await expect(cardOf(page, 'launched').locator('[data-inline-detail]')).toContainText(
      'nº 458721',
    )
    await t.shot(page, 'detalhe-lancado-celular')
    await cardOf(page, 'launched')
      .getByRole('button', { name: 'Lançado no legado, ver detalhes' })
      .click()
    await expect(cardOf(page, 'launched').locator('[data-inline-detail]')).toHaveCount(0)
    await expect(cardOf(page, 'failed')).toContainText('Erro')
    await expect(cardOf(page, 'cancelled')).toContainText('Não se aplica')
    await expect(cardOf(page, 'failed')).toContainText('No legado')
    await t.shot(page, 'cartoes-no-celular')

    await trigger(cardOf(page, 'failed')).click()
    await expect(cardOf(page, 'failed').getByText('Motivo do erro')).toBeVisible()
    await expect(cardOf(page, 'failed')).toContainText('O login no legado foi recusado.')
    await t.shot(page, 'toque-no-erro-celular')

    await chooseAction(page, cardOf(page, 'failed'), 'Tentar de novo')
    await expect(cardOf(page, 'failed').getByText(pausa)).toBeVisible()
    await expect(cardOf(page, 'failed')).toContainText('Erro')
    await t.shot(page, 'aviso-da-pausa-celular')

    await chooseAction(page, cardOf(page, 'extraNotSent2'), 'Colocar na fila')
    await expect(cardOf(page, 'extraNotSent2')).toContainText('Na fila')
  })

  await page.setViewportSize({ width: 1620, height: 1000 })

  await t.step('Supervisor marca Lançado manualmente com o número e desfaz', async () => {
    await chooseAction(page, rowOf(page, 'extraNotSent'), 'Lançado manualmente')
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('heading', { name: 'Lançado manualmente' })).toBeVisible()
    await dialog.getByLabel('Número no 4R (opcional)').fill('4788')
    await dialog.getByRole('button', { name: 'Marcar como lançado' }).click()
    await expect(rowOf(page, 'extraNotSent')).toContainText('Lançado manualmente')
    await expect(rowOf(page, 'extraNotSent').getByText('nº 4788', { exact: true })).toHaveCount(0)
    await expect(
      rowOf(page, 'extraNotSent').getByText(sector.supervisor.name, { exact: true }),
    ).toHaveCount(0)
    await rowOf(page, 'extraNotSent')
      .getByRole('button', { name: 'Lançado manualmente no legado, ver detalhes' })
      .hover()
    const manualDetail = page.locator('[data-detail-card]')
    await expect(manualDetail).toContainText('nº 4788')
    await expect(manualDetail).toContainText(`Marcado por ${sector.supervisor.name}`)
    await expect(manualDetail).toContainText('Hoje')
    await t.shot(page, 'detalhe-lancado-manualmente')
    await page.getByRole('heading', { name: 'Atendimentos' }).hover()
    const [marked] = t.sql(
      `select status, legacy_number from legacy_launches where ticket_id = ${tickets.extraNotSent.id}`,
    )
    expect(marked).toMatchObject({ status: 'manual', legacy_number: '4788' })
    await t.shot(page, 'lancado-manualmente')

    await chooseAction(page, rowOf(page, 'extraNotSent'), 'Desfazer')
    const undo = page.getByRole('dialog')
    await expect(undo.getByRole('heading', { name: 'Desfazer Lançado manualmente' })).toBeVisible()
    await undo.getByRole('button', { name: 'Voltar para Não enviado' }).click()
    await expect(rowOf(page, 'extraNotSent')).toContainText('Não enviado')
    expect(
      t.sql(`select 1 from legacy_launches where ticket_id = ${tickets.extraNotSent.id}`),
    ).toEqual([])
    await t.shot(page, 'lancado-manualmente-desfeito')

    await chooseAction(page, rowOf(page, 'extraNotSent'), 'Lançado manualmente')
    await page.getByRole('dialog').getByLabel('Número no 4R (opcional)').fill('4788')
    await page.getByRole('dialog').getByRole('button', { name: 'Marcar como lançado' }).click()
    await expect(rowOf(page, 'extraNotSent')).toContainText('Lançado manualmente')
  })

  const adminPage = await t.signIn(
    {
      email: process.env.VERIFY_APP_ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    },
    { viewport: { width: 1620, height: 1000 } },
  )

  await t.step('Administrador vê a coluna no setor do chamado', async () => {
    await adminPage.goto(`/atendimentos?setor=${sector.id}`)
    await expect(
      adminPage.getByRole('table').getByRole('columnheader', { name: 'Status no legado' }),
    ).toBeVisible()
    await expect(rows(adminPage).filter({ hasText: tickets.launched.protocol })).toContainText(
      'Lançado',
    )
    await expect(
      menuTrigger(rows(adminPage).filter({ hasText: tickets.failed.protocol })),
    ).toBeVisible()
    await t.shot(adminPage, 'admin-coluna')
  })

  const agentPage = await t.signIn(sector.agents[0], { viewport: { width: 1620, height: 1000 } })

  await t.step(
    'Atendente vê a coluna só nos chamados que ele encerrou, com Lançado manualmente e Tentar de novo em Erro',
    async () => {
      await agentPage.goto('/atendimentos')
      await expect(agentPage.getByRole('heading', { name: 'Atendimentos' })).toBeVisible()
      await expect(
        agentPage.getByRole('table').getByRole('columnheader', { name: 'Status no legado' }),
      ).toBeVisible()
      await expect(agentPage.getByRole('button', { name: 'Colocar na fila' })).toHaveCount(0)
      const failedRow = rows(agentPage).filter({ hasText: tickets.failed.protocol })
      await expect(menuTrigger(failedRow)).toBeVisible()
      await menuTrigger(failedRow).click()
      await expect(
        agentPage.getByRole('menuitem', { name: 'Tentar de novo', exact: true }),
      ).toBeVisible()
      await expect(
        agentPage.getByRole('menuitem', { name: 'Lançado manualmente', exact: true }),
      ).toBeVisible()
      await expect(
        agentPage.getByRole('menuitem', { name: 'Colocar na fila', exact: true }),
      ).toHaveCount(0)
      await agentPage.keyboard.press('Escape')
      await expect(agentPage.getByRole('menu')).toHaveCount(0)
      const manualRow = rows(agentPage).filter({ hasText: tickets.extraNotSent.protocol })
      await expect(manualRow).toContainText('Lançado manualmente')
      await expect(manualRow.getByText('nº 4788', { exact: true })).toHaveCount(0)
      await manualRow
        .getByRole('button', { name: 'Lançado manualmente no legado, ver detalhes' })
        .hover()
      await expect(agentPage.locator('[data-detail-card]')).toContainText('nº 4788')
      await expect(agentPage.locator('[data-detail-card]')).toContainText(
        `Marcado por ${sector.supervisor.name}`,
      )
      await agentPage.getByRole('heading', { name: 'Atendimentos' }).hover()
      await expect(menuTrigger(manualRow)).toHaveCount(0)
      await expect(manualRow.getByRole('button', { name: 'Desfazer' })).toHaveCount(0)
      await t.shot(agentPage, 'atendente')

      await chooseAction(agentPage, failedRow, 'Tentar de novo')
      await expect(agentPage.getByText(pausa)).toBeVisible()
      await expect(failedRow).toContainText('Erro')
      await t.shot(agentPage, 'atendente-tentar-de-novo-pausado')

      await agentPage.setViewportSize({ width: 390, height: 844 })
      await expect(agentPage.getByRole('list', { name: 'Atendimentos' })).toContainText(
        nameOf('extraNotSent'),
      )
      const manualCard = cardOf(agentPage, 'extraNotSent')
      await manualCard.scrollIntoViewIfNeeded()
      await expect(manualCard).toContainText('No legado')
      await expect(manualCard).toContainText('Lançado manualmente')
      await expect(manualCard.getByText('nº 4788', { exact: true })).toHaveCount(0)
      await expect(menuTrigger(manualCard)).toHaveCount(0)
      await expect(manualCard.getByRole('button', { name: 'Desfazer' })).toHaveCount(0)
      await manualCard
        .getByRole('button', { name: 'Lançado manualmente no legado, ver detalhes' })
        .click()
      await expect(manualCard.locator('[data-inline-detail]')).toContainText('nº 4788')
      await t.shot(agentPage, 'atendente-celular')
    },
  )

  await t.step('Estado final no banco', async () => {
    const launches = t.sql(
      `select t.protocol, l.status, l.claimed_at is not null as reserved, l.legacy_number,
              l.marked_by_id is not null as marked
         from legacy_launches l
         join tickets t on t.id = l.ticket_id
        where t.sector_id = ${sector.id}
        order by t.protocol`,
    )
    t.observe('Lançamentos do setor', JSON.stringify(launches))
    const [settings] = t.sql(
      'select paused_at is not null as paused, paused_reason from legacy_launch_settings',
    )
    t.observe('Fila do legado', JSON.stringify(settings))
    expect(settings.paused).toBe(true)
    const paused = t.sql(
      `select count(*)::int as n from legacy_launches l join tickets t on t.id = l.ticket_id
        where t.sector_id = ${sector.id} and l.status = 'pending' and l.claimed_at is null`,
    )
    expect(paused[0].n).toBeGreaterThanOrEqual(2)
    const [manual] = t.sql(
      `select status, legacy_number, marked_by_id from legacy_launches
        where ticket_id = ${tickets.extraNotSent.id}`,
    )
    expect(manual).toMatchObject({ status: 'manual', legacy_number: '4788' })
  })
})
