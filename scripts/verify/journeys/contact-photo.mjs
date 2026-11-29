// Foto do contato nas telas: ver features/contact-photo.md.
import { expect, journey, panelOf, uniqueId } from '../scripts/journey-lib.mjs'

// O controle do adaptador falso: define uma foto gerada para o contato, como a foto que ele usa
// no WhatsApp. Só imagem gerada, nunca uma foto real.
const setProfilePicture = (t, sectorId, customer) =>
  t.apiOk(
    t.admin.post(`/api/test/messaging/sectors/${sectorId}/profile-picture`, {
      data: { contactId: `${customer.phone}@s.whatsapp.net` },
    }),
    `foto gerada de ${customer.name}`,
  )

// Mensagem de um contato sem nome de perfil: o contato fica com o próprio telefone no nome, que
// é o caso do ícone genérico. O helper t.phone().receive sempre manda um nome, por isso a rota é
// chamada direto.
const receiveWithoutName = (t, sectorId, customer) =>
  t.apiOk(
    t.admin.post(`/api/test/messaging/sectors/${sectorId}/receive`, {
      data: {
        externalMessageId: `VERIFY-${uniqueId()}`,
        phone: customer.phone,
        body: 'Bom dia',
      },
    }),
    `mensagem sem nome de ${customer.phone}`,
  )

// A linha da Fila: o item da lista que tem o botão de assumir do contato.
const queueRow = (page, name) =>
  panelOf(page)
    .getByRole('listitem')
    .filter({ has: page.getByRole('button', { name: `Assumir chamado de ${name}` }) })

// A linha da tela Contatos, achada pelo nome do contato.
const contactRow = (page, name) => page.getByRole('row').filter({ hasText: name })

// O cabeçalho do chamado: o `header` que tem o nome do contato como título de nível 1, e não o
// primeiro `header` da página, que é o do aplicativo.
const ticketHeader = (page, name) =>
  page.locator('header').filter({ has: page.getByRole('heading', { name, level: 1 }) })

await journey('contact-photo', async (t) => {
  const sector = await t.step('Preparar setor, contatos e chamados com e sem foto', async () => {
    const seeded = await t.seedSector({ agents: 1 })
    const withPhoto = t.customer(`Com Foto ${uniqueId()}`)
    const withoutPhoto = t.customer(`Sem Foto ${uniqueId()}`)
    const onlyPhone = t.customer(`Só Telefone ${uniqueId()}`)
    // A foto precisa existir antes do chamado: é a criação do chamado que busca a foto.
    await setProfilePicture(t, seeded.id, withPhoto)
    await t.phone(seeded.id).receive(withPhoto, 'Bom dia, preciso de ajuda')
    await t.phone(seeded.id).receive(withoutPhoto, 'Bom dia, preciso de ajuda')
    await receiveWithoutName(t, seeded.id, onlyPhone)
    return { ...seeded, withPhoto, withoutPhoto, onlyPhone, nameOnlyPhone: onlyPhone.phone }
  })
  const { withPhoto, withoutPhoto, nameOnlyPhone } = sector

  // A foto é buscada fora da criação do chamado: espera a versão chegar nos dados da lista.
  const ticketsOf = async () =>
    (await t.apiOk(t.admin.get(`/api/sectors/${sector.id}/tickets`), 'listar chamados')).json()
  await t.step(
    'A foto do contato chega aos dados do chamado, e os outros ficam sem foto',
    async () => {
      await expect
        .poll(
          async () =>
            (await ticketsOf()).find((ticket) => ticket.contact.name === withPhoto.name)?.contact
              .photoVersion,
          { timeout: 15_000 },
        )
        .toBeTruthy()
      const tickets = await ticketsOf()
      const photoTicket = tickets.find((ticket) => ticket.contact.name === withPhoto.name)
      const plainTicket = tickets.find((ticket) => ticket.contact.name === withoutPhoto.name)
      const phoneTicket = tickets.find((ticket) => ticket.contact.name === nameOnlyPhone)
      t.observe('Versões de foto nos chamados', {
        comFoto: photoTicket?.contact.photoVersion ?? null,
        semFoto: plainTicket?.contact.photoVersion ?? null,
        soTelefone: phoneTicket?.contact.photoVersion ?? null,
      })
      expect(photoTicket).toBeTruthy()
      expect(plainTicket).toBeTruthy()
      expect(phoneTicket).toBeTruthy()
      expect(photoTicket.contact.photoVersion).toBeTruthy()
      expect(plainTicket.contact.photoVersion).toBeNull()
      expect(phoneTicket.contact.photoVersion).toBeNull()
    },
  )

  const page = await t.signIn(sector.agents[0])

  await t.step(
    'Conversas: a miniatura, as iniciais e o ícone genérico convivem na Fila',
    async () => {
      await page.getByRole('link', { name: 'Chamados', exact: true }).click()
      await expect(page).toHaveURL(/\/chamados$/)

      const photoRow = queueRow(page, withPhoto.name)
      await expect(photoRow).toBeVisible()
      await expect(photoRow.getByTestId('contact-avatar')).toHaveAttribute('data-kind', 'photo')
      await expect(photoRow.getByTestId('contact-avatar').locator('img')).toHaveAttribute(
        'alt',
        withPhoto.name,
      )

      const plainRow = queueRow(page, withoutPhoto.name)
      await expect(plainRow.getByTestId('contact-avatar')).toHaveAttribute('data-kind', 'initials')
      await expect(plainRow.getByTestId('contact-avatar')).toContainText('SF')
      await expect(plainRow.getByTestId('contact-avatar').locator('img')).toHaveCount(0)

      const phoneRow = queueRow(page, nameOnlyPhone)
      await expect(phoneRow.getByTestId('contact-avatar')).toHaveAttribute('data-kind', 'icon')
      await expect(phoneRow.getByTestId('contact-avatar').locator('svg')).toHaveCount(1)
      await t.shot(page, 'conversas-foto-iniciais-icone')
    },
  )

  await t.step('Cabeçalho do chamado: a foto ao lado do nome e a foto grande com Esc', async () => {
    await page.getByRole('button', { name: `Assumir chamado de ${withPhoto.name}` }).click()
    const header = ticketHeader(page, withPhoto.name)
    const photoButton = header.getByRole('button', { name: `Ver foto de ${withPhoto.name}` })
    await expect(photoButton).toBeVisible()
    await expect(photoButton.getByTestId('contact-avatar')).toHaveAttribute('data-kind', 'photo')
    await expect(photoButton.getByTestId('contact-avatar').locator('img')).toHaveAttribute(
      'alt',
      withPhoto.name,
    )
    await t.shot(page, 'cabecalho-com-foto')

    await photoButton.click()
    const viewer = page.getByRole('dialog', { name: `Foto de ${withPhoto.name}` })
    await expect(viewer).toBeVisible()
    await expect(viewer.locator('img')).toHaveAttribute('alt', `Foto de ${withPhoto.name}`)
    await expect(viewer.getByText(withPhoto.name, { exact: true })).toBeVisible()
    await t.shot(page, 'foto-grande-pelo-cabecalho')
    await page.keyboard.press('Escape')
    await expect(viewer).toBeHidden()
    await expect(photoButton).toBeFocused()
  })

  await t.step(
    'Cabeçalho dos outros chamados: iniciais e ícone, sem nada para ampliar',
    async () => {
      await page.getByRole('link', { name: 'Chamados', exact: true }).click()
      await page.getByRole('button', { name: `Assumir chamado de ${withoutPhoto.name}` }).click()
      const plainHeader = ticketHeader(page, withoutPhoto.name)
      await expect(plainHeader.getByTestId('contact-avatar')).toHaveAttribute(
        'data-kind',
        'initials',
      )
      await expect(plainHeader.getByTestId('contact-avatar')).toContainText('SF')
      await expect(
        plainHeader.getByRole('button', { name: `Ver foto de ${withoutPhoto.name}` }),
      ).toHaveCount(0)
      await t.shot(page, 'cabecalho-com-iniciais')

      await page.getByRole('link', { name: 'Chamados', exact: true }).click()
      await page.getByRole('button', { name: `Assumir chamado de ${nameOnlyPhone}` }).click()
      const phoneHeader = ticketHeader(page, nameOnlyPhone)
      await expect(phoneHeader.getByTestId('contact-avatar')).toHaveAttribute('data-kind', 'icon')
      await expect(phoneHeader.getByTestId('contact-avatar').locator('svg')).toHaveCount(1)
      await expect(
        phoneHeader.getByRole('button', { name: `Ver foto de ${nameOnlyPhone}` }),
      ).toHaveCount(0)
      await t.shot(page, 'cabecalho-com-icone')
    },
  )

  await t.step('Contatos: a miniatura, as iniciais e o ícone em cada linha', async () => {
    await page.getByRole('link', { name: 'Contatos', exact: true }).click()
    const search = page.getByRole('searchbox', { name: 'Buscar contatos' })

    await search.fill(withPhoto.name)
    const photoContact = contactRow(page, withPhoto.name)
    await expect(photoContact).toBeVisible()
    await expect(photoContact.getByTestId('contact-avatar')).toHaveAttribute('data-kind', 'photo')
    await expect(photoContact.locator('img')).toHaveAttribute('alt', withPhoto.name)
    await t.shot(page, 'contatos-com-foto')

    await search.fill(withoutPhoto.name)
    const plainContact = contactRow(page, withoutPhoto.name)
    await expect(plainContact).toBeVisible()
    await expect(plainContact.getByTestId('contact-avatar')).toHaveAttribute(
      'data-kind',
      'initials',
    )
    await expect(plainContact.getByTestId('contact-avatar')).toContainText('SF')
    await t.shot(page, 'contatos-com-iniciais')

    await search.fill(nameOnlyPhone)
    const phoneContact = contactRow(page, nameOnlyPhone)
    await expect(phoneContact).toBeVisible()
    await expect(phoneContact.getByTestId('contact-avatar')).toHaveAttribute('data-kind', 'icon')
    await t.shot(page, 'contatos-com-icone')
  })

  await t.step('Ficha do contato: a foto no topo e a foto grande, sem fechar a ficha', async () => {
    const search = page.getByRole('searchbox', { name: 'Buscar contatos' })
    await search.fill(withPhoto.name)
    await page.getByRole('button', { name: `Editar ${withPhoto.name}` }).click()
    const sheet = page.getByRole('dialog', { name: 'Editar contato' })
    await expect(sheet.getByTestId('contact-avatar')).toHaveAttribute('data-kind', 'photo')
    await expect(sheet.getByTestId('contact-avatar').locator('img')).toHaveAttribute(
      'alt',
      withPhoto.name,
    )
    await t.shot(page, 'ficha-com-foto')

    const photoButton = sheet.getByRole('button', { name: `Ver foto de ${withPhoto.name}` })
    await photoButton.click()
    const viewer = page.getByRole('dialog', { name: `Foto de ${withPhoto.name}` })
    await expect(viewer).toBeVisible()
    await expect(viewer.locator('img')).toHaveAttribute('alt', `Foto de ${withPhoto.name}`)
    await expect(viewer.getByText(withPhoto.name, { exact: true })).toBeVisible()
    await t.shot(page, 'foto-grande-pela-ficha')
    await page.keyboard.press('Escape')
    await expect(viewer).toBeHidden()
    await expect(sheet).toBeVisible()

    await sheet.getByRole('button', { name: 'Cancelar' }).click()
    await expect(sheet).toBeHidden()

    await search.fill(withoutPhoto.name)
    await page.getByRole('button', { name: `Editar ${withoutPhoto.name}` }).click()
    const plainSheet = page.getByRole('dialog', { name: 'Editar contato' })
    await expect(plainSheet.getByTestId('contact-avatar')).toHaveAttribute('data-kind', 'initials')
    await expect(plainSheet.getByTestId('contact-avatar')).toContainText('SF')
    await expect(
      plainSheet.getByRole('button', { name: `Ver foto de ${withoutPhoto.name}` }),
    ).toHaveCount(0)
    await plainSheet.getByRole('button', { name: 'Cancelar' }).click()
    await expect(plainSheet).toBeHidden()

    await search.fill(nameOnlyPhone)
    await page.getByRole('button', { name: `Editar ${nameOnlyPhone}` }).click()
    const phoneSheet = page.getByRole('dialog', { name: 'Editar contato' })
    await expect(phoneSheet.getByTestId('contact-avatar')).toHaveAttribute('data-kind', 'icon')
    await expect(phoneSheet.getByTestId('contact-avatar').locator('svg')).toHaveCount(1)
    await phoneSheet.getByRole('button', { name: 'Cancelar' }).click()
    await expect(phoneSheet).toBeHidden()
  })

  await t.step('Estado final no banco', async () => {
    // A busca da foto é assíncrona: a tentativa fica registrada em photo_checked_at assim que cada
    // uma começa, por isso a consulta espera as três. Os nomes vão como parâmetros da consulta.
    const readContacts = () =>
      t.sql(
        `select name,
                photo_external_id is not null as has_photo,
                photo_checked_at is not null as checked,
                photo_checked_at > now() - interval '1 hour' as checked_recently
           from contacts
          where name in (:'withPhoto', :'withoutPhoto', :'onlyPhone')
          order by name`,
        {
          withPhoto: withPhoto.name,
          withoutPhoto: withoutPhoto.name,
          onlyPhone: nameOnlyPhone,
        },
      )
    await expect.poll(() => readContacts().filter((row) => row.checked).length).toBe(3)
    const contacts = readContacts()
    t.observe('Contatos preparados (banco)', contacts)
    expect(contacts).toHaveLength(3)
    const byName = Object.fromEntries(contacts.map((row) => [row.name, row]))
    expect(byName[withPhoto.name].has_photo).toBe(true)
    expect(byName[withoutPhoto.name].has_photo).toBe(false)
    expect(byName[nameOnlyPhone].has_photo).toBe(false)
    // A tentativa de buscar a foto ficou registrada nesta execução nos três contatos, inclusive nos
    // dois sem foto: o valor de photo_checked_at é o desta busca, não um resto de antes.
    for (const row of contacts) {
      expect(row.checked).toBe(true)
      expect(row.checked_recently).toBe(true)
    }

    const tickets = t.sql(
      `select status, count(*)::int as n from tickets where sector_id = ${sector.id} group by status order by status`,
    )
    t.observe('Chamados do setor (banco)', tickets)
    expect(tickets.find((row) => row.status === 'in_progress')?.n).toBe(3)
  })
})
