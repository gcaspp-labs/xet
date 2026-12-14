// Foco por mouse no editor de mensagem e no envio de contato: ver features/foco-por-mouse.md.
import { conversationOf, expect, journey, panelOf } from '../scripts/journey-lib.mjs'

// Depois de um clique, o navegador não mostra o anel de foco em elementos focados por script.
// Só para a captura, força :focus-visible no elemento ativo e desfaz em seguida.
async function shotFocused(page, t, label) {
  const client = await page.context().newCDPSession(page)
  try {
    await client.send('DOM.enable')
    await client.send('CSS.enable')
    await client.send('DOM.getDocument', { depth: 0 })
    const { result } = await client.send('Runtime.evaluate', {
      expression: 'document.activeElement',
    })
    if (!result.objectId) {
      throw new Error('Nenhum elemento focado para a captura')
    }
    const { nodeId } = await client.send('DOM.requestNode', { objectId: result.objectId })
    await client.send('CSS.forcePseudoState', {
      nodeId,
      forcedPseudoClasses: ['focus-visible'],
    })
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve())))
    await t.shot(page, label)
    await client.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] })
  } finally {
    await client.detach()
  }
}

await journey('foco-por-mouse', async (t) => {
  const sector = await t.step('Preparar setor conectado com um atendente', () =>
    t.seedSector({ agents: 1 }),
  )
  const [agent] = sector.agents
  const phone = t.phone(sector.id)
  const cliente = t.customer('Paula Cliente')
  const marca = String(Date.now()).slice(-6)
  const contato = { name: `Carla Mouse ${marca}`, phone: `55119${marca}000` }

  await t.step('Cadastrar órgão e contato com telefone no setor', async () => {
    const org = await t.seedOrganization('Itu')
    const [rowOrg] = await t.sql(`select id from organizations where name = '${org.name}'`)
    const response = await t.admin.post('/api/contacts', {
      data: {
        name: contato.name,
        phone: contato.phone,
        organizationId: Number(rowOrg.id),
        sectorIds: [sector.id],
      },
    })
    if (!response.ok()) {
      throw new Error(`contato: ${response.status()} ${await response.text()}`)
    }
  })

  await t.step('Mensagem do cliente chega à fila', () =>
    phone.receive(cliente, 'Bom dia, preciso de ajuda'),
  )

  const page = await t.openChamados(await t.signIn(agent))
  const conversation = conversationOf(page)
  const composer = page.getByRole('textbox', { name: 'Mensagem', exact: true })
  const sent = conversation.getByRole('listitem', { name: 'Mensagem enviada' })

  await t.step('Atendente assume o chamado', async () => {
    await panelOf(page)
      .getByRole('button', { name: `Assumir chamado de ${cliente.name}` })
      .click()
    await expect(page).toHaveURL(/\/chamados\/\d+$/)
  })

  await t.step('Atendente responde', async () => {
    await composer.fill('Segue a orientação')
    await composer.press('Enter')
    await expect(sent.filter({ hasText: 'Segue a orientação' })).toContainText('Enviada')
  })

  await t.step('Abrir a edição pelo mouse deixa o campo focado, com o cursor no fim', async () => {
    await sent.first().hover()
    await sent.first().getByRole('button', { name: 'Ações da mensagem' }).click()
    await page.getByRole('menuitem', { name: 'Editar', exact: true }).click()
    const field = page.getByRole('textbox', { name: 'Editar mensagem' })
    await expect(field).toBeFocused()
    await expect(field).toHaveValue('Segue a orientação')
    const cursor = await field.evaluate((element) => {
      const input = element
      return {
        start: input.selectionStart,
        end: input.selectionEnd,
        length: input.value.length,
      }
    })
    expect(cursor.start).toBe(cursor.length)
    expect(cursor.end).toBe(cursor.length)
    await shotFocused(page, t, 'edicao-por-mouse-cursor-no-fim')
  })

  await t.step('Cancelar a edição pelo mouse devolve o foco ao compositor', async () => {
    await page
      .getByRole('group', { name: 'Editando mensagem' })
      .getByRole('button', { name: 'Cancelar' })
      .click()
    await expect(page.getByRole('textbox', { name: 'Editar mensagem' })).toHaveCount(0)
    await expect(composer).toBeFocused()
    await shotFocused(page, t, 'edicao-cancelada-foco-no-compositor')
  })

  const dialog = page.getByRole('dialog', { name: 'Enviar contato' })
  const search = dialog.getByRole('searchbox', { name: 'Buscar contato' })
  const row = dialog.getByRole('list', { name: 'Contatos' }).getByRole('button', {
    name: new RegExp(contato.name),
  })

  await t.step('Abrir o envio de contato pelo mouse deixa a busca focada', async () => {
    await page.getByRole('button', { name: 'Anexar arquivo' }).click()
    await page.getByRole('menuitem', { name: 'Contato', exact: true }).click()
    await expect(dialog).toBeVisible()
    await expect(search).toBeFocused()
    await search.fill(contato.name)
    await expect(row).toBeVisible()
    await shotFocused(page, t, 'envio-de-contato-busca-focada')
  })

  await t.step('Escolher o contato pelo mouse deixa a prévia focada', async () => {
    await row.click()
    const preview = dialog.locator('[data-slot="contact-preview"]')
    await expect(preview).toBeFocused()
    await shotFocused(page, t, 'previa-por-mouse-com-foco')
  })

  await t.step('Voltar pelo mouse preserva a busca e foca a linha escolhida', async () => {
    await dialog.getByRole('button', { name: 'Voltar' }).click()
    await expect(row).toBeFocused()
    await expect(search).toHaveValue(contato.name)
    await shotFocused(page, t, 'volta-por-mouse-foco-na-linha')
  })

  await t.step('Cancelar o envio pelo mouse devolve o foco ao compositor', async () => {
    await dialog.getByRole('button', { name: 'Cancelar' }).click()
    await expect(dialog).toHaveCount(0)
    await expect(composer).toBeFocused()
    await shotFocused(page, t, 'envio-cancelado-foco-no-compositor')
  })

  await t.step('Estado final no banco', async () => {
    const ticketId = Number(page.url().split('/').pop())
    const messages = await t.sql(
      `select body, edited_at, origin from messages where ticket_id = ${ticketId} order by id`,
    )
    expect(messages).toHaveLength(2)
    expect(messages[1].body).toContain('Segue a orientação')
    expect(messages[1].edited_at).toBeNull()
    t.observe('Mensagens do chamado', messages)
  })
})
