// Aba Histórico do contato na tela Chamados: ver features/historico-do-contato-na-tela-chamados.md.
import { conversationOf, expect, journey, panelOf } from '../scripts/journey-lib.mjs'

await journey('historico-do-contato-na-tela-chamados', async (t) => {
  const { sector, organization, contact, other } = await t.step(
    'Preparar setor, um contato com quatro chamados encerrados e outro contato na fila',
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
      const created = await (
        await t.apiOk(
          t.admin.post('/api/contacts', {
            data: {
              name: customer.name,
              phone: customer.phone,
              organizationId,
              sectorIds: [seeded.id],
            },
          }),
          'cadastrar o contato do histórico',
        )
      ).json()
      const otherCustomer = t.customer('Bruno Primeiro Chamado')
      await t.apiOk(
        t.admin.post('/api/contacts', {
          data: {
            name: otherCustomer.name,
            phone: otherCustomer.phone,
            organizationId,
            sectorIds: [seeded.id],
          },
        }),
        'cadastrar o outro contato',
      )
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

  const currentId = await t.step('Assumir o chamado e abrir a aba Histórico', async () => {
    await panel.getByRole('button', { name: `Assumir chamado de ${contact.name}` }).click()
    await expect(page).toHaveURL(/\/chamados\/\d+$/)
    await expect(conversationOf(page)).toBeVisible()
    await historyTab.click()
    await expect(list.getByRole('listitem')).toHaveCount(6)
    await expect(list.getByRole('listitem').filter({ hasText: 'Este chamado' })).toContainText(
      'Em atendimento',
    )
    await t.shot(page, 'aba-historico')
    return Number(page.url().split('/').pop())
  })

  await t.step('Buscar o termo e ver o trecho que o backend escolheu', async () => {
    await search.fill('boleto')
    await expect(list.getByRole('listitem')).toHaveCount(2)
    await expect(list).toContainText('Mensagem: “Preciso da segunda via do boleto do IPTU”')
    await expect(panel).toContainText('2 chamados com')
    await search.fill('cadastro')
    await expect(list.getByRole('listitem')).toHaveCount(1)
    await expect(list).toContainText('Assunto: Cadastro desatualizado no portal')
    await search.fill('certidao')
    await expect(list).toContainText('Resolução: Certidão enviada por e-mail.')
    await search.fill('teste do audio')
    await expect(list.getByRole('listitem')).toHaveCount(1)
    await expect(list).toContainText('Transcrição: Transcrição de teste do áudio.')
    await t.shot(page, 'busca-com-trecho')
  })

  await t.step('Um caractere mantém a lista completa e o vazio limpa a busca', async () => {
    await search.fill('b')
    await expect(list.getByRole('listitem')).toHaveCount(6)
    await search.fill('inexistente')
    await expect(panel).toContainText('Nenhum chamado com “inexistente”')
    await panel.getByRole('button', { name: 'Limpar busca' }).last().click()
    await expect(search).toHaveValue('')
    await expect(list.getByRole('listitem')).toHaveCount(6)
    await t.shot(page, 'vazio-e-limpar')
  })

  await t.step('Abrir um resultado e voltar para a conversa de onde saiu', async () => {
    await search.fill('cadastro')
    await expect(list.getByRole('listitem')).toHaveCount(1)
    await list.getByRole('link').first().click()
    await expect(page).toHaveURL(/\/atendimentos\/\d+$/)
    await page.getByRole('link', { name: 'Voltar ao histórico' }).click()
    await expect(page).toHaveURL(new RegExp(`/chamados/${currentId}$`))
    await expect(conversationOf(page)).toBeVisible()
  })

  await t.step('Trocar de chamado atualiza o contato e limpa a busca', async () => {
    await historyTab.click()
    await search.fill('boleto')
    await expect(list.getByRole('listitem')).toHaveCount(2)
    await panel.getByRole('tab', { name: 'Fila' }).click()
    await panel.getByRole('button', { name: `Assumir chamado de ${other.name}` }).click()
    await expect(page).toHaveURL(new RegExp(`/chamados/${other.id}$`))
    await historyTab.click()
    await expect(search).toHaveValue('')
    await expect(list.getByRole('listitem')).toHaveCount(1)
    await expect(panel).toContainText('Primeiro chamado deste contato')
    await t.shot(page, 'trocar-de-chamado')
  })

  await t.step('No celular, a aba entra na fileira do painel e as quatro abas cabem', async () => {
    await page.setViewportSize({ width: 390, height: 800 })
    await page.getByRole('tablist', { name: 'Mostrar' }).getByRole('tab', { name: /^Fila/ }).click()
    const tabs = panel.getByRole('tablist')
    await expect(tabs.getByRole('tab')).toHaveCount(4)
    expect(await tabs.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
    await historyTab.click()
    await expect(list).toContainText(other.protocol)
    await t.shot(page, 'celular')
  })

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
