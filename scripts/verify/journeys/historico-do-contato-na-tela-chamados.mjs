// Aba Histórico do contato na tela Chamados: ver features/historico-do-contato-na-tela-chamados.md.
import { conversationOf, expect, journey, panelOf } from '../scripts/journey-lib.mjs'

await journey('historico-do-contato-na-tela-chamados', async (t) => {
  const { sector, organization, contact, other, resolved } = await t.step(
    'Preparar setor, um contato com cinco chamados encerrados resolvidos e outro contato na fila',
    async () => {
      const seeded = await t.seedSector({ agents: 1, modules: ['Folha'] })
      const org = await t.seedOrganization()
      const organizationId = Number(
        t.sql(`select id from organizations where name = '${org.name}'`)[0].id,
      )
      const moduleId = Number(
        t.sql(`select id from modules where sector_id = ${seeded.id} and name = 'Folha'`)[0].id,
      )
      const customer = t.customer('Rita Histórico')
      const created = await t.seedContact({
        name: customer.name,
        phone: customer.phone,
        organizationId,
        sectorIds: [seeded.id],
      })
      const otherCustomer = t.customer('Bruno Primeiro Chamado')
      await t.seedContact({
        name: otherCustomer.name,
        phone: otherCustomer.phone,
        organizationId,
        sectorIds: [seeded.id],
      })
      const agentApi = await t.apiAs(seeded.agents[0])
      const ticketOf = async (name) => {
        const tickets = await (
          await t.apiOk(agentApi.get(`/api/sectors/${seeded.id}/tickets`), 'listar chamados')
        ).json()
        return tickets.find((ticket) => ticket.contact.name === name)
      }
      const closed = [
        {
          body: 'Preciso da segunda via do boleto do IPTU',
          subject: 'Segunda via do boleto do IPTU',
          resolution: 'Boleto reenviado por e-mail.',
        },
        {
          body: 'A senha do portal não funciona',
          subject: 'Senha do portal do cidadão',
          resolution: 'Senha redefinida no atendimento.',
        },
        {
          body: 'Preciso de ajuda com meus documentos',
          subject: 'Cadastro desatualizado no portal',
          resolution: 'Orientado a atualizar o e-mail.',
        },
        {
          body: 'Preciso de ajuda com meus documentos',
          subject: 'Isenção de IPTU',
          resolution: 'Certidão enviada por e-mail.',
        },
      ]
      const resolved = []
      for (const ticket of closed) {
        await t.phone(seeded.id).receive(customer, ticket.body)
        const current = await ticketOf(customer.name)
        await t.apiOk(agentApi.post(`/api/tickets/${current.id}/assign`), 'assumir para encerrar')
        await t.apiOk(
          agentApi.post(`/api/tickets/${current.id}/close`, {
            data: {
              subject: ticket.subject,
              resolution: ticket.resolution,
              moduleIds: [moduleId],
              organizationId,
            },
          }),
          'encerrar o chamado do histórico',
        )
        resolved.push({ id: current.id, protocol: current.protocol })
      }
      // Um encerrado cujo termo só existe na transcrição de um áudio recebido.
      await t.apiOk(
        t.admin.post(`/api/test/messaging/sectors/${seeded.id}/receive`, {
          data: {
            externalMessageId: `VERIFY-AUDIO-${seeded.id}`,
            phone: customer.phone,
            contactName: customer.name,
            type: 'audio',
            media: { data: 'T2dnUw==', mimeType: 'audio/ogg; codecs=opus', durationSeconds: 7 },
          },
        }),
        'receber o áudio do histórico',
      )
      const withAudio = await ticketOf(customer.name)
      await t.apiOk(agentApi.post(`/api/tickets/${withAudio.id}/assign`), 'assumir o áudio')
      const audioMessage = Number(
        t.sql(`select id from messages where ticket_id = ${withAudio.id} and type = 'audio'`)[0].id,
      )
      await t.apiOk(
        agentApi.post(`/api/messages/${audioMessage}/transcribe`),
        'pedir a transcrição do áudio',
      )
      // A fila do backend transcreve em seguida; espera o texto ficar pronto.
      await expect
        .poll(
          async () =>
            (
              await (
                await t.apiOk(
                  agentApi.get(`/api/tickets/${withAudio.id}/messages`),
                  'ler as mensagens do áudio',
                )
              ).json()
            ).find((message) => message.id === audioMessage)?.transcription?.status,
          { timeout: 15_000 },
        )
        .toBe('done')
      await t.apiOk(
        agentApi.post(`/api/tickets/${withAudio.id}/close`, {
          data: {
            subject: 'Gravação recebida',
            resolution: 'Ouvida pela equipe.',
            moduleIds: [moduleId],
            organizationId,
          },
        }),
        'encerrar o chamado do áudio',
      )
      resolved.push({ id: withAudio.id, protocol: withAudio.protocol })
      await t.phone(seeded.id).receive(customer, 'O boleto veio com valor errado')
      const current = await ticketOf(customer.name)
      await t.phone(seeded.id).receive(otherCustomer, 'Preciso de ajuda')
      const otherTicket = await ticketOf(otherCustomer.name)
      return {
        sector: seeded,
        organization: org,
        contact: { ...customer, id: created.id },
        current,
        other: { ...otherCustomer, ...otherTicket },
        resolved,
      }
    },
  )
  const agent = sector.agents[0]

  const page = await t.openChamados(await t.signIn(agent))
  const panel = panelOf(page)
  const historyTab = panel.getByRole('tab', { name: 'Histórico' })
  const search = panel.getByRole('searchbox', { name: 'Buscar no histórico do contato' })
  const list = panel.getByRole('list', { name: 'Chamados do contato' })

  await t.step('Sem chamado aberto a aba Histórico não aparece', async () => {
    await expect(historyTab).toHaveCount(0)
  })

  const currentId = await t.step(
    'Assumir o chamado e abrir a aba Histórico com os encerrados resolvidos',
    async () => {
      await panel.getByRole('button', { name: `Assumir chamado de ${contact.name}` }).click()
      await expect(page).toHaveURL(/\/chamados\/\d+$/)
      await expect(conversationOf(page)).toBeVisible()
      await historyTab.click()
      await expect(list.getByRole('listitem')).toHaveCount(5)
      await expect(list.getByText('Este chamado')).toHaveCount(0)
      const card = list.getByRole('listitem').filter({ hasText: resolved[2].protocol })
      await expect(card).toContainText('Encerrado')
      await expect(card).toContainText('Cadastro desatualizado no portal')
      await expect(card).toContainText('Orientado a atualizar o e-mail.')
      await expect(card).toContainText(agent.name)
      await expect(card).toContainText(/\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/)
      await expect(card.getByRole('link')).toHaveCount(0)
      await expect(
        card.getByRole('button', { name: `Visualizar chamado ${resolved[2].protocol}` }),
      ).toBeVisible()
      await t.shot(page, 'aba-historico')
      return Number(page.url().split('/').pop())
    },
  )

  await t.step('Buscar o termo e ver o trecho que o backend escolheu', async () => {
    await search.fill('boleto')
    await expect(list.getByRole('listitem')).toHaveCount(1)
    await expect(list).toContainText('Mensagem: “Preciso da segunda via do boleto do IPTU”')
    await expect(panel).toContainText('1 chamado com')
    await search.fill('cadastro')
    await expect(list.getByRole('listitem')).toHaveCount(1)
    await expect(list).toContainText('Assunto: Cadastro desatualizado no portal')
    await search.fill('certidao')
    await expect(list.getByRole('listitem')).toHaveCount(1)
    await expect(list).toContainText('Resolução: Certidão enviada por e-mail.')
    await search.fill('teste do audio')
    await expect(list.getByRole('listitem')).toHaveCount(1)
    await expect(list).toContainText('Transcrição: Transcrição de teste do áudio.')
    await t.shot(page, 'busca-com-trecho')
  })

  await t.step('Um caractere mantém a lista completa e o vazio limpa a busca', async () => {
    await search.fill('b')
    await expect(list.getByRole('listitem')).toHaveCount(5)
    await search.fill('inexistente')
    await expect(panel).toContainText('Nenhum chamado com “inexistente”')
    await panel.getByRole('button', { name: 'Limpar busca' }).last().click()
    await expect(search).toHaveValue('')
    await expect(list.getByRole('listitem')).toHaveCount(5)
    await t.shot(page, 'vazio-e-limpar')
  })

  const trigger = list
    .getByRole('listitem')
    .filter({ hasText: resolved[2].protocol })
    .getByRole('button', { name: `Visualizar chamado ${resolved[2].protocol}` })

  await t.step(
    'Visualizar abre a janela só de leitura sem trocar de rota e devolve o foco',
    async () => {
      await trigger.click()
      const dialog = page.getByRole('dialog', { name: contact.name })
      await expect(dialog).toBeVisible()
      await expect(page).toHaveURL(new RegExp(`/chamados/${currentId}$`))
      await expect(dialog).toContainText('Cadastro desatualizado no portal')
      await expect(dialog).toContainText('Orientado a atualizar o e-mail.')
      await expect(dialog.getByRole('heading', { name: 'Detalhes do encerramento' })).toBeVisible()
      await expect(dialog.getByRole('status', { name: 'Só leitura' })).toContainText('Encerrado em')
      await expect(dialog.getByRole('textbox', { name: 'Mensagem' })).toHaveCount(0)
      await expect(dialog.getByRole('button', { name: 'Corrigir', exact: true })).toHaveCount(0)
      await t.shot(page, 'janela-visualizar')
      await page.keyboard.press('Escape')
      await expect(dialog).toHaveCount(0)
      await expect(trigger).toBeFocused()
      await expect(page).toHaveURL(new RegExp(`/chamados/${currentId}$`))
    },
  )

  await t.step(
    'No celular, a aba entra na fileira do painel, as quatro abas cabem e a janela ocupa a tela',
    async () => {
      await page.setViewportSize({ width: 390, height: 800 })
      await page
        .getByRole('tablist', { name: 'Mostrar' })
        .getByRole('tab', { name: /^Fila/ })
        .click()
      const tabs = panel.getByRole('tablist')
      await expect(tabs.getByRole('tab')).toHaveCount(4)
      expect(await tabs.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
        true,
      )
      await historyTab.click()
      await expect(list).toContainText(resolved[2].protocol)
      await trigger.click()
      const dialog = page.getByRole('dialog', { name: contact.name })
      await expect(dialog).toBeVisible()
      const box = await dialog.boundingBox()
      expect(box?.width).toBe(390)
      expect(box?.height).toBe(800)
      await t.shot(page, 'celular')
      await dialog.getByRole('button', { name: 'Fechar' }).click()
      await expect(dialog).toHaveCount(0)
      await expect(trigger).toBeFocused()
      await page.setViewportSize({ width: 1280, height: 720 })
    },
  )

  await t.step(
    'Trocar de chamado atualiza o contato, limpa a busca e mostra o começo do histórico',
    async () => {
      await historyTab.click()
      await search.fill('boleto')
      await expect(list.getByRole('listitem')).toHaveCount(1)
      await panel.getByRole('tab', { name: 'Fila' }).click()
      await panel.getByRole('button', { name: `Assumir chamado de ${other.name}` }).click()
      await expect(page).toHaveURL(new RegExp(`/chamados/${other.id}$`))
      await historyTab.click()
      await expect(search).toHaveValue('')
      await expect(list).toHaveCount(0)
      await expect(panel).toContainText('Primeiro chamado deste contato. O histórico começa aqui.')
      await t.shot(page, 'trocar-de-chamado')
    },
  )

  await t.step('Estado final no banco', async () => {
    const closed = t.sql(
      `select count(*) as n from tickets where contact_id = ${contact.id} and status = 'closed'`,
    )
    const open = t.sql(
      `select id, status from tickets where contact_id = ${contact.id} and status <> 'closed'`,
    )
    expect(Number(closed[0].n)).toBe(5)
    expect(open).toHaveLength(1)
    t.observe('Chamados do contato', {
      encerrados: Number(closed[0].n),
      aberto: open[0],
      setor: sector.name,
      orgao: organization.name,
    })
  })
})
