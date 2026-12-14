// Filtro de setor em Chamados: ver features/filtro-setor-chamados.md.
import { execFileSync } from 'node:child_process'
import { expect, journey, mineOf, panelOf } from '../scripts/journey-lib.mjs'

const pickerOf = (page) => page.getByRole('combobox', { name: 'Setor', exact: true })
const myTicketsOf = (page) => page.getByRole('navigation', { name: 'Meus chamados' })
const historyLength = (page) => page.evaluate(() => history.length)

// O setor inativo não tem rota de desativação: entra pelo banco da execução, como
// preparação. O que a jornada prova é o filtro, não a desativação.
const writeDb = (query) =>
  execFileSync(
    'docker',
    [
      'exec',
      '-i',
      process.env.VERIFY_APP_CONTAINER,
      'psql',
      '-U',
      'xet',
      '-d',
      'xet',
      '-At',
      '-v',
      'ON_ERROR_STOP=1',
    ],
    { encoding: 'utf8', input: `${query}\n` },
  )

await journey('filtro-setor-chamados', async (t) => {
  const admin = {
    email: process.env.VERIFY_APP_ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  }

  const { sectorA, sectorB, inactive, inA, inB, inactiveContact } = await t.step(
    'Preparar dois setores ativos com fila, atendimento e pendente, e um setor inativo',
    async () => {
      const sectorA = await t.seedSector({ agents: 0 })
      const sectorB = await t.seedSector({ agents: 0 })
      const inactive = await t.seedSector({ agents: 0 })

      // Prepara os chamados pela API, como o administrador: assumir pelo uso do
      // administrador deixa o chamado em "Meus chamados" dele.
      const seedTickets = async (sector) => {
        const ticketOf = (contact) =>
          Number(
            t.sql(
              `select t.id from tickets t join contacts c on c.id = t.contact_id
                where t.sector_id = ${sector.id} and c.phone = '${contact.phone}'
                  and t.status <> 'closed' order by t.id desc limit 1`,
            )[0].id,
          )

        const queuedContact = t.customer(`Fila ${sector.name}`)
        await t.phone(sector.id).receive(queuedContact, 'Mensagem na fila')
        const queuedId = ticketOf(queuedContact)

        const inProgressContact = t.customer(`Atendimento ${sector.name}`)
        await t.phone(sector.id).receive(inProgressContact, 'Mensagem em atendimento')
        const inProgressId = ticketOf(inProgressContact)
        await t.apiOk(
          t.admin.post(`/api/tickets/${inProgressId}/assign`),
          'assumir chamado como administrador',
        )

        const pendingContact = t.customer(`Pendente ${sector.name}`)
        await t.phone(sector.id).receive(pendingContact, 'Mensagem pendente')
        const pendingId = ticketOf(pendingContact)
        await t.apiOk(
          t.admin.post(`/api/tickets/${pendingId}/assign`),
          'assumir chamado a marcar como pendente',
        )
        await t.apiOk(
          t.admin.post(`/api/tickets/${pendingId}/pending`, {
            data: { reason: 'Aguardando retorno do órgão' },
          }),
          'marcar chamado como pendente',
        )

        return {
          queued: { id: queuedId, contact: queuedContact },
          inProgress: { id: inProgressId, contact: inProgressContact },
          pending: { id: pendingId, contact: pendingContact },
        }
      }

      const inA = await seedTickets(sectorA)
      const inB = await seedTickets(sectorB)

      const inactiveContact = t.customer(`Fila ${inactive.name}`)
      await t.phone(inactive.id).receive(inactiveContact, 'Mensagem na fila do inativo')
      writeDb(`update sectors set active = false where id = ${inactive.id}`)

      return { sectorA, sectorB, inactive, inA, inB, inactiveContact }
    },
  )

  const page = await t.signIn(admin)
  await t.openChamados(page)

  await t.step(
    'Em Todos os setores, a tela junta os setores ativos e esconde o inativo',
    async () => {
      await expect(pickerOf(page)).toContainText('Todos os setores')
      await expect(page).toHaveURL(/\/chamados$/)
      await expect(mineOf(page)).toContainText('Meus chamados (2)')
      await expect(myTicketsOf(page)).toContainText(inA.inProgress.contact.name)
      await expect(myTicketsOf(page)).toContainText(inB.inProgress.contact.name)
      await expect(
        panelOf(page).getByRole('button', {
          name: `Assumir chamado de ${inA.queued.contact.name}`,
        }),
      ).toBeVisible()
      await expect(
        panelOf(page).getByRole('button', {
          name: `Assumir chamado de ${inB.queued.contact.name}`,
        }),
      ).toBeVisible()
      await expect(
        panelOf(page).getByRole('button', {
          name: `Assumir chamado de ${inactiveContact.name}`,
        }),
      ).toHaveCount(0)
      await expect(page.getByRole('tab', { name: 'Fila, 2 a assumir' })).toBeVisible()
      await expect(page.getByRole('tab', { name: 'Pendentes, 2 para retomar' })).toBeVisible()
      await t.shot(page, 'todos-os-setores')
    },
  )

  await t.step(
    'Escolher o setor A estreita a tela e escreve ?setor sem entrada nova no histórico',
    async () => {
      const before = await historyLength(page)
      await pickerOf(page).click()
      await page.getByRole('option', { name: sectorA.name, exact: true }).click()
      await expect(page).toHaveURL(new RegExp(`/chamados\\?setor=${sectorA.id}$`))
      await expect(pickerOf(page)).toContainText(sectorA.name)
      await expect(mineOf(page)).toContainText('Meus chamados (1)')
      await expect(myTicketsOf(page)).toContainText(inA.inProgress.contact.name)
      await expect(myTicketsOf(page)).not.toContainText(inB.inProgress.contact.name)
      await expect(
        panelOf(page).getByRole('button', {
          name: `Assumir chamado de ${inA.queued.contact.name}`,
        }),
      ).toBeVisible()
      await expect(
        panelOf(page).getByRole('button', {
          name: `Assumir chamado de ${inB.queued.contact.name}`,
        }),
      ).toHaveCount(0)
      await expect(page.getByRole('tab', { name: 'Fila, 1 a assumir' })).toBeVisible()
      await expect(page.getByRole('tab', { name: 'Pendentes, 1 para retomar' })).toBeVisible()
      expect(await historyLength(page)).toBe(before)
      await t.shot(page, 'setor-a')
    },
  )

  await t.step('Recarregar mantém o setor e o seletor', async () => {
    await page.reload()
    await expect(page).toHaveURL(new RegExp(`/chamados\\?setor=${sectorA.id}$`))
    await expect(pickerOf(page)).toContainText(sectorA.name)
    await expect(mineOf(page)).toContainText('Meus chamados (1)')
    await expect(
      panelOf(page).getByRole('button', { name: `Assumir chamado de ${inA.queued.contact.name}` }),
    ).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Fila, 1 a assumir' })).toBeVisible()
    await t.shot(page, 'recarregado-no-setor-a')
  })

  await t.step('Entrada direta pelo endereço com o setor abre o filtro já escolhido', async () => {
    await page.goto(`/chamados?setor=${sectorB.id}`)
    await expect(pickerOf(page)).toContainText(sectorB.name)
    await expect(page).toHaveURL(new RegExp(`/chamados\\?setor=${sectorB.id}$`))
    await expect(mineOf(page)).toContainText('Meus chamados (1)')
    await expect(myTicketsOf(page)).toContainText(inB.inProgress.contact.name)
    await expect(myTicketsOf(page)).not.toContainText(inA.inProgress.contact.name)
    await expect(page.getByRole('tab', { name: 'Fila, 1 a assumir' })).toBeVisible()
    await t.shot(page, 'deep-link-setor-b')
  })

  await t.step(
    'Voltar e avançar do navegador por navegações reais trocam o setor e o seletor',
    async () => {
      await page.goto(`/chamados?setor=${sectorA.id}`)
      await expect(pickerOf(page)).toContainText(sectorA.name)
      await page.goto(`/chamados?setor=${sectorB.id}`)
      await expect(pickerOf(page)).toContainText(sectorB.name)
      await page.goBack()
      await expect(page).toHaveURL(new RegExp(`/chamados\\?setor=${sectorA.id}$`))
      await expect(pickerOf(page)).toContainText(sectorA.name)
      await expect(myTicketsOf(page)).toContainText(inA.inProgress.contact.name)
      await expect(myTicketsOf(page)).not.toContainText(inB.inProgress.contact.name)
      await t.shot(page, 'voltar-setor-a')
      await page.goForward()
      await expect(page).toHaveURL(new RegExp(`/chamados\\?setor=${sectorB.id}$`))
      await expect(pickerOf(page)).toContainText(sectorB.name)
      await expect(myTicketsOf(page)).toContainText(inB.inProgress.contact.name)
      await expect(myTicketsOf(page)).not.toContainText(inA.inProgress.contact.name)
      await t.shot(page, 'avancar-setor-b')
    },
  )

  await t.step(
    'Abrir um chamado de outro setor troca o filtro para o setor dele sem entrada nova no histórico',
    async () => {
      await page.goto(`/chamados?setor=${sectorA.id}`)
      await expect(pickerOf(page)).toContainText(sectorA.name)
      const before = await historyLength(page)
      // Endereço de um chamado do setor B com o filtro do setor A, como um link antigo.
      await page.goto(`/chamados/${inB.inProgress.id}?setor=${sectorA.id}&aba=pendentes`)
      await expect(page.getByRole('heading', { name: inB.inProgress.contact.name })).toBeVisible()
      await expect(page).toHaveURL(
        new RegExp(`/chamados/${inB.inProgress.id}\\?setor=${sectorB.id}&aba=pendentes$`),
      )
      expect(await historyLength(page)).toBe(before + 1)
      await expect(pickerOf(page)).toContainText(sectorB.name)
      await t.shot(page, 'chamado-de-outro-setor')
    },
  )

  await t.step('Sair do chamado com Esc volta com o setor e sem a aba no endereço', async () => {
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(new RegExp(`/chamados\\?setor=${sectorB.id}$`))
    await expect(pickerOf(page)).toContainText(sectorB.name)
    await expect(mineOf(page)).toContainText('Meus chamados (1)')
    await expect(myTicketsOf(page)).toContainText(inB.inProgress.contact.name)
    await t.shot(page, 'saida-do-chamado')
  })

  await t.step(
    'Trocar o seletor com o chamado aberto não fecha nem muda o setor dele',
    async () => {
      await page.goto(`/chamados/${inB.inProgress.id}?setor=${sectorB.id}`)
      await expect(page.getByRole('heading', { name: inB.inProgress.contact.name })).toBeVisible()
      await expect(pickerOf(page)).toContainText(sectorB.name)
      await pickerOf(page).click()
      await page.getByRole('option', { name: sectorA.name, exact: true }).click()
      await expect(page).toHaveURL(
        new RegExp(`/chamados/${inB.inProgress.id}\\?setor=${sectorA.id}$`),
      )
      await expect(pickerOf(page)).toContainText(sectorA.name)
      await expect(page.getByRole('heading', { name: inB.inProgress.contact.name })).toBeVisible()
      await expect(myTicketsOf(page)).toContainText(inA.inProgress.contact.name)
      await expect(myTicketsOf(page)).not.toContainText(inB.inProgress.contact.name)
      await expect(page.getByRole('tab', { name: 'Fila, 1 a assumir' })).toBeVisible()
      await expect(page.getByRole('tab', { name: 'Pendentes, 1 para retomar' })).toBeVisible()
      await t.shot(page, 'seletor-com-chamado-aberto')
    },
  )

  await t.step(
    'Sair do filtro (Todos os setores) limpa ?setor sem entrada nova no histórico',
    async () => {
      await page.goto(`/chamados?setor=${sectorA.id}`)
      await expect(pickerOf(page)).toContainText(sectorA.name)
      const before = await historyLength(page)
      await pickerOf(page).click()
      await page.getByRole('option', { name: 'Todos os setores', exact: true }).click()
      await expect(page).toHaveURL(/\/chamados$/)
      expect(await historyLength(page)).toBe(before)
      await expect(pickerOf(page)).toContainText('Todos os setores')
      await expect(mineOf(page)).toContainText('Meus chamados (2)')
      await expect(myTicketsOf(page)).toContainText(inA.inProgress.contact.name)
      await expect(myTicketsOf(page)).toContainText(inB.inProgress.contact.name)
      await expect(page.getByRole('tab', { name: 'Fila, 2 a assumir' })).toBeVisible()
      await expect(page.getByRole('tab', { name: 'Pendentes, 2 para retomar' })).toBeVisible()
      await t.shot(page, 'todos-os-setores-de-novo')
    },
  )

  await t.step('Em Todos os setores, abrir um chamado não muda o filtro', async () => {
    await myTicketsOf(page)
      .getByRole('link', { name: new RegExp(inB.inProgress.contact.name) })
      .click()
    await expect(page).toHaveURL(new RegExp(`/chamados/${inB.inProgress.id}$`))
    await expect(page.getByRole('heading', { name: inB.inProgress.contact.name })).toBeVisible()
    await expect(pickerOf(page)).toContainText('Todos os setores')
    await t.shot(page, 'todos-setores-chamado-sem-filtro')
  })

  await t.step('?aba=pendentes convive com o setor escolhido', async () => {
    await page.goto(`/chamados?setor=${sectorA.id}&aba=pendentes`)
    await expect(pickerOf(page)).toContainText(sectorA.name)
    await expect(page.getByRole('tab', { name: 'Pendentes, 1 para retomar' })).toBeVisible()
    await expect(panelOf(page).getByText(inA.pending.contact.name)).toBeVisible()
    await expect(panelOf(page).getByText(inB.pending.contact.name)).toHaveCount(0)
    await expect(mineOf(page)).toContainText('Meus chamados (1)')
    await t.shot(page, 'setor-a-aba-pendentes')
  })

  await t.step('?setor inválido ou de setor inexistente cai em Todos os setores', async () => {
    await page.goto('/chamados?setor=999999999')
    await expect(pickerOf(page)).toContainText('Todos os setores')
    await expect(page).toHaveURL(/\/chamados\?setor=999999999$/)
    await expect(mineOf(page)).toContainText('Meus chamados (2)')
    await expect(
      panelOf(page).getByRole('button', { name: `Assumir chamado de ${inA.queued.contact.name}` }),
    ).toBeVisible()
    await expect(
      panelOf(page).getByRole('button', { name: `Assumir chamado de ${inB.queued.contact.name}` }),
    ).toBeVisible()
    await t.shot(page, 'setor-inexistente')
    await page.goto('/chamados?setor=abc')
    await expect(pickerOf(page)).toContainText('Todos os setores')
    await expect(page).toHaveURL(/\/chamados\?setor=abc$/)
    await expect(mineOf(page)).toContainText('Meus chamados (2)')
  })

  await t.step(
    'Setor inativo escolhido continua valendo e mostra só os chamados dele',
    async () => {
      await page.goto(`/chamados?setor=${inactive.id}`)
      await expect(pickerOf(page)).toContainText(inactive.name)
      await expect(page).toHaveURL(new RegExp(`/chamados\\?setor=${inactive.id}$`))
      await expect(
        panelOf(page).getByRole('button', {
          name: `Assumir chamado de ${inactiveContact.name}`,
        }),
      ).toBeVisible()
      await expect(
        panelOf(page).getByRole('button', {
          name: `Assumir chamado de ${inA.queued.contact.name}`,
        }),
      ).toHaveCount(0)
      await expect(
        panelOf(page).getByRole('button', {
          name: `Assumir chamado de ${inB.queued.contact.name}`,
        }),
      ).toHaveCount(0)
      await expect(page.getByRole('tab', { name: 'Fila, 1 a assumir' })).toBeVisible()
      await expect(page.getByRole('tab', { name: 'Pendentes' })).toBeVisible()
      await expect(mineOf(page)).toContainText('Meus chamados (0)')
      await t.shot(page, 'setor-inativo')
    },
  )

  await t.step('Estado final no banco', async () => {
    const rows = t.sql(
      `select s.name as sector, s.active, t.status, count(t.id)::int as n
         from sectors s left join tickets t on t.sector_id = s.id
        where s.id in (${sectorA.id}, ${sectorB.id}, ${inactive.id})
        group by s.name, s.active, t.status
        order by s.name, t.status`,
    )
    const rowsOf = (sector) => rows.filter((row) => row.sector === sector.name)
    const countsOf = (sector) =>
      Object.fromEntries(rowsOf(sector).map((row) => [row.status, Number(row.n)]))

    for (const sector of [sectorA, sectorB]) {
      expect(countsOf(sector)).toEqual({ in_progress: 1, pending: 1, queued: 1 })
      expect(rowsOf(sector).every((row) => row.active === true)).toBe(true)
    }
    expect(countsOf(inactive)).toEqual({ queued: 1 })
    expect(rowsOf(inactive).every((row) => row.active === false)).toBe(true)
    t.observe('Setores e chamados por situação no banco', rows)
  })
})
