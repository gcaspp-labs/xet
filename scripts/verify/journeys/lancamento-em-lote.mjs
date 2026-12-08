// Lançamento no legado pelo lote: ver features/lancamento-em-lote.md.
import { expect, journey } from '../scripts/journey-lib.mjs'

// Backend da execução isolada (docs/agents/commands.md, seção Evidência; a porta muda
// com a pasta, e o drive.sh a passa) e o token fixo do robô (scripts/verify/scripts/launch.sh
// e internal/testapi): a jornada faz o papel dele, como o teste ponta a ponta.
const backendURL = process.env.VERIFY_APP_BACKEND_URL ?? 'http://127.0.0.1:28090'
const robotToken = 'xet-e2e-robot-token'

// Hoje no fuso de Brasília, o mesmo corte do lote; o input de data espera AAAA-MM-DD.
const today = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date())
const formatDay = (day) => day.split('-').reverse().join('/')

await journey('lancamento-em-lote', async (t) => {
  const { sector, contact, ticketId, protocol } = await t.step(
    'Preparar um setor com módulos, um órgão e um chamado encerrado sem de-para',
    async () => {
      const seeded = await t.seedSector({ agents: 1, modules: ['Folha', 'Patrimônio'] })
      const organization = await t.seedOrganization()
      const [org] = t.sql(`select id from organizations where name = :'name'`, {
        name: organization.name,
      })
      const customer = t.customer('Paulo Lançável')
      await t.apiOk(
        t.admin.post('/api/contacts', {
          data: {
            name: customer.name,
            phone: customer.phone,
            organizationId: Number(org.id),
            sectorIds: [seeded.id],
          },
        }),
        'cadastrar o contato com o órgão',
      )
      await t.phone(seeded.id).receive(customer, 'Preciso do contracheque')
      const modules = t.sql(`select id from modules where sector_id = ${seeded.id} order by name`)
      const agentApi = await t.apiAs(seeded.agents[0])
      const tickets = await (
        await t.apiOk(agentApi.get(`/api/sectors/${seeded.id}/tickets`), 'listar chamados')
      ).json()
      const ticket = tickets[0]
      await t.apiOk(agentApi.post(`/api/tickets/${ticket.id}/assign`), 'assumir o chamado')
      await t.apiOk(
        agentApi.post(`/api/tickets/${ticket.id}/close`, {
          data: {
            subject: 'Contracheque',
            resolution: 'Enviada a segunda via.',
            moduleIds: modules.map((module) => Number(module.id)),
            organizationId: Number(org.id),
          },
        }),
        'encerrar o chamado',
      )
      const [closed] = t.sql(`select protocol from tickets where id = ${ticket.id}`)
      return { sector: seeded, contact: customer, ticketId: ticket.id, protocol: closed.protocol }
    },
  )

  const page = await t.signIn({
    email: process.env.VERIFY_APP_ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  })

  await t.step('Administrador abre Configurações › Sistema legado', async () => {
    await page.getByRole('button', { name: 'Configurações' }).click()
    await page.getByRole('menuitem', { name: 'Sistema legado' }).click()
    await expect(page).toHaveURL(/\/admin\/legado$/)
    await expect(page.getByRole('heading', { name: 'Sistema legado' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Subir lote' })).toBeDisabled()
    await t.shot(page, 'tela-inicial')
  })

  await t.step('A data mostra a contagem e habilita o Subir lote', async () => {
    await page.getByLabel('Encerrados desde').fill(today())
    await expect(
      page.getByText(
        new RegExp(`chamados? encerrados? desde ${formatDay(today())} ainda não lançad[oa]s?`),
      ),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Subir lote' })).toBeEnabled()
    await t.shot(page, 'contagem')
  })

  await t.step('A confirmação diz quantos entram e o lote sobe', async () => {
    await page.getByRole('button', { name: 'Subir lote' }).click()
    const dialog = page.getByRole('dialog', { name: 'Subir lote' })
    await expect(dialog).toContainText(
      new RegExp(`chamados? encerrados? desde ${formatDay(today())}`),
    )
    await t.shot(page, 'confirmacao')
    await dialog.getByRole('button', { name: 'Subir lote' }).click()
    await expect(page.getByText('Lote enviado')).toBeVisible()
    await expect(dialog).toBeHidden()
    await expect(page.getByText(/chamados? no lote/)).toBeVisible()
    await t.shot(page, 'andamento-a-lancar')
  })

  await t.step('O robô pega a fila e o de-para faltando vira erro de cadastro', async () => {
    const headers = { Authorization: `Bearer ${robotToken}` }
    for (let i = 0; i < 20; i++) {
      const response = await t.admin.post(`${backendURL}/internal/legacy/next`, { headers })
      if (response.status() === 204) {
        break
      }
      expect(response.status()).toBe(200)
      const claim = await response.json()
      // O chamado da jornada não passa do de-para; uma reserva que não é dele
      // recebe um erro passageiro para não ficar presa.
      const result = await t.admin.post(`${backendURL}/internal/legacy/results`, {
        headers,
        data: {
          claimId: claim.claimId,
          outcome: 'failed',
          errorKind: 'unavailable',
          errorReason: 'Verificação do app.',
        },
      })
      expect(result.status()).toBe(204)
    }
    const row = page.getByRole('row', { name: new RegExp(protocol) })
    await expect(row).toBeVisible()
    await expect(row).toContainText(`Usuário não encontrado no legado: atendente`)
    await expect(row.getByText('Não tentado no legado')).toHaveCount(1)
    await row.scrollIntoViewIfNeeded()
    await t.shot(page, 'erro-de-cadastro')
  })

  await t.step('Tentar de novo devolve o chamado para A lançar', async () => {
    await page.getByRole('button', { name: `Tentar de novo o protocolo ${protocol}` }).click()
    await expect(page.getByText('Chamado de volta para A lançar')).toBeVisible()
    await expect(page.getByRole('row', { name: new RegExp(protocol) })).toHaveCount(0)
    await t.shot(page, 'depois-do-tentar-de-novo')
  })

  await t.step('Estado final no banco', async () => {
    const [launch] = t.sql(
      `select status, attempts, error_kind, next_attempt_at from legacy_launches where ticket_id = ${ticketId}`,
    )
    expect(launch.status).toBe('pending')
    expect(Number(launch.attempts)).toBe(0)
    expect(launch.error_kind).toBe(null)
    // O Tentar de novo deixa o lançamento elegível na hora, sem espera.
    expect(launch.next_attempt_at).not.toBe(null)
    t.observe('Lançamento do chamado', launch)
    t.observe('Contato do chamado', contact.name)
    t.observe('Setor', sector.name)
  })

  await t.closeSession(page)
})
