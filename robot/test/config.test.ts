import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ConfigError, loadLegacyConfig } from '../src/config.js'

describe('loadLegacyConfig', () => {
  it('lê endereço, usuário e senha do ambiente', () => {
    const config = loadLegacyConfig({
      LEGACY_BASE_URL: 'https://legado.exemplo',
      LEGACY_USER: ' robo ',
      LEGACY_PASSWORD: 's3nh4',
    })

    assert.deepEqual(config, {
      baseUrl: 'https://legado.exemplo',
      user: 'robo',
      password: 's3nh4',
    })
  })

  it('falta variável: cita só o nome, nunca o valor das que existem', () => {
    assert.throws(
      () => loadLegacyConfig({ LEGACY_PASSWORD: 's3nh4' }),
      (error: unknown) => {
        assert.ok(error instanceof ConfigError)
        assert.match(error.message, /LEGACY_BASE_URL/)
        assert.match(error.message, /LEGACY_USER/)
        assert.ok(!error.message.includes('s3nh4'))
        return true
      },
    )
  })

  it('recusa endereço inválido ou que não é http', () => {
    assert.throws(
      () =>
        loadLegacyConfig({
          LEGACY_BASE_URL: 'legado sem esquema',
          LEGACY_USER: 'robo',
          LEGACY_PASSWORD: 's3nh4',
        }),
      ConfigError,
    )
    assert.throws(
      () =>
        loadLegacyConfig({
          LEGACY_BASE_URL: 'ftp://legado.exemplo',
          LEGACY_USER: 'robo',
          LEGACY_PASSWORD: 's3nh4',
        }),
      ConfigError,
    )
  })

  it('recusa valor só de espaços', () => {
    assert.throws(
      () =>
        loadLegacyConfig({
          LEGACY_BASE_URL: 'https://legado.exemplo',
          LEGACY_USER: '   ',
          LEGACY_PASSWORD: 's3nh4',
        }),
      ConfigError,
    )
  })
})
