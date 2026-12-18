import { expect, request as apiRequest, type APIRequestContext } from '@playwright/test'
import { admin, openQueued, seedSector, signIn, test, unique, userPassword } from './fixtures'

const png =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

const image = { type: 'image', media: { data: png, mimeType: 'image/png' } }

async function connectSector(baseURL: string, sectorId: number) {
  const api = await apiRequest.newContext({ baseURL })
  expect(
    (
      await api.post('/api/auth/login', { data: { email: admin.email, password: admin.password } })
    ).ok(),
  ).toBeTruthy()
  expect((await api.post(`/api/sectors/${sectorId}/connection`)).ok()).toBeTruthy()
  await api.dispose()
}

async function messaging(
  request: APIRequestContext,
  sectorId: number,
  action: string,
  data?: object,
) {
  const response = await request.post(`/api/test/messaging/sectors/${sectorId}/${action}`, {
    data,
  })
  expect(response.ok()).toBeTruthy()
}

test('mensagem encaminhada mostra o rótulo no alto do balão e a normal não mostra', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await messaging(request, sector.id, 'pair')
  const { id, phone } = unique()
  const contact = `Clara Encaminhada ${id}`
  const receive = (label: string, data: object) =>
    messaging(request, sector.id, 'receive', {
      externalMessageId: `E2E-${id}-${label}`,
      phone,
      contactName: contact,
      ...data,
    })
  await receive('normal', { body: 'Mensagem normal' })
  await receive('forwarded', { body: 'Mensagem encaminhada', forwarded: true })
  await receive('frequent', {
    body: 'Mensagem encaminhada muitas vezes',
    forwarded: true,
    forwardedFrequently: true,
  })

  await signIn(page, agent, userPassword)
  await openQueued(page, contact, phone)
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  const received = conversation.getByRole('listitem', { name: 'Mensagem recebida' })
  await expect(received).toHaveCount(3)

  const normal = received.filter({ hasText: 'Mensagem normal' })
  await expect(normal).not.toContainText('Encaminhada')
  await expect(normal.locator('[data-slot="forwarded-label"]')).toHaveCount(0)

  const forwarded = received.filter({ hasText: 'Mensagem encaminhada' }).filter({
    hasNotText: 'Mensagem encaminhada muitas vezes',
  })
  const forwardedLabel = forwarded.locator('[data-slot="forwarded-label"]')
  await expect(forwardedLabel).toHaveText('Encaminhada')
  await expect(forwardedLabel).toHaveCount(1)
  await expect
    .poll(() =>
      forwardedLabel.evaluate((label) => {
        const bubble = label.closest('[data-slot="message-bubble"]')
        const body = bubble?.querySelector('p:not([data-slot="forwarded-label"])')
        if (!bubble || !body) return false
        return (
          bubble.firstElementChild === label &&
          label.getBoundingClientRect().bottom <= body.getBoundingClientRect().top
        )
      }),
    )
    .toBe(true)
  await expect(forwardedLabel.locator('svg')).toBeVisible()

  const frequent = received.filter({ hasText: 'Mensagem encaminhada muitas vezes' })
  await expect(frequent.locator('[data-slot="forwarded-label"]')).toHaveText(
    'Encaminhada com frequência',
  )
})

test('grupo de fotos encaminhadas mostra o rótulo uma vez em cima e o álbum não vira balão', async ({
  page,
  request,
  baseURL,
}) => {
  const { sector, agent } = await seedSector(baseURL!)
  await connectSector(baseURL!, sector.id)
  await messaging(request, sector.id, 'pair')
  const { id, phone } = unique()
  const contact = `Clara Grupo Encaminhado ${id}`
  const receive = (label: string, data: object) =>
    messaging(request, sector.id, 'receive', {
      externalMessageId: `E2E-${id}-${label}`,
      phone,
      contactName: contact,
      ...data,
    })
  await receive('album', { type: 'album' })
  await receive('p1', { ...image, forwarded: true })
  await receive('p2', { ...image, forwarded: true })
  await receive('middle', { body: 'Agora as frequentes' })
  await receive('f1', { ...image, forwarded: true, forwardedFrequently: true })
  await receive('f2', { ...image, forwarded: true, forwardedFrequently: true })

  await signIn(page, agent, userPassword)
  await openQueued(page, contact, phone)
  const conversation = page.getByRole('region', { name: 'Conversa', exact: true })
  await expect(conversation).not.toContainText('Tipo de mensagem não suportado')
  await expect(conversation.getByRole('listitem')).toHaveCount(3)
  const groups = conversation.getByRole('group', { name: 'Grupo de 2 fotos' })
  await expect(groups).toHaveCount(2)

  const forwardedGroup = conversation
    .getByRole('listitem', { name: 'Mensagem recebida' })
    .filter({ has: page.getByRole('group', { name: 'Grupo de 2 fotos' }) })
    .first()
  const forwardedLabel = forwardedGroup.locator('[data-slot="forwarded-label"]')
  await expect(forwardedLabel).toHaveText('Encaminhada')
  await expect(forwardedLabel).toHaveCount(1)
  await expect
    .poll(() =>
      forwardedLabel.evaluate((label) => {
        const group = label.parentElement?.querySelector('[data-slot="photo-group"]')
        return !!group && label.getBoundingClientRect().bottom <= group.getBoundingClientRect().top
      }),
    )
    .toBe(true)

  const frequentGroup = conversation
    .getByRole('listitem', { name: 'Mensagem recebida' })
    .filter({ has: page.getByRole('group', { name: 'Grupo de 2 fotos' }) })
    .nth(1)
  const frequentLabel = frequentGroup.locator('[data-slot="forwarded-label"]')
  await expect(frequentLabel).toHaveText('Encaminhada com frequência')
  await expect(frequentLabel).toHaveCount(1)
})
