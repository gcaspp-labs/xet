// Painel de Chamados com Em atendimento: ver features/em-atendimento-painel.md.
import { conversationOf, expect, journey, mineOf, panelOf } from '../scripts/journey-lib.mjs'

await journey('em-atendimento-painel', async (t) => {
  const prepared = await t.step(
    'Preparar setor com dois chamados em atendimento e um na fila',
    async () => {
      const sector = await t.seedSector({ agents: 1 })
      const agent = sector.agents[0]
      const api = await t.apiAs(agent)
      const phone = t.phone(sector.id)
      const first = t.customer('Alice Em Atendimento')
      const second = t.customer('Bruno Em Atendimento')
      const queued = t.customer('Carla Na Fila')
      const ticketOf = async (name) => {
        const tickets = await (
          await t.apiOk(api.get(`/api/sectors/${sector.id}/tickets`), 'listar chamados')
        ).json()
        return tickets.find((ticket) => ticket.contact.name === name)
      }
      const started = []
      for (const customer of [first, second]) {
        await phone.receive(customer, 'Preciso de atendimento')
        const ticket = await ticketOf(customer.name)
        await t.apiOk(api.post(`/api/tickets/${ticket.id}/assign`), 'assumir chamado')
        started.push({ ...customer, ...ticket })
      }
      await phone.receive(queued, 'Ainda na fila')
      const queuedTicket = await ticketOf(queued.name)
      return { sector, agent, started, queued: { ...queued, ...queuedTicket } }
    },
  )
  const { sector, agent, started, queued } = prepared
  const page = await t.openChamados(await t.signIn(agent))
  const panel = panelOf(page)
  const progressTab = panel.getByRole('tab', { name: 'Em atendimento' })
  const list = panel.getByRole('list', { name: 'Chamados em atendimento' })

  await t.step(
    'Sem chamado aberto o painel tem Fila, Pendentes e Em atendimento, sem Assuntos',
    async () => {
      const tabs = panel.getByRole('tablist')
      await expect(tabs.getByRole('tab')).toHaveCount(3)
      await expect(panel.getByRole('tab', { name: 'Assuntos' })).toHaveCount(0)
      await expect(panel.getByRole('tab', { name: 'Histórico' })).toHaveCount(0)
      await expect(progressTab).toBeVisible()
      await t.shot(page, 'painel-sem-chamado')
    },
  )

  await t.step('Em atendimento lista os chamados com Você, protocolo, órgão e tempo', async () => {
    await progressTab.click()
    await expect(list.getByRole('listitem')).toHaveCount(2)
    const row = list.getByRole('listitem').filter({ hasText: started[1].name })
    await expect(row).toContainText(started[1].protocol)
    await expect(row).toContainText('Não cadastrado')
    await expect(row).toContainText('Você')
    await expect(row).toContainText(/há /)
    await t.shot(page, 'aba-em-atendimento')
  })

  await t.step('A lista atualiza ao vivo quando um chamado é assumido', async () => {
    const api = await t.apiAs(agent)
    const tickets = await (
      await t.apiOk(api.get(`/api/sectors/${sector.id}/tickets`), 'listar chamados')
    ).json()
    const ticket = tickets.find((item) => item.contact.name === queued.name)
    await t.apiOk(api.post(`/api/tickets/${ticket.id}/assign`), 'assumir pela api')
    await expect(list.getByRole('listitem')).toHaveCount(3)
    await expect(list.getByRole('listitem').first()).toContainText(queued.name)
    await t.shot(page, 'atualizacao-ao-vivo')
  })

  await t.step(
    'Com chamado aberto entram as quatro abas e o clique na linha abre a janela sem trocar a rota',
    async () => {
      await mineOf(page)
        .getByRole('link', { name: new RegExp(started[0].name) })
        .click()
      await expect(page).toHaveURL(/\/chamados\/\d+$/)
      const ticketUrl = page.url()
      const tabs = panel.getByRole('tablist')
      await expect(tabs.getByRole('tab')).toHaveCount(4)
      await expect(panel.getByRole('tab', { name: 'Histórico' })).toBeVisible()
      await progressTab.click()
      const trigger = list
        .getByRole('listitem')
        .filter({ hasText: started[1].name })
        .getByRole('button', { name: started[1].name })
      await trigger.click()
      const dialog = page.getByRole('dialog', { name: started[1].name })
      await expect(dialog).toBeVisible()
      await expect(page).toHaveURL(ticketUrl)
      await expect(dialog).toContainText('Preciso de atendimento')
      await expect(dialog.getByRole('status', { name: 'Só leitura' })).toContainText(
        'Em atendimento com',
      )
      await expect(dialog.getByRole('textbox', { name: 'Mensagem' })).toHaveCount(0)
      await t.shot(page, 'janela-visualizar')
      await page.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)
      await expect(trigger).toBeFocused()
      await expect(page).toHaveURL(ticketUrl)
      await expect(progressTab).toHaveAttribute('aria-selected', 'true')
      await expect(conversationOf(page)).toBeVisible()
    },
  )

  await t.step('Estado final no banco', async () => {
    const rows = t.sql(
      `select status, count(*)::int as n from tickets where sector_id = ${sector.id} group by status order by status`,
    )
    expect(rows).toEqual([{ status: 'in_progress', n: 3 }])
    t.observe('Chamados do setor', rows)
  })
})
