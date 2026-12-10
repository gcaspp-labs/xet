// Mesclar chamado novo em atendimento encerrado: ver features/mesclar-novo-em-encerrado.md.
import {
  atendimentosRowOf,
  conversationOf,
  expect,
  expectAuditOrder,
  journey,
  panelOf,
  queueRowOf,
} from '../scripts/journey-lib.mjs'

// O robô do legado, pelo contrato do adaptador falso: a jornada faz o papel dele, como o teste
// ponta a ponta, sem tocar no 4R real (docs/agents/commands.md, Evidência).
const backendURL = process.env.VERIFY_APP_BACKEND_URL ?? 'http://127.0.0.1:28090'
const robotToken = 'xet-e2e-robot-token'
const robotHeaders = { Authorization: `Bearer ${robotToken}` }

// Confere na tela que a primeira mensagem aparece acima da última: a ordem do tempo na conversa.
async function expectInTimeOrder(conversation, firstText, lastText) {
  const first = conversation.getByText(firstText)
  const last = conversation.getByText(lastText)
  await expect(first).toBeVisible()
  await expect(last).toBeVisible()
  const firstAt = await first.boundingBox()
  const lastAt = await last.boundingBox()
  if (!firstAt || !lastAt) {
    throw new Error('As duas mensagens precisam estar visíveis para conferir a ordem do tempo.')
  }
  expect(firstAt.y).toBeLessThan(lastAt.y)
}

async function openActionsMenu(page) {
  await page.getByRole('button', { name: 'Mais ações' }).click()
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  return menu
}

async function openMergeFromMenu(page) {
  const menu = await openActionsMenu(page)
  await menu.getByRole('menuitem', { name: 'Mesclar em encerrado', exact: true }).click()
}

await journey('mesclar-novo-em-encerrado', async (t) => {
  const originalResolution = 'Enviada por e-mail, a pedido da servidora.'
  const editedResolution = 'Resolvido com o contato e a segunda via enviada por e-mail.'
  const queueMergeMessage = 'Deu certo, obrigado! Só preciso confirmar uma coisa.'
  const secondMessage = 'Também queria o comprovante de rendimentos'
  const refreshMessage = 'Ah, e o do ano passado também.'

  // A mesa do robô: reserva o lançamento de `protocol`. Um lançamento de outra execução que apareça
  // na frente é liberado como erro passageiro para não prender a fila; os dos chamados desta
  // jornada não são tocados, e a jornada falha alto se um deles vier antes do esperado. Os chamados
  // novos não têm lançamento, então só os três que já existem entram na lista.
  async function claimLaunch(protocol, ownProtocols) {
    for (let i = 0; i < 20; i++) {
      const response = await t.admin.post(`${backendURL}/internal/legacy/next`, {
        headers: robotHeaders,
      })
      if (response.status() === 204) {
        return null
      }
      expect(response.status()).toBe(200)
      const claim = await response.json()
      if (claim.protocol === protocol) {
        return claim
      }
      if (ownProtocols.includes(claim.protocol)) {
        throw new Error(
          `O lançamento de ${claim.protocol} veio antes do de ${protocol}: a jornada não o libera.`,
        )
      }
      const released = await t.admin.post(`${backendURL}/internal/legacy/results`, {
        headers: robotHeaders,
        data: {
          claimId: claim.claimId,
          outcome: 'failed',
          errorKind: 'unavailable',
          errorReason: 'Verificação do app.',
        },
      })
      expect(released.status()).toBe(204)
    }
    return null
  }

  const { sector, customer, other, a, b, n1 } = await t.step(
    'Preparar setor com de-para, dois encerrados lançáveis e o chamado novo na Fila',
    async () => {
      const seeded = await t.seedSector({ agents: 1, modules: ['Protocolo'] })
      const agent = seeded.agents[0]
      const org = await t.seedOrganization()
      const [orgRow] = t.sql(
        `select id, municipality_id from organizations where name = '${org.name}'`,
      )
      const organizationId = Number(orgRow.id)
      await t.apiOk(
        t.admin.put(`/api/organizations/${organizationId}`, {
          data: {
            name: org.name,
            municipalityId: Number(orgRow.municipality_id),
            legacyCode: '1024',
          },
        }),
        'dar código do legado ao órgão',
      )
      const [module] = t.sql(
        `select id from modules where sector_id = ${seeded.id} and name = 'Protocolo'`,
      )
      await t.apiOk(
        t.admin.put(`/api/sectors/${seeded.id}/modules/${module.id}/legacy-system`, {
          data: { legacySystem: 'SGL' },
        }),
        'dar sistema do legado ao módulo',
      )
      await t.apiOk(
        t.admin.put(`/api/sectors/${seeded.id}`, {
          data: { name: seeded.name, legacySector: 'Protocolo' },
        }),
        'dar setor do legado ao setor',
      )
      await t.apiOk(
        t.admin.put(`/api/users/${agent.id}`, {
          data: {
            name: agent.name,
            nickname: '',
            email: agent.email,
            role: 'agent',
            sectorId: seeded.id,
            active: true,
            legacyUser: agent.name,
          },
        }),
        'dar usuário do legado ao atendente',
      )

      const contact = t.customer('Marina Cliente')
      const otherContact = t.customer('Otávio Cliente')
      await t.apiOk(
        t.admin.post('/api/contacts', {
          data: {
            name: contact.name,
            phone: contact.phone,
            organizationId,
            sectorIds: [seeded.id],
          },
        }),
        `cadastrar ${contact.name}`,
      )

      const agentApi = await t.apiAs(agent)
      const receive = (body) => t.phone(seeded.id).receive(contact, body)
      const queued = () => {
        const [ticket] = t.sql(
          `select t.id, t.protocol from tickets t
             join contacts c on c.id = t.contact_id
            where t.sector_id = ${seeded.id} and c.phone = '${contact.phone}'
              and t.status = 'queued' order by t.id desc limit 1`,
        )
        return ticket
      }
      const closeTicket = async (ticketId, subject, resolution) => {
        await t.apiOk(agentApi.post(`/api/tickets/${ticketId}/assign`), `assumir ${subject}`)
        await t.apiOk(
          agentApi.post(`/api/tickets/${ticketId}/close`, {
            data: { subject, resolution, moduleIds: [Number(module.id)], organizationId },
          }),
          `encerrar ${subject}`,
        )
      }

      // Os dois encerrados entram na fila do legado: é o lançamento que a mesclagem preserva.
      await t.apiOk(
        t.admin.put('/api/legacy-launch-settings', {
          data: { automaticEnabled: true, resume: true },
        }),
        'ligar o lançamento automático',
      )
      await receive('Preciso da segunda via do contracheque de março')
      const first = await queued()
      await closeTicket(first.id, 'Segunda via do contracheque de março', originalResolution)
      await receive('Preciso também do comprovante de rendimentos')
      const second = await queued()
      await closeTicket(second.id, 'Comprovante de rendimentos', 'Comprovante enviado pelo portal.')
      await t.apiOk(
        t.admin.put('/api/legacy-launch-settings', { data: { automaticEnabled: false } }),
        'desligar o lançamento automático',
      )

      await receive(queueMergeMessage)
      const newest = await queued()

      const [target] = t.sql(
        `select id, protocol, closed_at::text as closed_at from tickets where id = ${first.id}`,
      )
      const [last] = t.sql(
        `select id, protocol, closed_at::text as closed_at from tickets where id = ${second.id}`,
      )
      const [fresh] = t.sql(`select id, protocol from tickets where id = ${newest.id}`)
      return {
        sector: seeded,
        customer: contact,
        other: otherContact,
        a: target,
        b: last,
        n1: fresh,
      }
    },
  )
  const agent = sector.agents[0]
  // O número do legado é único por execução: a mesma base pode receber a jornada mais de uma vez
  // (drive.sh em repetição) e o número tem chave única. O id do chamado cresce a cada execução.
  const legacyNumber = String(100000 + a.id)
  const legacyNumberB = String(100000 + b.id)

  const page = await t.openChamados(await t.signIn(agent))

  // A fila do legado é FIFO pelo id: o mais antigo (A) sai primeiro. Os dois ficam reservados, e o
  // mais antigo continua em envio até a janela de depois de assumir; o último é o destino do ×.
  const claims = await t.step(
    'O robô reserva os dois encerrados: o último, que a Fila mostra, fica em envio ao 4R',
    async () => {
      const claimA = await claimLaunch(a.protocol, [a.protocol, b.protocol, n1.protocol])
      expect(claimA, 'o lançamento de A precisa estar na fila do legado').toBeTruthy()
      const claimB = await claimLaunch(b.protocol, [a.protocol, b.protocol, n1.protocol])
      expect(claimB, 'o lançamento de B precisa estar na fila do legado').toBeTruthy()
      return { claimA, claimB }
    },
  )

  await t.step('A Fila mostra o retorno e o × bloqueia o último encerrado em envio', async () => {
    await expect(page).toHaveURL(/\/chamados$/)
    const row = queueRowOf(page, customer)
    await expect(row).toContainText(queueMergeMessage)
    await row.getByRole('button', { name: `Cancelar chamado de ${customer.name}` }).click()

    const dialog = page.getByRole('dialog', { name: 'Mesclar com o último encerrado' })
    await expect(dialog).toContainText(`${customer.name} voltou a falar depois do encerramento.`)
    await expect(dialog).toContainText('Último encerrado')
    await expect(dialog).toContainText(b.protocol)
    await expect(dialog).toContainText('Comprovante de rendimentos')
    await expect(dialog).toContainText(agent.name)
    // O destino tem o envio ao 4R reservado: a janela mostra a situação e não deixa mesclar.
    await expect(dialog).toContainText('Enviando')
    await expect(dialog).toContainText(
      'Este atendimento está sendo enviado ao 4R agora. Aguarde o envio ao 4R para mesclar.',
    )
    await expect(dialog).toContainText(`A conversa deste chamado passa para o ${b.protocol}`)
    await expect(dialog).toContainText('A mesclagem não pode ser desfeita.')
    await expect(
      dialog.getByRole('button', { name: 'Mesclar com este atendimento' }),
    ).toBeDisabled()
    await t.shot(page, 'fila-x-enviando-bloqueado')

    await dialog.getByRole('button', { name: 'Fechar', exact: true }).click()
    await expect(dialog).toBeHidden()
  })

  let launchedBBefore
  await t.step('Depois do envio, o × mostra o lançamento e mescla sem assumir', async () => {
    const result = await t.admin.post(`${backendURL}/internal/legacy/results`, {
      headers: robotHeaders,
      data: { claimId: claims.claimB.claimId, outcome: 'launched', legacyNumber: legacyNumberB },
    })
    expect(result.status()).toBe(204)
    const [before] = t.sql(
      `select status, legacy_number, launched_at::text as launched_at
         from legacy_launches where ticket_id = ${b.id}`,
    )
    expect(before).toMatchObject({ status: 'launched', legacy_number: legacyNumberB })
    launchedBBefore = before

    const row = queueRowOf(page, customer)
    await row.getByRole('button', { name: `Cancelar chamado de ${customer.name}` }).click()

    const dialog = page.getByRole('dialog', { name: 'Mesclar com o último encerrado' })
    await expect(dialog).toContainText('Último encerrado')
    await expect(dialog).toContainText('Lançado')
    await expect(dialog).toContainText(`nº ${legacyNumberB}`)
    await expect(dialog.getByRole('button', { name: 'Mesclar com este atendimento' })).toBeEnabled()
    await t.shot(page, 'fila-x-lancado')

    await dialog.getByRole('button', { name: 'Mesclar com este atendimento' }).click()
    await expect(page.getByText('Chamado mesclado', { exact: true })).toBeVisible()
    await expect(page).toHaveURL(new RegExp(`/atendimentos/${b.id}$`))
  })

  await t.step('Mesclar sem assumir leva as mensagens para o encerrado, com o aviso', async () => {
    const details = page.getByRole('region', { name: 'Atendimento', exact: true })
    await expect(details).toContainText('Encerrado')
    await expect(details).toContainText('Comprovante de rendimentos')

    const conversation = conversationOf(page)
    await expectInTimeOrder(
      conversation,
      'Preciso também do comprovante de rendimentos',
      queueMergeMessage,
    )

    const notice = conversation
      .getByRole('listitem', { name: 'Registro do chamado' })
      .filter({ hasText: `mesclou o chamado ${n1.protocol} neste atendimento` })
    await expect(notice).toContainText(agent.name)
    await t.shot(page, 'destino-com-a-conversa-incorporada')
  })

  await t.step('O chamado novo aparece em Atendimentos como Mesclado, com o link', async () => {
    const row = await atendimentosRowOf(page, n1.protocol)
    await expect(row).toContainText('Mesclado')
    await expect(row).not.toContainText('Encerrado')
    const link = row.getByRole('link', { name: `Ver chamado ${b.protocol}` })
    await expect(link).toBeVisible()
    await t.shot(page, 'novo-mesclado-com-link')
    // O link abre a ficha do destino, que continua encerrado e com a conversa incorporada.
    await link.click()
    await expect(page).toHaveURL(new RegExp(`/atendimentos/${b.id}$`))
    await expect(page.getByRole('region', { name: 'Atendimento', exact: true })).toContainText(
      'Encerrado',
    )
  })

  await t.step('Sem encerrado elegível, a janela do × só oferece cancelar', async () => {
    await t.phone(sector.id).receive(other, 'Bom dia, preciso de ajuda')
    await page.getByRole('link', { name: 'Chamados', exact: true }).click()
    await panelOf(page).getByRole('tab', { name: /^Fila/ }).click()
    await queueRowOf(page, other)
      .getByRole('button', { name: `Cancelar chamado de ${other.name}` })
      .click()

    const dialog = page.getByRole('dialog', { name: 'Mesclar com o último encerrado' })
    await expect(dialog).toContainText('Nenhum atendimento encerrado para mesclar')
    await expect(dialog).toContainText('Você ainda pode cancelar o chamado.')
    await expect(dialog.getByRole('button', { name: 'Mesclar com este atendimento' })).toHaveCount(
      0,
    )
    await expect(
      dialog.getByRole('button', { name: 'Cancelar chamado', exact: true }),
    ).toBeVisible()
    await t.shot(page, 'sem-destino-so-cancelar')
    await dialog.getByRole('button', { name: 'Fechar', exact: true }).click()
    await expect(dialog).toBeHidden()
  })

  let n2
  await t.step('O cliente volta a falar e o atendente assume o chamado novo', async () => {
    await t.phone(sector.id).receive(customer, secondMessage)
    await panelOf(page).getByRole('tab', { name: /^Fila/ }).click()
    await panelOf(page)
      .getByRole('button', { name: `Assumir chamado de ${customer.name}` })
      .click()
    await expect(page).toHaveURL(/\/chamados\/\d+$/)
    await openActionsMenu(page)
    await expect(page.getByRole('menuitem', { name: 'Mesclar em encerrado' })).toBeVisible()
    await t.shot(page, 'assumido-com-a-acao')
    await page.keyboard.press('Escape')

    const ticketId = Number(page.url().split('/').pop())
    const [ticket] = t.sql(`select id, protocol from tickets where id = ${ticketId}`)
    n2 = ticket
  })

  await t.step(
    'A janela marca o último encerrado e bloqueia o outro destino em envio ao 4R',
    async () => {
      await openMergeFromMenu(page)
      const dialog = page.getByRole('dialog', { name: 'Mesclar com atendimento encerrado' })
      await expect(dialog.getByRole('radio')).toHaveCount(2)
      await expect(dialog).toContainText('Atendimentos avulsos não entram.')

      const last = dialog.locator('label').filter({ hasText: b.protocol })
      await expect(last).toContainText('Último encerrado')
      await expect(last).toContainText('Lançado')
      await expect(last.getByRole('radio')).toBeChecked()

      // O responsável escolhe outro destino, e nele o robô está enviando desde a Fila.
      const sending = dialog.locator('label').filter({ hasText: a.protocol })
      await sending.getByRole('radio').check()
      await expect(sending.getByRole('radio')).toBeChecked()
      await expect(sending).toContainText('Enviando')
      await expect(dialog).toContainText(
        'Este atendimento está sendo enviado ao sistema legado agora. Tente mesclar de novo em alguns minutos.',
      )
      await expect(dialog.getByRole('button', { name: 'Continuar' })).toBeDisabled()
      await t.shot(page, 'destino-enviando-bloqueado')
      await dialog.getByRole('button', { name: 'Cancelar' }).click()
      await expect(dialog).toBeHidden()
    },
  )

  let launchedBefore
  await t.step(
    'Depois do envio, a janela mostra o lançamento, pergunta se edita e mescla com a resolução nova',
    async () => {
      const result = await t.admin.post(`${backendURL}/internal/legacy/results`, {
        headers: robotHeaders,
        data: { claimId: claims.claimA.claimId, outcome: 'launched', legacyNumber },
      })
      expect(result.status()).toBe(204)
      const [before] = t.sql(
        `select status, legacy_number, launched_at::text as launched_at
           from legacy_launches where ticket_id = ${a.id}`,
      )
      expect(before).toMatchObject({ status: 'launched', legacy_number: legacyNumber })
      launchedBefore = before

      // Um evento de chamado atualiza a lista de destinos; a mensagem entra no chamado novo.
      await t.phone(sector.id).receive(customer, refreshMessage)
      await openMergeFromMenu(page)

      const dialog = page.getByRole('dialog', { name: 'Mesclar com atendimento encerrado' })
      await expect(dialog.getByRole('radio')).toHaveCount(2)
      const launched = dialog.locator('label').filter({ hasText: a.protocol })
      await expect(launched).toContainText('Lançado')
      await expect(launched).toContainText(`nº ${legacyNumber}`)
      await launched.getByRole('radio').check()
      await expect(launched.getByRole('radio')).toBeChecked()
      await dialog.getByRole('button', { name: 'Continuar' }).click()

      const question = page.getByRole('dialog', { name: 'Editar a resolução?' })
      await expect(question).toContainText(
        `O atendimento ${a.protocol} continua encerrado, com a resolução atual.`,
      )
      await expect(question).toContainText(
        'Você pode editar mesmo sem ter sido o responsável pelo atendimento anterior.',
      )
      await expect(question).toContainText('Lançado')
      await t.shot(page, 'pergunta-editar-resolucao')
      await question.getByRole('button', { name: 'Editar resolução' }).click()

      const edit = page.getByRole('dialog', { name: 'Editar a resolução', exact: true })
      const field = edit.getByLabel('Resolução do atendimento')
      await expect(field).toHaveValue(originalResolution)
      await expect(edit).toContainText(`Já lançado no 4R (nº ${legacyNumber}`)
      await expect(edit).toContainText('A edição não é reenviada ao 4R.')
      // A captura é antes de digitar: mostra o campo com a resolução atual do destino e o aviso
      // do lançamento, que é o estado que a tela precisa provar (#685).
      await t.shot(page, 'edicao-com-a-resolucao-atual')
      await field.fill(editedResolution)
      await edit.getByRole('button', { name: 'Mesclar e editar a resolução' }).click()

      await expect(page.getByText('Chamado mesclado', { exact: true })).toBeVisible()
      await expect(page).toHaveURL(new RegExp(`/atendimentos/${a.id}$`))
    },
  )

  await t.step('O destino abre com a resolução editada, a conversa e o histórico', async () => {
    const details = page.getByRole('region', { name: 'Atendimento', exact: true })
    await expect(details).toContainText('Encerrado')
    await expect(details).toContainText(editedResolution)

    const conversation = conversationOf(page)
    await expectInTimeOrder(
      conversation,
      'Preciso da segunda via do contracheque de março',
      refreshMessage,
    )
    await expect(conversation.getByText(secondMessage)).toBeVisible()

    const notice = conversation
      .getByRole('listitem', { name: 'Registro do chamado' })
      .filter({ hasText: `mesclou o chamado ${n2.protocol} neste atendimento` })
    await expect(notice).toContainText(agent.name)

    const history = details.getByRole('list', { name: 'Histórico de alterações' })
    await expect(history).toContainText(`Motivo: Mesclagem do chamado «${n2.protocol}»`)
    await expect(history).toContainText(`${originalResolution} → ${editedResolution}`)
    // A ficha rola dentro do painel de Detalhes: o histórico precisa estar à vista na captura.
    await history.scrollIntoViewIfNeeded()
    await t.shot(page, 'destino-com-resolucao-editada-e-historico')
  })

  await t.step(
    'Estado final no banco: os dois destinos preservados e nada foi ao 4R nem ao cliente',
    async () => {
      const [target] = t.sql(
        `select status, closure_type, subject, resolution, closed_at::text as closed_at,
                ended_at::text as ended_at, merged_into_ticket_id,
                (select count(*) from messages m where m.ticket_id = tickets.id) as messages
           from tickets where id = ${b.id}`,
      )
      expect(target).toMatchObject({
        status: 'closed',
        closure_type: 'resolved',
        subject: 'Comprovante de rendimentos',
        resolution: 'Comprovante enviado pelo portal.',
        merged_into_ticket_id: null,
      })
      expect(Number(target.messages)).toBe(2)
      expect(new Date(target.closed_at).getTime()).toBe(new Date(b.closed_at).getTime())
      expect(new Date(target.ended_at).getTime()).toBeGreaterThan(
        new Date(target.closed_at).getTime(),
      )
      t.observe('Destino da Fila preservado, com o fim novo', target)

      const [edited] = t.sql(
        `select status, closure_type, subject, resolution, closed_at::text as closed_at,
                ended_at::text as ended_at, merged_into_ticket_id,
                (select count(*) from messages m where m.ticket_id = tickets.id) as messages
           from tickets where id = ${a.id}`,
      )
      expect(edited).toMatchObject({
        status: 'closed',
        closure_type: 'resolved',
        subject: 'Segunda via do contracheque de março',
        resolution: editedResolution,
        merged_into_ticket_id: null,
      })
      expect(Number(edited.messages)).toBe(3)
      expect(new Date(edited.closed_at).getTime()).toBe(new Date(a.closed_at).getTime())
      expect(new Date(edited.ended_at).getTime()).toBeGreaterThan(
        new Date(edited.closed_at).getTime(),
      )
      t.observe('Destino depois de assumir, com a resolução editada e o fim novo', edited)

      const merged = t.sql(
        `select id, protocol, status, closure_type, merged_into_ticket_id, subject, resolution,
                (select count(*) from messages m where m.ticket_id = tickets.id) as messages
           from tickets where id in (${n1.id}, ${n2.id}) order by id`,
      )
      expect(merged).toEqual([
        {
          id: n1.id,
          protocol: n1.protocol,
          status: 'closed',
          closure_type: 'merged',
          merged_into_ticket_id: b.id,
          subject: null,
          resolution: null,
          messages: 0,
        },
        {
          id: n2.id,
          protocol: n2.protocol,
          status: 'closed',
          closure_type: 'merged',
          merged_into_ticket_id: a.id,
          subject: null,
          resolution: null,
          messages: 0,
        },
      ])
      t.observe('Chamados novos mesclados', merged)

      // Os dois lançamentos ficam como o robô os deixou; a mesclagem não criou nem mexeu em nenhum.
      const launches = t.sql(
        `select ticket_id, status, legacy_number, launched_at::text as launched_at
           from legacy_launches where ticket_id in (${a.id}, ${b.id}, ${n1.id}, ${n2.id})
          order by ticket_id`,
      )
      expect(launches).toHaveLength(2)
      const launchA = launches.find((launch) => launch.ticket_id === a.id)
      const launchB = launches.find((launch) => launch.ticket_id === b.id)
      expect(launchA).toMatchObject({ status: 'launched', legacy_number: legacyNumber })
      expect(launchA.launched_at).toBe(launchedBefore.launched_at)
      expect(launchB).toMatchObject({ status: 'launched', legacy_number: legacyNumberB })
      expect(launchB.launched_at).toBe(launchedBBefore.launched_at)
      t.observe('Lançamentos preservados; nenhum criado para os chamados novos', launches)

      const outbound = t.sql(
        `select count(*) as n from messages
          where ticket_id in (${a.id}, ${b.id}, ${n1.id}, ${n2.id}) and direction = 'outbound'`,
      )
      expect(Number(outbound[0].n)).toBe(0)
      t.observe('Nenhuma mensagem enviada ao cliente', outbound[0])

      const audit = t.sql(
        `select ticket_id, action, changes, reason from audit_logs
          where ticket_id in (${a.id}, ${b.id}, ${n1.id}, ${n2.id}) order by id`,
      )
      expectAuditOrder(audit, [
        `${a.id} ticket_closed`,
        `${b.id} ticket_closed`,
        `${n1.id} ticket_merged`,
        `${b.id} ticket_received_closed_merge`,
        `${n2.id} ticket_assigned`,
        `${a.id} ticket_corrected`,
        `${n2.id} ticket_merged`,
        `${a.id} ticket_received_closed_merge`,
      ])
      const corrected = audit.find(
        (entry) => entry.ticket_id === a.id && entry.action === 'ticket_corrected',
      )
      expect(corrected.changes.resolution).toEqual({
        from: originalResolution,
        to: editedResolution,
      })
      expect(corrected.reason).toBe(`Mesclagem do chamado «${n2.protocol}»`)
      const receivedA = audit.find(
        (entry) => entry.ticket_id === a.id && entry.action === 'ticket_received_closed_merge',
      )
      expect(receivedA.changes.merged_protocol).toEqual({ from: null, to: n2.protocol })
      const receivedB = audit.find(
        (entry) => entry.ticket_id === b.id && entry.action === 'ticket_received_closed_merge',
      )
      expect(receivedB.changes.merged_protocol).toEqual({ from: null, to: n1.protocol })
      t.observe('Auditoria da mesclagem e da edição da resolução', audit)
    },
  )
})
