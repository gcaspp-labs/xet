import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { chromium } from 'playwright'
import { firstExisting, waitUntil } from '../src/legacy/locators.js'

/**
 * A corrida de `submitFilter` usa o mesmo sinal nos dois lados: quem responde
 * primeiro aborta o outro. Aqui está a garantia do lado que espera: abortado,
 * ele para de consultar na hora, sem rodar até o tempo limite.
 */
describe('waitUntil com sinal', () => {
  it('para de consultar assim que o sinal é abortado', async () => {
    const controller = new AbortController()
    const abortTimer = setTimeout(() => controller.abort(), 50)
    let checks = 0
    const startedAt = Date.now()
    try {
      const result = await waitUntil(
        async () => {
          checks += 1
          return false
        },
        5_000,
        controller.signal,
      )
      const elapsed = Date.now() - startedAt
      assert.equal(result, false)
      assert.ok(elapsed < 1_000, `levou ${String(elapsed)} ms para parar`)
      assert.ok(checks < 10, `consultou ${String(checks)} vezes depois do abort`)
    } finally {
      clearTimeout(abortTimer)
    }
  })

  it('não consulta nem uma vez quando o sinal já está abortado', async () => {
    const controller = new AbortController()
    controller.abort()
    let checks = 0
    const result = await waitUntil(
      async () => {
        checks += 1
        return true
      },
      5_000,
      controller.signal,
    )
    assert.equal(result, false)
    assert.equal(checks, 0)
  })

  it('continua devolvendo true quando a checagem responde antes do abort', async () => {
    const controller = new AbortController()
    const result = await waitUntil(async () => true, 5_000, controller.signal)
    assert.equal(result, true)
  })
})

describe('firstExisting pelo rótulo', () => {
  it('aceita o rótulo em maiúsculas e pula o item de menu com o mesmo texto', async () => {
    const browser = await chromium.launch({ headless: true })
    try {
      const page = await browser.newPage()
      await page.setContent(`
        <table>
          <tr><td>Utilitários</td><td>Classificação</td><td>Cadastro</td></tr>
        </table>
        <table>
          <tr>
            <td><span id="TEXTBLOCKCLASSIFICACAOID">CLASSIFICAÇÃO</span></td>
            <td><select id="CLASSIFICACAOID"><option value="">SELECIONE</option></select></td>
          </tr>
        </table>
      `)
      const found = await firstExisting(page, ['Classificação', 'Classificacao'])
      assert.ok(found !== undefined)
      assert.equal(await found.evaluate((element) => element.id), 'CLASSIFICACAOID')
    } finally {
      await browser.close()
    }
  })
})
