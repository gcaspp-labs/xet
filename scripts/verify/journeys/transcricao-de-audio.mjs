// Transcrever o áudio recebido: ver features/transcricao-de-audio.md.
import { conversationOf, expect, journey, panelOf } from '../scripts/journey-lib.mjs'

await journey('transcricao-de-audio', async (t) => {
  const sector = await t.step('Preparar setor conectado com um atendente', () =>
    t.seedSector({ agents: 1 }),
  )
  const [agent] = sector.agents
  const phone = t.phone(sector.id)
  const maria = t.customer('Maria Cliente')

  await t.step('Áudio do cliente chega à fila', async () => {
    await phone.receiveAudio(maria, { durationSeconds: 7 })
  })

  const page = await t.openChamados(await t.signIn(agent))
  const queue = panelOf(page)
  const conversation = conversationOf(page)
  const received = conversation.getByRole('listitem', { name: 'Mensagem recebida' })

  await t.step('Atendente assume e vê o botão Transcrever no balão do áudio', async () => {
    await queue.getByRole('button', { name: `Assumir chamado de ${maria.name}` }).click()
    await expect(page).toHaveURL(/\/chamados\/\d+$/)
    await expect(received).toHaveCount(1)
    await expect(received.getByRole('button', { name: 'Transcrever' })).toBeVisible()
    await t.shot(page, 'sem-transcricao-transcrever')
  })

  await t.step('O clique mostra Transcrevendo… e o texto aparece sozinho', async () => {
    // O serviço falso segura a resposta: o estado em andamento fica à vista sem depender do tempo.
    await t.transcriber('hold')
    await received.getByRole('button', { name: 'Transcrever' }).click()
    await expect(received.getByRole('status')).toContainText('Transcrevendo…')
    await expect(received).not.toContainText('Transcrição de teste do áudio.')
    await t.shot(page, 'transcrevendo')
    await t.transcriber('release')
    await expect(received).toContainText('Transcrição', { timeout: 15_000 })
    await expect(received).toContainText('Transcrição de teste do áudio.')
    await expect(received.getByRole('button', { name: 'Transcrever' })).toHaveCount(0)
    await t.shot(page, 'texto')
  })

  await t.step('A falha mostra o aviso e Tentar de novo, e o novo clique transcreve', async () => {
    await phone.receiveAudio(maria, { durationSeconds: 9 })
    await expect(received).toHaveCount(2)
    const failing = received.nth(1)
    await t.transcriber('fail')
    await failing.getByRole('button', { name: 'Transcrever' }).click()
    await expect(failing).toContainText('Não foi possível transcrever.')
    await expect(failing.getByRole('button', { name: 'Tentar de novo' })).toBeVisible()
    await t.shot(page, 'falha')
    await t.transcriber('reset')
    await failing.getByRole('button', { name: 'Tentar de novo' }).click()
    await expect(failing).toContainText('Transcrição de teste do áudio.', { timeout: 15_000 })
    await t.shot(page, 'tentar-de-novo')
  })

  await t.step('Áudio acima de 10 minutos mostra o aviso, sem botão', async () => {
    await phone.receiveAudio(maria, { durationSeconds: 601 })
    await expect(received).toHaveCount(3)
    const long = received.nth(2)
    await expect(long).toContainText('Áudio longo demais para transcrever')
    await expect(long.getByRole('button', { name: 'Transcrever' })).toHaveCount(0)
    await expect(long.getByRole('button', { name: 'Tentar de novo' })).toHaveCount(0)
    await t.shot(page, 'longo-demais')
  })

  await t.step('O texto continua lá ao reabrir a conversa', async () => {
    await page.reload()
    await expect(received.nth(0)).toContainText('Transcrição de teste do áudio.')
    await expect(received.nth(0).getByRole('button', { name: 'Transcrever' })).toHaveCount(0)
    await t.shot(page, 'reaberto')
  })

  await t.step('Estado final no banco', async () => {
    const rows = t.sql(
      `select m.direction, coalesce(t.status::text, 'sem pedido') as status, t.text
         from messages m join contacts c on c.id = m.contact_id
         left join message_transcriptions t on t.message_id = m.id
        where c.phone = '${maria.phone}' order by m.id`,
    )
    expect(rows.map((row) => row.status)).toEqual(['done', 'done', 'sem pedido'])
    expect(rows[0].text).toBe('Transcrição de teste do áudio.')
    t.observe('Mensagens de áudio e transcrições', rows)
  })
})
