// Lista de contatos responsiva e Novo chamado pela linha: ver features/contatos.md.
import { expect, journey, uniqueId } from '../scripts/journey-lib.mjs'

const cnpjCheckDigit = (digits) => {
  let weight = digits.length - 7
  let sum = 0
  for (const digit of digits) {
    sum += Number(digit) * weight
    weight -= 1
    if (weight < 2) weight = 9
  }
  const rest = sum % 11
  return rest < 2 ? '0' : String(11 - rest)
}

const newCnpj = () => {
  const base = `${String(uniqueId()).slice(-8).padStart(8, '0')}0001`
  const first = cnpjCheckDigit(base)
  return `${base}${first}${cnpjCheckDigit(`${base}${first}`)}`
}

const formatCnpj = (cnpj) =>
  `${cnpj.slice(0, 2)}.${cnpj.slice(2, 5)}.${cnpj.slice(5, 8)}/${cnpj.slice(8, 12)}-${cnpj.slice(12)}`

const cardsOf = (page) => page.locator('ul[aria-label="Contatos"] > li')

const horizontalOverflow = (page, selector) =>
  page.evaluate((target) => {
    const element = target ? document.querySelector(target) : document.documentElement
    if (!element) return Number.NaN
    return element.scrollWidth - element.clientWidth
  }, selector)

await journey('contatos', async (t) => {
  const seeded = await t.step('Preparar setor, órgãos e contatos', async () => {
    const sector = await t.seedSector({ agents: 1 })
    const id = uniqueId()
    const municipalities = await (
      await t.apiOk(t.admin.get('/api/municipalities'), 'listar municípios')
    ).json()
    const municipalityId = (name) => municipalities.find((item) => item.name === name).id
    const cnpj = newCnpj()
    const withCnpj = await (
      await t.apiOk(
        t.admin.post('/api/organizations', {
          data: {
            name: `Instituto de Previdência dos Servidores Públicos Municipais de ${id}`,
            cnpj,
            municipalityId: municipalityId('Itupeva'),
          },
        }),
        'criar órgão com CNPJ',
      )
    ).json()
    const withoutCnpj = await (
      await t.apiOk(
        t.admin.post('/api/organizations', {
          data: {
            name: `Câmara ${id}`,
            municipalityId: municipalityId('Salto'),
          },
        }),
        'criar órgão sem CNPJ',
      )
    ).json()
    const longContact = t.customer(`Maria Aparecida Oliveira de Souza ${id}`)
    const plainContact = t.customer(`João Pereira da Silva ${id}`)
    const createContact = (contact, organizationId) =>
      t.seedContact({
        name: contact.name,
        phone: contact.phone,
        organizationId,
        sectorIds: [sector.id],
      })
    await createContact(longContact, withCnpj.id)
    await createContact(plainContact, withoutCnpj.id)
    return { ...sector, testId: id, cnpj, withCnpj, withoutCnpj, longContact, plainContact }
  })

  const page = await t.signIn(seeded.agents[0], { viewport: { width: 1440, height: 900 } })
  const search = page.getByRole('searchbox', { name: 'Buscar contatos' })

  await t.step(
    'No computador, a lista mostra o contato, o órgão e as três ações sem rolagem horizontal',
    async () => {
      await page.getByRole('link', { name: 'Contatos', exact: true }).click()
      await expect(page).toHaveURL(/\/contatos$/)
      await search.fill(String(seeded.testId))
      const row = page.getByRole('row').filter({ hasText: seeded.longContact.name })
      await expect(row).toBeVisible()
      await expect(row).toContainText(seeded.withCnpj.name)
      await expect(row).toContainText(`Itupeva · ${formatCnpj(seeded.cnpj)}`)
      await expect(
        row.getByRole('button', { name: `Novo chamado para ${seeded.longContact.name}` }),
      ).toBeVisible()
      await expect(
        row.getByRole('button', { name: `Histórico de ${seeded.longContact.name}` }),
      ).toBeVisible()
      await expect(
        row.getByRole('button', { name: `Editar ${seeded.longContact.name}` }),
      ).toBeVisible()
      expect(await horizontalOverflow(page, '[data-slot="table-container"]')).toBeLessThanOrEqual(0)
      await t.shot(page, 'lista-computador')
    },
  )

  await t.step('Abaixo de 1080px a lista vira cartões, com as mesmas ações', async () => {
    await page.setViewportSize({ width: 1080, height: 900 })
    await expect(page.getByRole('table')).toBeVisible()
    await page.setViewportSize({ width: 1079, height: 900 })
    await expect(page.getByRole('table')).toHaveCount(0)
    const card = cardsOf(page).filter({ hasText: seeded.longContact.name })
    await expect(card).toBeVisible()
    await expect(
      card.getByRole('button', { name: `Novo chamado para ${seeded.longContact.name}` }),
    ).toBeVisible()
    await expect(
      card.getByRole('button', { name: `Editar ${seeded.longContact.name}` }),
    ).toBeVisible()
    await t.shot(page, 'cartoes-1079')

    await page.setViewportSize({ width: 390, height: 844 })
    await expect(card).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Novo chamado para ' + seeded.longContact.name }),
    ).toBeVisible()
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0)
    await t.shot(page, 'cartoes-celular')
  })

  await t.step('Nos cartões, a ordem vai para o endereço e inverte', async () => {
    await page.setViewportSize({ width: 1000, height: 900 })
    await page.getByRole('button', { name: /^Filtros/ }).click()
    const filters = page.getByRole('dialog', { name: 'Filtros' })
    await expect(filters).toBeVisible()
    await t.shot(page, 'cartoes-painel-filtros')
    await filters.getByRole('combobox', { name: 'Ordenar por' }).click()
    await page.getByRole('option', { name: 'Órgão' }).click()
    await filters.getByRole('button', { name: 'Ordem crescente' }).click()
    await filters.getByRole('button', { name: 'Aplicar' }).click()
    await expect(filters).toHaveCount(0)
    await expect(page).toHaveURL(/ordem=orgao/)
    await expect(page).toHaveURL(/direcao=desc/)
    await t.shot(page, 'cartoes-ordenacao')
  })

  const started = await t.step(
    'Atendente abre o Novo chamado pela linha e envia pelo setor próprio',
    async () => {
      await page.setViewportSize({ width: 1440, height: 900 })
      await expect(page.getByRole('table')).toBeVisible()
      await search.fill(String(seeded.testId))
      await page
        .getByRole('button', { name: `Novo chamado para ${seeded.longContact.name}` })
        .click()
      const sheet = page.getByRole('dialog', { name: 'Novo chamado' })
      await expect(sheet).toBeVisible()
      await expect(sheet.getByRole('combobox', { name: 'Setor' })).toHaveCount(0)
      await expect(sheet).toContainText(seeded.longContact.name)
      const body = `Bom dia, seu chamado foi aberto na verificação ${seeded.testId}.`
      await sheet.getByRole('textbox', { name: 'Mensagem' }).fill(body)
      await t.shot(page, 'novo-chamado-atendente')
      await sheet.getByRole('button', { name: 'Enviar' }).click()
      await expect(page).toHaveURL(/\/chamados\/\d+$/)
      await expect(page.getByText('Chamado iniciado')).toBeVisible()
      await expect(page.getByRole('heading', { name: seeded.longContact.name })).toBeVisible()
      await expect(
        page
          .getByRole('region', { name: 'Conversa', exact: true })
          .getByRole('listitem', { name: 'Mensagem enviada' })
          .filter({ hasText: body })
          .locator('[data-slot="message-status"]'),
      ).toHaveAttribute('aria-label', 'Enviada')
      await t.shot(page, 'chamado-apos-envio')
      return { body, url: page.url() }
    },
  )

  const adminBody = await t.step(
    'Administrador escolhe o setor e mantém o contato escolhido',
    async () => {
      const adminEmail = `admin.${uniqueId()}@verify.test`
      const adminPassword = 'Verify!123456'
      await t.apiOk(
        t.admin.post('/api/users', {
          data: {
            name: `Administrador ${seeded.testId}`,
            email: adminEmail,
            role: 'admin',
            password: adminPassword,
          },
        }),
        'criar administrador',
      )
      const adminPage = await t.signIn(
        { name: `Administrador ${seeded.testId}`, email: adminEmail, password: adminPassword },
        { viewport: { width: 390, height: 844 } },
      )
      const openMenu = adminPage.getByRole('button', { name: 'Abrir menu' })
      if (await openMenu.isVisible()) {
        await openMenu.click()
      }
      await adminPage.getByRole('link', { name: 'Contatos', exact: true }).click()
      await adminPage
        .getByRole('searchbox', { name: 'Buscar contatos' })
        .fill(String(seeded.testId))
      await adminPage
        .getByRole('button', { name: `Novo chamado para ${seeded.plainContact.name}` })
        .click()
      const sheet = adminPage.getByRole('dialog', { name: 'Novo chamado' })
      const sectorSelect = sheet.getByRole('combobox', { name: 'Setor' })
      await expect(sectorSelect).toContainText('Escolha um setor')
      await expect(sheet).toContainText(seeded.plainContact.name)
      await expect(sheet.getByRole('button', { name: 'Enviar' })).toBeDisabled()
      await sectorSelect.click()
      await adminPage.getByRole('option', { name: seeded.name, exact: true }).click()
      await expect(sheet).toContainText(seeded.plainContact.name)
      await expect(sheet.getByRole('button', { name: 'Enviar' })).toBeEnabled()
      const body = `Bom dia, falei com a câmara na verificação ${seeded.testId}.`
      await sheet.getByRole('textbox', { name: 'Mensagem' }).fill(body)
      await t.shot(adminPage, 'novo-chamado-administrador')
      await sheet.getByRole('button', { name: 'Enviar' }).click()
      await expect(adminPage).toHaveURL(/\/chamados\/\d+$/)
      await expect(adminPage.getByText('Chamado iniciado')).toBeVisible()
      await t.shot(adminPage, 'chamado-aberto-pelo-administrador')
      await t.closeSession(adminPage)
      return body
    },
  )

  await t.step('Estado final no banco', async () => {
    const tickets = t.sql(
      `select t.protocol, t.status, u.email as assignee, t.sector_id
         from tickets t join users u on u.id = t.assignee_id
        where t.sector_id = ${seeded.id}
        order by t.id`,
    )
    t.observe('Chamados do setor (banco)', tickets)
    expect(tickets).toHaveLength(2)
    expect(tickets.every((row) => row.status === 'in_progress')).toBe(true)

    const messages = t.sql(
      `select m.body
         from messages m join tickets t on t.id = m.ticket_id
        where t.sector_id = ${seeded.id}
          and (m.body like '%' || :'agentBody' || '%' or m.body like '%' || :'adminBody' || '%')
        order by m.id`,
      { agentBody: started.body, adminBody },
    )
    t.observe('Primeiras mensagens enviadas (banco)', messages)
    expect(messages).toHaveLength(2)
    expect(messages.some((row) => row.body.includes(started.body))).toBe(true)
    expect(messages.some((row) => row.body.includes(adminBody))).toBe(true)
  })
})
