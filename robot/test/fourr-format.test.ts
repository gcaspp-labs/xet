import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { extractNumber, formatFinishedAt, normalizeChoice } from '../src/legacy/fourr.js'

describe('formatFinishedAt', () => {
  it('formata no fuso de São Paulo, com dia, mês, ano, hora e minuto', () => {
    assert.equal(formatFinishedAt('2026-12-02T14:30:00-03:00'), '02/12/2026 14:30')
  })

  it('converte de UTC para o fuso de São Paulo', () => {
    assert.equal(formatFinishedAt('2026-12-02T17:30:00Z'), '02/12/2026 14:30')
  })

  it('não vira 24:00 à meia-noite', () => {
    assert.equal(formatFinishedAt('2026-12-02T00:05:00-03:00'), '02/12/2026 00:05')
  })
})

describe('extractNumber', () => {
  it('lê o número depois de "número", "protocolo" ou "código"', () => {
    assert.equal(extractNumber('Atendimento cadastrado. Número: 123456'), '123456')
    assert.equal(extractNumber('Protocolo 98765 gerado com sucesso'), '98765')
    assert.equal(extractNumber('Código do atendimento: 4321'), '4321')
  })

  it('não inventa número quando a mensagem é de recusa', () => {
    assert.equal(extractNumber('Campo Contato é obrigatório'), undefined)
    assert.equal(extractNumber('Número: 12'), undefined)
  })
})

describe('normalizeChoice', () => {
  it('compara sem caixa e sem espaços repetidos', () => {
    assert.equal(normalizeChoice('  contabilidade '), 'CONTABILIDADE')
    assert.equal(normalizeChoice('Recursos   Humanos'), 'RECURSOS HUMANOS')
  })

  it('ignora o sufixo da empresa que o legado põe em alguns nomes', () => {
    assert.equal(normalizeChoice('Fulano de Tal'), normalizeChoice('FULANO DE TAL GCASPP'))
    assert.equal(normalizeChoice('Beltrano Souza'), normalizeChoice('BELTRANO SOUZA'))
  })

  it('não confunde nomes diferentes por causa do sufixo', () => {
    assert.notEqual(normalizeChoice('Joao Silva'), normalizeChoice('Joao Pereira'))
  })
})
