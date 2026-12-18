import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { LaunchDataError, parseLaunchData } from '../src/launch-data.js'
import { sampleData } from './helpers/sample-data.js'

describe('parseLaunchData', () => {
  it('aceita o lançamento neutro completo', () => {
    assert.deepEqual(parseLaunchData(sampleData), sampleData)
  })

  it('preserva quebras de linha da solicitação e da solução', () => {
    const data = parseLaunchData(sampleData)
    assert.match(data.request, /\n/)
  })

  it('recusa objeto que não é lançamento', () => {
    assert.throws(() => parseLaunchData(null), LaunchDataError)
    assert.throws(() => parseLaunchData([]), LaunchDataError)
    assert.throws(() => parseLaunchData('texto'), LaunchDataError)
  })

  it('recusa campo ausente, de outro tipo ou vazio', () => {
    for (const field of Object.keys(sampleData)) {
      const missing = { ...sampleData } as Record<string, unknown>
      delete missing[field]
      assert.throws(() => parseLaunchData(missing), LaunchDataError, `sem ${field}`)

      assert.throws(() => parseLaunchData({ ...sampleData, [field]: 1 }), LaunchDataError, `${field} numérico`)
      if (field !== 'classification') {
        assert.throws(() => parseLaunchData({ ...sampleData, [field]: '   ' }), LaunchDataError, `${field} vazio`)
      }
    }
  })

  it('aceita classification vazia, sem erro', () => {
    const data = parseLaunchData({ ...sampleData, classification: '' })
    assert.equal(data.classification, '')
    assert.doesNotThrow(() => parseLaunchData({ ...sampleData, classification: '   ' }))
  })

  it('exige fim do chamado em ISO 8601 com fuso', () => {
    assert.throws(() => parseLaunchData({ ...sampleData, finishedAt: '02/12/2026 14:30' }), LaunchDataError)
    assert.throws(() => parseLaunchData({ ...sampleData, finishedAt: '2026-12-02T14:30:00' }), LaunchDataError)
    assert.throws(() => parseLaunchData({ ...sampleData, finishedAt: '2026-13-02T14:30:00-03:00' }), LaunchDataError)
    assert.doesNotThrow(() => parseLaunchData({ ...sampleData, finishedAt: '2026-12-02T17:30:00Z' }))
  })
})
