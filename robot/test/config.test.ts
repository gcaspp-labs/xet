import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { ConfigError, legacyPassword, loadLegacyConfig, loadRobotConfig } from '../src/config.js'

/** Arquivo temporário com o conteúdo exato de um secret, sem toque do editor. */
function secretFile(content: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'robot-config-'))
  const path = join(dir, 'legacy_password')
  writeFileSync(path, content, 'utf8')
  return path
}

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

  it('sem senha nenhuma, cita LEGACY_PASSWORD e LEGACY_PASSWORD_FILE', () => {
    assert.throws(
      () =>
        loadLegacyConfig({
          LEGACY_BASE_URL: 'https://legado.exemplo',
          LEGACY_USER: 'robo',
        }),
      (error: unknown) => {
        assert.ok(error instanceof ConfigError)
        assert.match(error.message, /LEGACY_PASSWORD/)
        assert.match(error.message, /LEGACY_PASSWORD_FILE/)
        return true
      },
    )
  })

  it('lê a senha do arquivo de LEGACY_PASSWORD_FILE', () => {
    const config = loadLegacyConfig({
      LEGACY_BASE_URL: 'https://legado.exemplo',
      LEGACY_USER: 'robo',
      LEGACY_PASSWORD_FILE: secretFile('do-arquivo\n'),
    })

    assert.equal(config.password, 'do-arquivo')
  })

  it('com as duas variáveis, o arquivo tem prioridade', () => {
    const config = loadLegacyConfig({
      LEGACY_BASE_URL: 'https://legado.exemplo',
      LEGACY_USER: 'robo',
      LEGACY_PASSWORD: 'do-ambiente',
      LEGACY_PASSWORD_FILE: secretFile('do-arquivo\n'),
    })

    assert.equal(config.password, 'do-arquivo')
  })

  it('remove só o fim de linha final e preserva os espaços da senha', () => {
    const config = loadLegacyConfig({
      LEGACY_BASE_URL: 'https://legado.exemplo',
      LEGACY_USER: 'robo',
      LEGACY_PASSWORD_FILE: secretFile(' s3 nh4 \r\n'),
    })

    assert.equal(config.password, ' s3 nh4 ')
  })

  it('arquivo ausente, vazio ou ilegível vira ConfigError sem citar a senha', () => {
    const env = {
      LEGACY_BASE_URL: 'https://legado.exemplo',
      LEGACY_USER: 'robo',
      LEGACY_PASSWORD: 'do-ambiente',
    }
    const paths = [
      join(mkdtempSync(join(tmpdir(), 'robot-config-')), 'nao-existe'),
      secretFile(''),
      secretFile('\n'),
      // Um diretório: a leitura falha mesmo rodando como root.
      mkdtempSync(join(tmpdir(), 'robot-config-dir-')),
    ]

    for (const path of paths) {
      assert.throws(
        () => loadLegacyConfig({ ...env, LEGACY_PASSWORD_FILE: path }),
        (error: unknown) => {
          assert.ok(error instanceof ConfigError)
          assert.match(error.message, /LEGACY_PASSWORD_FILE/)
          assert.ok(!error.message.includes('do-ambiente'))
          return true
        },
      )
    }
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

describe('legacyPassword', () => {
  it('lê do arquivo, com prioridade sobre a variável', () => {
    assert.equal(
      legacyPassword({
        LEGACY_PASSWORD: 'do-ambiente',
        LEGACY_PASSWORD_FILE: secretFile('do-arquivo\n'),
      }),
      'do-arquivo',
    )
  })

  it('cai para LEGACY_PASSWORD sem arquivo, preservando os espaços', () => {
    assert.equal(legacyPassword({ LEGACY_PASSWORD: ' s3 nh4 ' }), ' s3 nh4 ')
  })

  it('sem senha legível, devolve undefined sem lançar', () => {
    const missing = join(mkdtempSync(join(tmpdir(), 'robot-config-')), 'nao-existe')

    assert.equal(legacyPassword({}), undefined)
    assert.equal(legacyPassword({ LEGACY_PASSWORD: '  ' }), undefined)
    assert.equal(legacyPassword({ LEGACY_PASSWORD_FILE: missing }), undefined)
    assert.equal(
      legacyPassword({ LEGACY_PASSWORD: 'do-ambiente', LEGACY_PASSWORD_FILE: missing }),
      undefined,
    )
  })
})

describe('loadRobotConfig', () => {
  const legacy = {
    LEGACY_BASE_URL: 'https://legado.exemplo',
    LEGACY_USER: 'robo',
    LEGACY_PASSWORD: 's3nh4',
  }

  it('lê a API interna, o token e a porta padrão 8091', () => {
    const config = loadRobotConfig({
      XET_INTERNAL_URL: 'http://backend:8080/',
      LEGACY_ROBOT_TOKEN: 'tok-123',
      ...legacy,
    })

    assert.deepEqual(config, {
      xetBaseUrl: 'http://backend:8080',
      robotToken: 'tok-123',
      port: 8091,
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
