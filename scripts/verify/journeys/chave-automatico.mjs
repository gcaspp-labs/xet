// Chave do lançamento automático: ver features/chave-automatico.md.
import { expect, journey } from '../scripts/journey-lib.mjs'
import { execFileSync } from 'node:child_process'

// A pausa ainda não tem rota (é a #422): entra pelo banco da execução, como
// preparação. O que a jornada prova é a chave, não a pausa.
const write = (query) =>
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

// Deixa a configuração como estava para as outras jornadas de `drive.sh all`:
// a chave desligada e sem pausa. Roda mesmo se um passo falhar.
const reset = () => {
  try {
    write(`update legacy_launch_settings
      set automatic_enabled = false, paused_at = null, paused_reason = null, consecutive_failures = 0
      where id = 1`)
  } catch (error) {
    console.log(`limpeza da configuração do lançamento automático falhou: ${error.message}`)
  }
}

await journey('chave-automatico', async (t) => {
  const page = await t.signIn({
    email: process.env.VERIFY_APP_ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
  })

  try {
    await t.step('Administrador abre a chave em Configurações › Sistema legado', async () => {
      await page.getByRole('button', { name: 'Configurações' }).click()
      await page.getByRole('menuitem', { name: 'Sistema legado' }).click()
      await expect(page).toHaveURL(/\/admin\/legado$/)
      await expect(page.getByText('Lançamento automático', { exact: true })).toBeVisible()
      // Sem pausa e desligada: a chave mostra o estado real.
      await expect(page.getByRole('switch', { name: 'Desligado' })).toBeEnabled()
      await expect(
        page.getByText('Os chamados encerrados só entram na fila pelo lote.'),
      ).toBeVisible()
      await t.shot(page, 'chave-desligada')
    })

    await t.step('Na pausa, a chave mostra o estado real e continua funcionando', async () => {
      // A pausa será gravada pela #422; aqui ela entra pelo banco, e o que se prova
      // é a chave não travar nem mentir o estado por causa dela.
      write(`update legacy_launch_settings
        set paused_at = now(), paused_reason = 'Legado fora do ar.', consecutive_failures = 2
        where id = 1`)
      await page.reload()
      await expect(page.getByText('Lançamento automático', { exact: true })).toBeVisible()
      await expect(page.getByRole('switch', { name: 'Desligado' })).toBeEnabled()
      await t.shot(page, 'chave-desligada-na-pausa')
    })

    await t.step('Ligar salva na hora e não mexe na pausa', async () => {
      await page.getByRole('switch', { name: 'Desligado' }).click()
      await expect(page.getByText('Lançamento automático ligado')).toBeVisible()
      await expect(page.getByRole('switch', { name: 'Ligado' })).toBeVisible()
      const [settings] = t.sql(`select automatic_enabled,
          paused_at is not null as paused, paused_reason, consecutive_failures
        from legacy_launch_settings where id = 1`)
      expect(settings.automatic_enabled).toBe(true)
      expect(settings.paused).toBe(true)
      expect(settings.paused_reason).toBe('Legado fora do ar.')
      expect(Number(settings.consecutive_failures)).toBe(2)
      await t.shot(page, 'chave-ligada')
    })

    await t.step('Recarregar mantém a chave ligada, sem deploy', async () => {
      await page.reload()
      await expect(page.getByRole('switch', { name: 'Ligado' })).toBeEnabled()
      await t.shot(page, 'chave-ligada-apos-recarga')
    })

    await t.step('Desligar de novo mantém a pausa', async () => {
      await page.getByRole('switch', { name: 'Ligado' }).click()
      await expect(page.getByText('Lançamento automático desligado')).toBeVisible()
      await expect(page.getByRole('switch', { name: 'Desligado' })).toBeVisible()
      const [settings] = t.sql(`select automatic_enabled, paused_at is not null as paused
        from legacy_launch_settings where id = 1`)
      expect(settings.automatic_enabled).toBe(false)
      expect(settings.paused).toBe(true)
      await t.shot(page, 'chave-desligada-de-novo')
    })
  } finally {
    reset()
    await t.closeSession(page)
  }
})
