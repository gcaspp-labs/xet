import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { ConfigError, loadLegacyConfig, loadRobotConfig } from '../src/config.js'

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

describe('loadRobotConfig', () => {
  const legacy = {
    LEGACY_BASE_URL: 'https://legado.exemplo',
    LEGACY_USER: 'robo',
    LEGACY_PASSWORD: 's3nh4',
  }

  it('lê a API interna, o token e a porta padrão 8090', () => {
    const config = loadRobotConfig({
      XET_INTERNAL_URL: 'http://backend:8080/',
      LEGACY_ROBOT_TOKEN: 'tok-123',
      ...legacy,
    })

    assert.deepEqual(config, {
      xetBaseUrl: 'http://backend:8080',
      robotToken: 'tok-123',
      port: 8090,
      legacy: {
        baseUrl: 'https://legado.exemplo',
        user: 'robo',
        password: 's3nh4',
      },
    })
  })

  it('aceita LEGACY_ROBOT_PORT e recusa porta inválida', () => {
    const config = loadRobotConfig({
      XET_INTERNAL_URL: 'http://backend:8080',
      LEGACY_ROBOT_TOKEN: 'tok-123',
      LEGACY_ROBOT_PORT: '9000',
      ...legacy,
    })
    assert.equal(config.port, 9000)

    for (const port of ['0', '70000', 'abc', '80.5']) {
      assert.throws(
        () =>
          loadRobotConfig({
            XET_INTERNAL_URL: 'http://backend:8080',
            LEGACY_ROBOT_TOKEN: 'tok-123',
            LEGACY_ROBOT_PORT: port,
            ...legacy,
          }),
        ConfigError,
      )
    }
  })

  it('falta variável: cita o nome, nunca o valor das que existem', () => {
    assert.throws(
      () =>
        loadRobotConfig({
          LEGACY_ROBOT_TOKEN: 'tok-123',
          ...legacy,
        }),
      (error: unknown) => {
        assert.ok(error instanceof ConfigError)
        assert.match(error.message, /XET_INTERNAL_URL/)
        assert.ok(!error.message.includes('tok-123'))
        return true
      },
    )
    assert.throws(
      () =>
        loadRobotConfig({
          XET_INTERNAL_URL: 'http://backend:8080',
          ...legacy,
        }),
      (error: unknown) => {
        assert.ok(error instanceof ConfigError)
        assert.match(error.message, /LEGACY_ROBOT_TOKEN/)
        return true
      },
    )
  })

  it('recusa XET_INTERNAL_URL inválida ou que não é http', () => {
    for (const url of ['backend:8080', 'ftp://backend:8080']) {
      assert.throws(
        () =>
          loadRobotConfig({
            XET_INTERNAL_URL: url,
            LEGACY_ROBOT_TOKEN: 'tok-123',
            ...legacy,
          }),
        ConfigError,
      )
    }
  })
})
