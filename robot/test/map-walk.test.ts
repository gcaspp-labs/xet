import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { walkScreen } from '../src/map/walk.js'
import { startFakeLegacySite } from './helpers/fake-legacy-site.js'

/**
 * A caminhada da ferramenta de mapa contra a tela falsa: prova que ela chega
 * ao Cadastro de Atendimentos pelo mesmo caminho do adaptador e que não
 * preenche, não confirma e não grava nada.
 */
describe('walkScreen contra a tela falsa', () => {
  it('passa pelo início, pela lista e pelo cadastro sem lançar nada', async () => {
    const site = await startFakeLegacySite()
    const outDir = await mkdtemp(join(tmpdir(), 'robot-walk-'))
    try {
      const result = await walkScreen({
        config: { baseUrl: site.baseUrl, user: 'robo', password: 'segredo-de-teste' },
        headless: true,
        outDir,
      })

      assert.deepEqual(
        result.steps.map((step) => step.step),
        ['inicio', 'lista', 'cadastro'],
      )
      assert.equal(site.loginCount, 1)
      assert.equal(site.noticesShown, 1)
      assert.equal(site.launches.length, 0, 'a caminhada não pode lançar nada')

      const cadastro = result.steps.find((step) => step.step === 'cadastro')
      assert.ok(cadastro !== undefined)
      const labels = cadastro.dump.frames.flatMap((frame) =>
        frame.controls.map((control) => control.labelText ?? control.cellLabel ?? ''),
      )
      for (const expected of ['Status', 'Concluído (data e hora)', 'Contato', 'Solicitação', 'Solução']) {
        assert.ok(labels.includes(expected), `faltou o campo "${expected}" no mapa`)
      }

      const saved = JSON.parse(await readFile(join(outDir, 'screen.json'), 'utf8')) as {
        steps: { step: string }[]
      }
      assert.equal(saved.steps.length, 3)
    } finally {
      await site.close()
      await rm(outDir, { recursive: true, force: true })
    }
  })
})
